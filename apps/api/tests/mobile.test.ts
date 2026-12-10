import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { configResponseSchema } from "@marketplace/shared/planned";
import { toStrictSchema } from "@marketplace/shared";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { r2Client } from "../src/storage/r2.js";
import {
  ensureTestCategory,
  registerTestUser,
  resetDatabase,
  setEnv,
  type TestUser,
} from "./helpers.js";

vi.mock("../src/storage/r2.js", () => ({
  r2Client: { send: vi.fn().mockResolvedValue({}) },
  R2_BUCKET_NAME: "dummy",
  R2_PUBLIC_URL: "https://pub-dummy.r2.dev",
}));

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0, 0, 0, 0x0d]),
  Buffer.from("IHDR"),
  Buffer.alloc(17),
]);
const GIF = Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(10)]);
const WEBP = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x24, 0, 0, 0]),
  Buffer.from("WEBPVP8 "),
  Buffer.alloc(24),
]);
const SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
);

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
  vi.mocked(r2Client.send).mockClear();
});

function auth(user: TestUser): [string, string] {
  return ["Authorization", `Bearer ${user.accessToken}`];
}

describe("GET /config (B8)", () => {
  it("returns safe defaults that parse with the shared schema", async () => {
    restore = setEnv({
      MIN_SUPPORTED_APP_VERSION: undefined,
      LATEST_APP_VERSION: undefined,
      TURNSTILE_SECRET_KEY: "",
      TURNSTILE_SITE_KEY: undefined,
      GOOGLE_CLIENT_IDS: undefined,
      GOOGLE_CLIENT_ID: "web-client",
      BAN_ENFORCEMENT_ENABLED: undefined,
      USER_BLOCKING_ENABLED: undefined,
      MESSAGE_REPORTS_ENABLED: undefined,
      CONTENT_FILTER_ENABLED: undefined,
      APPLE_SIGN_IN_ENABLED: undefined,
    });

    const response = await request(app).get("/config");
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("public, max-age=300");
    expect(toStrictSchema(configResponseSchema).parse(response.body)).toEqual(
      response.body,
    );
    expect(response.body).toEqual({
      minSupportedAppVersion: "0.0.0",
      latestAppVersion: "0.0.0",
      turnstile: { required: false, siteKey: null },
      features: {
        appleSignIn: false,
        contentFilter: false,
        googleSignIn: true,
        userBlocking: false,
        messageReports: false,
        banEnforcement: false,
        cursorPagination: true,
        wsStrictAuth: true,
      },
      limits: { maxListingImages: 5, maxUploadBytes: 15728640 },
    });
  });

  it("follows the env flags and versions", async () => {
    restore = setEnv({
      MIN_SUPPORTED_APP_VERSION: "1.2.0",
      LATEST_APP_VERSION: "1.3.0",
      TURNSTILE_SECRET_KEY: "secret",
      TURNSTILE_SITE_KEY: "0x4AAAA-site",
      GOOGLE_CLIENT_IDS: undefined,
      GOOGLE_CLIENT_ID: undefined,
      BAN_ENFORCEMENT_ENABLED: "true",
      USER_BLOCKING_ENABLED: "true",
      MESSAGE_REPORTS_ENABLED: "TRUE",
      CONTENT_FILTER_ENABLED: "true",
      APPLE_SIGN_IN_ENABLED: "true",
      APPLE_BUNDLE_IDS: "com.example.app",
      APPLE_TEAM_ID: "TEAM",
      APPLE_KEY_ID: "KEY",
      APPLE_PRIVATE_KEY: "pem",
      APPLE_CREDENTIALS_ENC_KEY: "key",
    });

    const response = await request(app).get("/config");
    expect(response.body.minSupportedAppVersion).toBe("1.2.0");
    expect(response.body.latestAppVersion).toBe("1.3.0");
    expect(response.body.turnstile).toEqual({
      required: true,
      siteKey: "0x4AAAA-site",
    });
    expect(response.body.features).toMatchObject({
      appleSignIn: true,
      contentFilter: true,
      googleSignIn: false,
      userBlocking: true,
      messageReports: true,
      banEnforcement: true,
    });
  });

  it("keeps appleSignIn off when the flag is on but Apple is not configured", async () => {
    restore = setEnv({
      APPLE_SIGN_IN_ENABLED: "true",
      APPLE_BUNDLE_IDS: undefined,
    });
    const response = await request(app).get("/config");
    expect(response.body.features.appleSignIn).toBe(false);
  });
});

