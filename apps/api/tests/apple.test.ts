import { generateKeyPairSync, randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { appleAuthResponseSchema } from "@marketplace/shared/planned";
import { toStrictSchema } from "@marketplace/shared";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import {
  APPLE_ISSUER,
  clearAppleKeyCache,
  decryptAppleCredential,
  sha256Hex,
} from "../src/auth/apple.js";
import { registerTestUser, resetDatabase, setEnv } from "./helpers.js";

const BUNDLE_ID = "com.example.marketplace";
const RAW_NONCE = "raw-nonce-123";

const appleKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const ecKey = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = { ...appleKeys.publicKey.export({ format: "jwk" }), kid: "k1" };

function identityToken(
  claims: Record<string, unknown> = {},
  options: { audience?: string; subject?: string } = {},
): string {
  return jwt.sign(
    {
      nonce: sha256Hex(RAW_NONCE),
      email: "apple.user@privaterelay.appleid.com",
      email_verified: "true",
      ...claims,
    },
    appleKeys.privateKey,
    {
      algorithm: "RS256",
      keyid: "k1",
      issuer: APPLE_ISSUER,
      audience: options.audience ?? BUNDLE_ID,
      subject: options.subject ?? "apple-sub-1",
      expiresIn: "5m",
    },
  );
}

let restore: (() => void) | undefined;
let appleCalls: { url: string; body: URLSearchParams | null }[];

beforeEach(async () => {
  await resetDatabase();
  clearAppleKeyCache();
  appleCalls = [];
  restore = setEnv({
    APPLE_SIGN_IN_ENABLED: "true",
    APPLE_BUNDLE_IDS: BUNDLE_ID,
    APPLE_TEAM_ID: "TEAM123",
    APPLE_KEY_ID: "KEY123",
    APPLE_PRIVATE_KEY: ecKey.privateKey
      .export({ format: "pem", type: "pkcs8" })
      .toString(),
    APPLE_CREDENTIALS_ENC_KEY: randomBytes(32).toString("base64"),
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const body =
      init?.body instanceof URLSearchParams
        ? new URLSearchParams(init.body)
        : null;
    appleCalls.push({ url, body });
    if (url.endsWith("/auth/keys")) {
      return new Response(JSON.stringify({ keys: [jwk] }));
    }
    if (url.endsWith("/auth/token")) {
      return new Response(JSON.stringify({ refresh_token: "apple-refresh" }));
    }
    if (url.endsWith("/auth/revoke")) return new Response("");
    return new Response("not found", { status: 404 });
  });
});

afterEach(() => {
  restore?.();
  restore = undefined;
  vi.restoreAllMocks();
});

function signIn(token: string, extra: Record<string, unknown> = {}) {
  return request(app)
    .post("/auth/apple")
    .send({
      identityToken: token,
      authorizationCode: "code-1",
      nonce: RAW_NONCE,
      ...extra,
    });
}

describe("Sign in with Apple (B17)", () => {
  it("returns 404 while the flag is off", async () => {
    restore?.();
    restore = setEnv({ APPLE_SIGN_IN_ENABLED: undefined });
    const response = await signIn(identityToken());
    expect(response.status).toBe(404);
  });

  it("creates a verified user, stores the encrypted Apple token and signs in again", async () => {
    const first = await signIn(identityToken(), {
      fullName: { givenName: "Ana", familyName: "Petrova" },
    });
    expect(first.status).toBe(200);
    toStrictSchema(appleAuthResponseSchema).parse(first.body);
    expect(first.body.user).toMatchObject({
      email: "apple.user@privaterelay.appleid.com",
      name: "Ana Petrova",
      emailVerified: true,
    });

    const tokenCall = appleCalls.find((call) =>
      call.url.endsWith("/auth/token"),
    );
    expect(tokenCall?.body?.get("client_id")).toBe(BUNDLE_ID);
    expect(tokenCall?.body?.get("code")).toBe("code-1");
    const secret = jwt.decode(tokenCall?.body?.get("client_secret") ?? "", {
      complete: true,
    });
    expect(secret?.header).toMatchObject({ alg: "ES256", kid: "KEY123" });

    const stored = await pool.query<{ refresh_token_ciphertext: string }>(
      "SELECT refresh_token_ciphertext FROM apple_credentials",
    );
    expect(stored.rows[0].refresh_token_ciphertext).not.toContain(
      "apple-refresh",
    );
    expect(
      decryptAppleCredential(stored.rows[0].refresh_token_ciphertext),
    ).toEqual({ clientId: BUNDLE_ID, refreshToken: "apple-refresh" });

    const again = await signIn(identityToken({ email: undefined }));
    expect(again.status).toBe(200);
    expect(again.body.user.id).toBe(first.body.user.id);
  });

  it("links a verified account with the same email", async () => {
    const user = await registerTestUser({ email: "owner@example.com" });
    const response = await signIn(
      identityToken({ email: "Owner@example.com" }),
    );
    expect(response.status).toBe(200);
    expect(response.body.user.id).toBe(user.id);
  });

  it("refuses to link an unverified account with the same email", async () => {
    await request(app)
      .post("/auth/register")
      .send({ email: "pending@example.com", password: "password123" });
    const response = await signIn(
      identityToken({ email: "pending@example.com" }),
    );
    expect(response.status).toBe(409);
    const linked = await pool.query(
      "SELECT 1 FROM users WHERE apple_id IS NOT NULL",
    );
    expect(linked.rowCount).toBe(0);
    expect(appleCalls.some((call) => call.url.endsWith("/auth/token"))).toBe(
      false,
    );
  });

  it("rejects a nonce mismatch, a foreign audience and a bad signature with 401", async () => {
    const wrongNonce = await signIn(identityToken(), { nonce: "other" });
    expect(wrongNonce.status).toBe(401);
    expect(wrongNonce.body).toEqual({ error: "Invalid Apple credential" });

    const wrongAud = await signIn(
      identityToken({}, { audience: "com.someone.else" }),
    );
    expect(wrongAud.status).toBe(401);

    const forged = jwt.sign(
      { nonce: sha256Hex(RAW_NONCE), email: "x@example.com" },
      generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey,
      {
        algorithm: "RS256",
        keyid: "k1",
        issuer: APPLE_ISSUER,
        audience: BUNDLE_ID,
        subject: "attacker",
      },
    );
    expect((await signIn(forged)).status).toBe(401);
    expect(appleCalls.some((call) => call.url.endsWith("/auth/token"))).toBe(
      false,
    );
  });

  it("answers 502 when Apple's token endpoint fails and creates no user", async () => {
    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      if (String(input).endsWith("/auth/keys")) {
        return new Response(JSON.stringify({ keys: [jwk] }));
      }
      return new Response("", { status: 500 });
    });
    const response = await signIn(identityToken());
    expect(response.status).toBe(502);
    const users = await pool.query("SELECT 1 FROM users");
    expect(users.rowCount).toBe(0);
  });

  it("answers 502 when Apple can't be reached", async () => {
    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      if (String(input).endsWith("/auth/keys")) {
        return new Response(JSON.stringify({ keys: [jwk] }));
      }
      throw new TypeError("fetch failed");
    });
    expect((await signIn(identityToken())).status).toBe(502);
  });

  it("answers 401 when Apple rejects the code with invalid_grant", async () => {
    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      if (String(input).endsWith("/auth/keys")) {
        return new Response(JSON.stringify({ keys: [jwk] }));
      }
      return new Response(JSON.stringify({ error: "invalid_grant" }), {
        status: 400,
      });
    });
    const response = await signIn(identityToken());
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Invalid Apple credential" });
    const users = await pool.query("SELECT 1 FROM users");
    expect(users.rowCount).toBe(0);
  });

  it("revokes the Apple token before deleting the account", async () => {
    const signedIn = await signIn(identityToken());
    const deleted = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${signedIn.body.accessToken}`);
    expect(deleted.status).toBe(204);

    const revoke = appleCalls.find((call) => call.url.endsWith("/auth/revoke"));
    expect(revoke?.body?.get("token")).toBe("apple-refresh");
    expect(revoke?.body?.get("token_type_hint")).toBe("refresh_token");
    expect(revoke?.body?.get("client_id")).toBe(BUNDLE_ID);
  });

  it("still deletes the account when Apple's revoke fails", async () => {
    const signedIn = await signIn(identityToken());
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response("", { status: 500 }),
    );
    const deleted = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${signedIn.body.accessToken}`);
    expect(deleted.status).toBe(204);
    expect(errorLog).toHaveBeenCalled();
  });
});
