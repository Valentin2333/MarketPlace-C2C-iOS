import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { configResponseSchema } from "@marketplace/shared/planned";
import { toStrictSchema } from "@marketplace/shared";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { r2Client } from "../src/storage/r2.js";
import { extFromMimeType } from "../src/uploads/routes.js";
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

  it("derives the key extension from the MIME type, not the filename", async () => {
    const response = await request(app)
      .post("/uploads")
      .set(...auth(user))
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), {
        filename: "photo.php",
        contentType: "image/jpeg",
      });
    expect(response.status).toBe(201);
    expect(response.body.url).toMatch(
      new RegExp(`^https://pub-dummy\\.r2\\.dev/${user.id}/[0-9a-f-]+\\.jpg$`),
    );
  });

  it("maps known image types and sanitises unknown ones", () => {
    expect(extFromMimeType("image/png")).toBe("png");
    expect(extFromMimeType("image/HEIC")).toBe("heic");
    expect(extFromMimeType("image/webp")).toBe("webp");
    expect(extFromMimeType("image/gif")).toBe("gif");
    expect(extFromMimeType("image/svg+xml")).toBe("svgxml");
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
