import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { sendEmail } from "../src/email/gmail.js";
import { verifyGoogleIdToken } from "../src/auth/google.js";
import { registerTestUser, resetDatabase, setEnv } from "./helpers.js";

const google = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));

vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken = google.verifyIdToken;
  },
}));

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
  vi.restoreAllMocks();
  google.verifyIdToken.mockReset();
});

function ticket(payload: Record<string, unknown>) {
  return { getPayload: () => payload };
}

describe("Google audiences (B3)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("passes every GOOGLE_CLIENT_IDS entry as the audience", async () => {
    restore = setEnv({
      GOOGLE_CLIENT_IDS: "web-client.apps, ios-client.apps",
      GOOGLE_CLIENT_ID: "legacy",
    });
    google.verifyIdToken.mockResolvedValue(
      ticket({ sub: "g-1", email: "a@example.com", email_verified: true }),
    );

    await verifyGoogleIdToken("token");
    expect(google.verifyIdToken).toHaveBeenCalledWith({
      idToken: "token",
      audience: ["web-client.apps", "ios-client.apps"],
    });
  });

  it("falls back to GOOGLE_CLIENT_ID", async () => {
    restore = setEnv({
      GOOGLE_CLIENT_IDS: undefined,
      GOOGLE_CLIENT_ID: "legacy-web",
    });
    google.verifyIdToken.mockResolvedValue(
      ticket({ sub: "g-1", email: "a@example.com", email_verified: true }),
    );

    await verifyGoogleIdToken("token");
    expect(google.verifyIdToken).toHaveBeenCalledWith({
      idToken: "token",
      audience: ["legacy-web"],
    });
  });

  it("signs in with an accepted audience and returns 401 for a foreign one", async () => {
    restore = setEnv({ GOOGLE_CLIENT_IDS: "web, ios" });
    google.verifyIdToken.mockResolvedValueOnce(
      ticket({
        sub: "g-42",
        email: "native@example.com",
        email_verified: true,
        name: "Native",
      }),
    );
    const ok = await request(app)
      .post("/auth/google")
      .send({ credential: "ios-token" });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe("native@example.com");

    google.verifyIdToken.mockRejectedValueOnce(
      new Error("Wrong recipient, payload audience != requiredAudience"),
    );
    const foreign = await request(app)
      .post("/auth/google")
      .send({ credential: "other-app-token" });
    expect(foreign.status).toBe(401);
    expect(foreign.body).toEqual({ error: "Invalid Google credential" });
  });
});

describe("EMAIL_LINK_BASE_URL (B4)", () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.mocked(sendEmail).mockClear();
  });

  function lastEmailHtml(): string {
    const calls = vi.mocked(sendEmail).mock.calls;
    return calls[calls.length - 1][0].html;
  }

  it("uses EMAIL_LINK_BASE_URL for verification and reset links", async () => {
    restore = setEnv({ EMAIL_LINK_BASE_URL: "https://preview.example.app/" });

    await request(app)
      .post("/auth/register")
      .send({ email: "link@example.com", password: "password123" });
    expect(lastEmailHtml()).toContain(
      'href="https://preview.example.app/verify-email?token=',
    );

    await request(app)
      .post("/auth/password-reset/request")
      .send({ email: "link@example.com" });
    expect(lastEmailHtml()).toContain(
      'href="https://preview.example.app/reset-password?token=',
    );
  });

  it("falls back to FRONTEND_ORIGIN", async () => {
    restore = setEnv({
      EMAIL_LINK_BASE_URL: undefined,
      FRONTEND_ORIGIN: "http://localhost:5173",
    });

    await request(app)
      .post("/auth/register")
      .send({ email: "fallback@example.com", password: "password123" });
    expect(lastEmailHtml()).toContain(
      'href="http://localhost:5173/verify-email?token=',
    );
  });
});

describe("Turnstile hostname check and timeout (B5)", () => {
  function siteverify(body: Record<string, unknown>) {
    return vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  }

  it("accepts any hostname while TURNSTILE_ALLOWED_HOSTNAMES is unset", async () => {
    restore = setEnv({
      TURNSTILE_SECRET_KEY: "secret",
      TURNSTILE_ALLOWED_HOSTNAMES: undefined,
    });
    siteverify({ success: true, hostname: "anything.example" });

    const response = await request(app)
      .post("/turnstile/verify")
      .send({ token: "t" });
    expect(response.status).toBe(200);
  });

  it("rejects tokens minted on a hostname outside the allowlist", async () => {
    await resetDatabase();
    const user = await registerTestUser({ password: "password123" });
    restore = setEnv({
      TURNSTILE_SECRET_KEY: "secret",
      TURNSTILE_ALLOWED_HOSTNAMES: "marketplace.example, preview.example",
    });

    const fetchSpy = siteverify({ success: true, hostname: "evil.example" });
    const rejected = await request(app).post("/auth/login").send({
      email: user.email,
      password: "password123",
      turnstileToken: "t",
    });
    expect(rejected.status).toBe(400);
    expect(rejected.body).toEqual({
      error: "Human verification failed. Please try again.",
    });

    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, hostname: "Preview.Example" }),
      ),
    );
    const accepted = await request(app).post("/auth/login").send({
      email: user.email,
      password: "password123",
      turnstileToken: "t",
    });
    expect(accepted.status).toBe(200);
  });

  it("sends a timeout signal and answers 502 when siteverify times out", async () => {
    restore = setEnv({ TURNSTILE_SECRET_KEY: "secret" });
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(
        new DOMException("The operation timed out", "TimeoutError"),
      );

    const response = await request(app)
      .post("/turnstile/verify")
      .send({ token: "t" });
    expect(response.status).toBe(502);
    const init = fetchSpy.mock.calls[0][1] as RequestInit;
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});
