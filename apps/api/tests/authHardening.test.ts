import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { sendEmail } from "../src/email/gmail.js";
import { verifyGoogleIdToken } from "../src/auth/google.js";
import { issueRefreshToken } from "../src/auth/refreshTokens.js";
import {
  ensureTestCategory,
  makeAdmin,
  registerTestUser,
  resetDatabase,
  setEnv,
  type TestUser,
} from "./helpers.js";

vi.mock("../src/auth/google.js", () => ({
  verifyGoogleIdToken: vi.fn(),
}));

vi.mock("../src/storage/r2.js", () => ({
  r2Client: { send: vi.fn().mockResolvedValue({}) },
  R2_BUCKET_NAME: "dummy",
  R2_PUBLIC_URL: "https://pub-dummy.r2.dev",
}));

let restore: (() => void) | undefined;

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(sendEmail).mockClear();
});

afterEach(() => {
  restore?.();
  restore = undefined;
});

function auth(token: string): [string, string] {
  return ["Authorization", `Bearer ${token}`];
}

function lastEmailToken(): string {
  const calls = vi.mocked(sendEmail).mock.calls;
  const html = calls[calls.length - 1][0].html;
  const href = html.match(/href="([^"]+)"/)?.[1] ?? "";
  return new URL(href).searchParams.get("token") ?? "";
}

async function refresh(token: string) {
  return request(app).post("/auth/refresh").send({ refreshToken: token });
}

async function reasonOf(token: string): Promise<string | null> {
  const { createHash } = await import("node:crypto");
  const result = await pool.query<{ revoked_reason: string | null }>(
    "SELECT revoked_reason FROM refresh_tokens WHERE token_hash = $1",
    [createHash("sha256").update(token).digest("hex")],
  );
  return result.rows[0]?.revoked_reason ?? null;
}