describe("upload hardening (B9)", () => {
  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase();
    user = await registerTestUser();
  });

  it("rejects non-image files with 400", async () => {
    const response = await request(app)
      .post("/uploads")
      .set(...auth(user))
      .attach("file", Buffer.from("hello"), {
        filename: "notes.jpg",
        contentType: "text/plain",
      });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Only image uploads are allowed" });
    expect(r2Client.send).not.toHaveBeenCalled();
  });

  function upload(bytes: Buffer, contentType: string, filename = "photo") {
    return request(app)
      .post("/uploads")
      .set(...auth(user))
      .attach("file", bytes, { filename, contentType });
  }

  function lastPut(): { Key: string; ContentType: string } {
    const calls = vi.mocked(r2Client.send).mock.calls;
    const command = calls[calls.length - 1][0] as unknown as {
      input: { Key: string; ContentType: string };
    };
    return command.input;
  }

  it("derives the key extension and ContentType from the sniffed bytes", async () => {
    const response = await upload(JPEG, "image/jpg", "photo.php");
    expect(response.status).toBe(201);
    expect(response.body.url).toMatch(
      new RegExp(`^https://pub-dummy\\.r2\\.dev/${user.id}/[0-9a-f-]+\\.jpg$`),
    );
    expect(lastPut().ContentType).toBe("image/jpeg");
  });

  it.each([
    ["png", PNG, "image/png", "image/png"],
    ["gif", GIF, "image/gif", "image/gif"],
    ["webp", WEBP, "image/webp", "image/webp"],
  ])("accepts %s", async (ext, bytes, declared, stored) => {
    const response = await upload(bytes, declared);
    expect(response.status).toBe(201);
    expect(response.body.url.endsWith(`.${ext}`)).toBe(true);
    expect(lastPut().ContentType).toBe(stored);
  });

  it("rejects SVG with 415 whatever it is declared as", async () => {
    const declaredSvg = await upload(SVG, "image/svg+xml", "x.svg");
    expect(declaredSvg.status).toBe(415);
    expect(declaredSvg.body.code).toBe("UNSUPPORTED_IMAGE_TYPE");

    const disguised = await upload(SVG, "image/png", "x.png");
    expect(disguised.status).toBe(415);
    expect(disguised.body.code).toBe("UNSUPPORTED_IMAGE_TYPE");
    expect(r2Client.send).not.toHaveBeenCalled();
  });

  it("rejects a declared type that does not match the bytes with 415", async () => {
    const response = await upload(JPEG, "image/png");
    expect(response.status).toBe(415);
    expect(response.body).toEqual({
      error: "The file content does not match its type",
      code: "IMAGE_TYPE_MISMATCH",
    });
    expect(r2Client.send).not.toHaveBeenCalled();
  });

  it("rejects unknown bytes and other image types with 415", async () => {
    expect((await upload(Buffer.from("hello"), "image/jpeg")).status).toBe(415);
    expect((await upload(JPEG, "image/tiff")).status).toBe(415);
  });

  it("returns 413 for files over 15 MB", async () => {
    const response = await request(app)
      .post("/uploads")
      .set(...auth(user))
      .attach("file", Buffer.alloc(15 * 1024 * 1024 + 1), {
        filename: "big.jpg",
        contentType: "image/jpeg",
      });
    expect(response.status).toBe(413);
    expect(response.body).toEqual({ error: "File too large (max 15 MB)" });
  });

  it("returns 400 for an unexpected field", async () => {
    const response = await request(app)
      .post("/uploads")
      .set(...auth(user))
      .attach("photo", Buffer.from([1]), {
        filename: "a.jpg",
        contentType: "image/jpeg",
      });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Upload exactly one file in the field 'file'",
    });
  });
});

describe("account deletion with more than 1000 files (BC-14)", () => {
  it("deletes R2 objects in chunks of 1000", async () => {
    await resetDatabase();
    const user = await registerTestUser();
    await pool.query(
      `INSERT INTO uploaded_files (key, user_id, size_bytes)
       SELECT $1 || '/' || g || '.jpg', $1::uuid, 10 FROM generate_series(1, 2345) AS g`,
      [user.id],
    );

    const response = await request(app)
      .delete("/users/me")
      .set(...auth(user));
    expect(response.status).toBe(204);

    const calls = vi.mocked(r2Client.send).mock.calls;
    expect(calls).toHaveLength(3);
    const sizes = calls.map(
      ([command]) =>
        (command as DeleteObjectsCommand).input.Delete?.Objects?.length,
    );
    expect(sizes).toEqual([1000, 1000, 345]);
  });
});

describe("GET /messages/unread ignores deleted chats (B18)", () => {
  it("drops messages before the caller's delete marker and counts new ones", async () => {
    await resetDatabase();
    const categoryId = await ensureTestCategory();
    const seller = await registerTestUser();
    const buyer = await registerTestUser();
    const listing = await request(app)
      .post("/listings")
      .set(...auth(seller))
      .send({
        title: "Sofa",
        description: "",
        price: 100,
        city: "Sofia",
        categoryId,
      });
    const listingId = listing.body.id as string;

    await request(app)
      .post(`/messages/${listingId}/${seller.id}`)
      .set(...auth(buyer))
      .send({ body: "first" });
    await request(app)
      .post(`/messages/${listingId}/${buyer.id}`)
      .set(...auth(seller))
      .send({ body: "reply" });

    const before = await request(app)
      .get("/messages/unread")
      .set(...auth(seller));
    expect(before.body.unread).toHaveLength(1);

    const deleted = await request(app)
      .delete(`/messages/${listingId}/${buyer.id}`)
      .set(...auth(seller));
    expect(deleted.status).toBe(204);

    const afterDelete = await request(app)
      .get("/messages/unread")
      .set(...auth(seller));
    expect(afterDelete.body).toEqual({ unread: [] });

    const buyerSide = await request(app)
      .get("/messages/unread")
      .set(...auth(buyer));
    expect(buyerSide.body.unread).toEqual([
      { listing_id: listingId, sender_id: seller.id },
    ]);

    await request(app)
      .post(`/messages/${listingId}/${seller.id}`)
      .set(...auth(buyer))
      .send({ body: "still there?" });

    const afterNew = await request(app)
      .get("/messages/unread")
      .set(...auth(seller));
    expect(afterNew.body.unread).toEqual([
      { listing_id: listingId, sender_id: buyer.id },
    ]);
  });
});