describe("atomic token consumption with a rotation grace window (B13)", () => {
  it("lets two concurrent refreshes of the same token both succeed", async () => {
    const user = await registerTestUser();
    const [a, b] = await Promise.all([
      refresh(user.refreshToken),
      refresh(user.refreshToken),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.refreshToken).not.toBe(b.body.refreshToken);
    expect(await reasonOf(user.refreshToken)).toBe("rotated");
  });

  it("rejects a replay after the grace window", async () => {
    const user = await registerTestUser();
    expect((await refresh(user.refreshToken)).status).toBe(200);
    await pool.query(
      "UPDATE refresh_tokens SET revoked_at = now() - interval '11 seconds' WHERE revoked_at IS NOT NULL",
    );
    const replay = await refresh(user.refreshToken);
    expect(replay.status).toBe(401);
  });

  it("is strict when REFRESH_ROTATION_GRACE_SECONDS is 0", async () => {
    restore = setEnv({ REFRESH_ROTATION_GRACE_SECONDS: "0" });
    const user = await registerTestUser();
    expect((await refresh(user.refreshToken)).status).toBe(200);
    expect((await refresh(user.refreshToken)).status).toBe(401);
  });

  it("never gives logged-out tokens a grace window", async () => {
    const user = await registerTestUser();
    await request(app)
      .post("/auth/logout")
      .send({ refreshToken: user.refreshToken });
    expect(await reasonOf(user.refreshToken)).toBe("logout");
    expect((await refresh(user.refreshToken)).status).toBe(401);
  });

  it("password reset also ends the grace window of a just-rotated token", async () => {
    const user = await registerTestUser();
    expect((await refresh(user.refreshToken)).status).toBe(200);

    await request(app)
      .post("/auth/password-reset/request")
      .send({ email: user.email });
    const confirm = await request(app)
      .post("/auth/password-reset/confirm")
      .send({ token: lastEmailToken(), password: "newpassword123" });
    expect(confirm.status).toBe(204);

    expect(await reasonOf(user.refreshToken)).toBe("password_reset");
    expect((await refresh(user.refreshToken)).status).toBe(401);
  });

  it("consumes a reset token only once under concurrency", async () => {
    const user = await registerTestUser();
    await request(app)
      .post("/auth/password-reset/request")
      .send({ email: user.email });
    const token = lastEmailToken();

    const results = await Promise.all(
      [1, 2].map(() =>
        request(app)
          .post("/auth/password-reset/confirm")
          .send({ token, password: "newpassword123" }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
  });

  it("consumes a verification token only once under concurrency", async () => {
    await request(app)
      .post("/auth/register")
      .send({ email: "verify.race@example.com", password: "password123" });
    const token = lastEmailToken();

    const results = await Promise.all(
      [1, 2].map(() =>
        request(app).post("/auth/verify-email/confirm").send({ token }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });
});

describe("server-side ban enforcement (B11)", () => {
  async function bannedUser(): Promise<TestUser> {
    const user = await registerTestUser({ password: "password123" });
    await pool.query("UPDATE users SET role = 'banned' WHERE id = $1", [
      user.id,
    ]);
    return user;
  }

  it("rejects writes with 403 ACCOUNT_BANNED but keeps auth, reads and deletion open", async () => {
    restore = setEnv({ BAN_ENFORCEMENT_ENABLED: "true" });
    const categoryId = await ensureTestCategory();
    const seller = await registerTestUser();
    const listing = await request(app)
      .post("/listings")
      .set(...auth(seller.accessToken))
      .send({
        title: "Kettle",
        description: "",
        price: 5,
        city: "Sofia",
        categoryId,
      });
    const user = await bannedUser();
    const token = user.accessToken;

    const writes = [
      request(app)
        .post("/listings")
        .set(...auth(token))
        .send({
          title: "x",
          description: "",
          price: 1,
          city: "Sofia",
          categoryId,
        }),
      request(app)
        .patch("/users/me")
        .set(...auth(token))
        .send({ name: "New" }),
      request(app)
        .post(`/favorites/${listing.body.id}`)
        .set(...auth(token)),
      request(app)
        .post(`/messages/${listing.body.id}/${seller.id}`)
        .set(...auth(token))
        .send({ body: "hi" }),
      request(app)
        .post(`/listings/${listing.body.id}/reports`)
        .set(...auth(token))
        .send({ reason: "scam" }),
      request(app)
        .post(`/users/${seller.id}/reports`)
        .set(...auth(token))
        .send({ reason: "scam" }),
      request(app)
        .delete("/uploads")
        .set(...auth(token))
        .send({ urls: [] }),
    ];
    for (const pending of writes) {
      const response = await pending;
      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: "Your account is suspended.",
        code: "ACCOUNT_BANNED",
      });
    }

    const login = await request(app)
      .post("/auth/login")
      .send({ email: user.email, password: "password123" });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe("banned");

    const me = await request(app)
      .get("/auth/me")
      .set(...auth(token));
    expect(me.status).toBe(200);
    expect((await refresh(user.refreshToken)).status).toBe(200);
    expect((await request(app).get("/listings")).status).toBe(200);
    expect(
      (
        await request(app)
          .post("/auth/logout")
          .send({ refreshToken: login.body.refreshToken })
      ).status,
    ).toBe(204);

    const deleted = await request(app)
      .delete("/users/me")
      .set(...auth(token));
    expect(deleted.status).toBe(204);
  });

  it("changes nothing while the flag is off", async () => {
    restore = setEnv({ BAN_ENFORCEMENT_ENABLED: undefined });
    const user = await bannedUser();
    const response = await request(app)
      .patch("/users/me")
      .set(...auth(user.accessToken))
      .send({ name: "Still works" });
    expect(response.status).toBe(200);
  });

  it("revokes the user's refresh tokens on ban, and login still works", async () => {
    restore = setEnv({ BAN_ENFORCEMENT_ENABLED: "true" });
    const admin = await registerTestUser();
    await makeAdmin(admin.id);
    const adminTokens = (await refresh(admin.refreshToken)).body;
    const target = await registerTestUser({ password: "password123" });

    const ban = await request(app)
      .patch(`/users/${target.id}/role`)
      .set(...auth(adminTokens.accessToken))
      .send({ role: "banned" });
    expect(ban.status).toBe(200);

    expect(await reasonOf(target.refreshToken)).toBe("banned");
    expect((await refresh(target.refreshToken)).status).toBe(401);

    const login = await request(app)
      .post("/auth/login")
      .send({ email: target.email, password: "password123" });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe("banned");
  });

  it("does not revoke tokens on ban while the flag is off", async () => {
    restore = setEnv({ BAN_ENFORCEMENT_ENABLED: undefined });
    const admin = await registerTestUser();
    await makeAdmin(admin.id);
    const adminTokens = (await refresh(admin.refreshToken)).body;
    const target = await registerTestUser();

    await request(app)
      .patch(`/users/${target.id}/role`)
      .set(...auth(adminTokens.accessToken))
      .send({ role: "banned" });
    expect((await refresh(target.refreshToken)).status).toBe(200);
  });
});

describe("Google auto-link pre-account-hijack fix (B12)", () => {
  function mockGoogle(email: string, googleId: string) {
    vi.mocked(verifyGoogleIdToken).mockResolvedValue({
      googleId,
      email,
      emailVerified: true,
      name: "Victim",
    });
  }

  it("clears the password and revokes sessions of an unverified account it links", async () => {
    const email = "victim@example.com";
    const register = await request(app)
      .post("/auth/register")
      .send({ email, password: "attacker-pass" });
    expect(register.status).toBe(201);
    const attackerSession = await issueRefreshToken(register.body.user.id);

    mockGoogle(email, "google-victim");
    const google = await request(app)
      .post("/auth/google")
      .send({ credential: "token" });
    expect(google.status).toBe(200);
    expect(google.body.user.id).toBe(register.body.user.id);
    expect(google.body.user.emailVerified).toBe(true);

    const attackerLogin = await request(app)
      .post("/auth/login")
      .send({ email, password: "attacker-pass" });
    expect(attackerLogin.status).toBe(401);
    expect((await refresh(attackerSession)).status).toBe(401);
    expect(await reasonOf(attackerSession)).toBe("account_linked");
    expect((await refresh(google.body.refreshToken)).status).toBe(200);
  });

  it("links a verified account as before and keeps its password", async () => {
    const user = await registerTestUser({ password: "password123" });
    mockGoogle(user.email, "google-owner");

    const google = await request(app)
      .post("/auth/google")
      .send({ credential: "token" });
    expect(google.status).toBe(200);
    expect(google.body.user.id).toBe(user.id);

    const login = await request(app)
      .post("/auth/login")
      .send({ email: user.email, password: "password123" });
    expect(login.status).toBe(200);
    expect((await refresh(user.refreshToken)).status).toBe(200);
  });
});
