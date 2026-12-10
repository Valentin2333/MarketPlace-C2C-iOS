import { ApiError } from "@marketplace/api-client";
import { createDefaultConfig } from "@marketplace/shared/planned";
import { AppleAuthRequestError, requestAppleSession } from "./appleSignIn";
import {
  authErrorView,
  formatClock,
  isTurnstileError,
  TURNSTILE_MISSING,
  turnstileMessage,
} from "./errors";
import {
  parseCheckEmailReason,
  parseEmailParam,
  parseEmailToken,
} from "./params";
import {
  isAllowedTurnstileNavigation,
  parseTurnstileMessage,
  resolveTurnstile,
  TURNSTILE_TEST_SITE_KEY,
  turnstilePageUrl,
} from "./turnstile";

const token = "a".repeat(64);

describe("params", () => {
  it("accepts only 64-character hex tokens", () => {
    expect(parseEmailToken(token)).toBe(token);
    expect(parseEmailToken([` ${token} `])).toBe(token);
    expect(parseEmailToken("abc")).toBeNull();
    expect(parseEmailToken(undefined)).toBeNull();
  });

  it("parses emails and check-email reasons", () => {
    expect(parseEmailParam(" ana@example.com ")).toBe("ana@example.com");
    expect(parseEmailParam("not-an-email")).toBeNull();
    expect(parseCheckEmailReason("unverified")).toBe("unverified");
    expect(parseCheckEmailReason("other")).toBe("registered");
  });
});

describe("turnstile", () => {
  const off = createDefaultConfig({ turnstileSiteKey: null });
  const on = {
    turnstile: { required: true, siteKey: null },
  } as unknown as typeof off;

  it("skips the widget when the server does not require it", () => {
    expect(resolveTurnstile(off, { appEnv: "local" })).toEqual({
      required: false,
      siteKey: null,
    });
  });

  it("uses the test key outside production and nothing in production", () => {
    expect(resolveTurnstile(on, { appEnv: "staging" }).siteKey).toBe(
      TURNSTILE_TEST_SITE_KEY,
    );
    expect(resolveTurnstile(on, { appEnv: "production" }).siteKey).toBeNull();
    expect(
      resolveTurnstile(on, { appEnv: "production", turnstileSiteKey: "k" })
        .siteKey,
    ).toBe("k");
  });

  it("builds the page url and parses bridge messages", () => {
    const url = turnstilePageUrl(undefined, "https://app.test/", "k", "dark");
    expect(url).toBe("https://app.test/turnstile.html?sitekey=k&theme=dark");
    expect(parseTurnstileMessage('{"type":"success","token":"t"}')).toEqual({
      type: "success",
      token: "t",
    });
    expect(parseTurnstileMessage('{"type":"expired"}')).toEqual({
      type: "expired",
    });
    expect(parseTurnstileMessage("nope")).toBeNull();
  });

  it("restricts navigation to the page and Cloudflare", () => {
    const origin = "https://app.test";
    expect(isAllowedTurnstileNavigation("https://app.test/x", origin)).toBe(
      true,
    );
    expect(
      isAllowedTurnstileNavigation(
        "https://challenges.cloudflare.com/x",
        origin,
      ),
    ).toBe(true);
    expect(isAllowedTurnstileNavigation("https://evil.test", origin)).toBe(
      false,
    );
  });
});

describe("errors", () => {
  it("formats a countdown clock", () => {
    expect(formatClock(61_000)).toBe("1:01");
    expect(formatClock(0)).toBe("0:00");
  });

  it("maps turnstile failures", () => {
    const view = {
      kind: "validation",
      code: null,
      status: 400,
      message: TURNSTILE_MISSING,
      retryAfterMs: null,
    };
    expect(isTurnstileError(view)).toBe(true);
    expect(isTurnstileError({ ...view, message: "Other" })).toBe(false);
    expect(turnstileMessage({ ...view, status: 502 })).toMatch(/verification/i);
  });

  it("falls back to generic copy for unknown errors", () => {
    expect(authErrorView(new Error("boom")).message).toBe(
      "Something went wrong. Please try again.",
    );
  });

  it("keeps the status and code of api errors", () => {
    const error = new ApiError({
      kind: "http",
      route: "POST /auth/login",
      status: 403,
      code: "EMAIL_NOT_VERIFIED",
      message: "Please verify your email before logging in.",
    });
    const view = authErrorView(error);
    expect(view.status).toBe(403);
    expect(view.code).toBe("EMAIL_NOT_VERIFIED");
  });
});

describe("requestAppleSession", () => {
  const user = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "ana@example.com",
    name: "Ana",
    city: null,
    avatarUrl: null,
    role: "user",
    emailVerified: true,
  };

  it("posts the identity token and parses the session", async () => {
    const fetchImpl = jest.fn(
      async () =>
        new Response(
          JSON.stringify({ user, accessToken: "a", refreshToken: "r" }),
          { status: 200 },
        ),
    );
    const result = await requestAppleSession(
      "https://api.test/",
      { identityToken: "id", authorizationCode: "c", nonce: "n" },
      fetchImpl,
    );
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.test/auth/apple",
      expect.objectContaining({ method: "POST" }),
    );
    expect(result.accessToken).toBe("a");
  });

  it("throws a typed error with the server message", async () => {
    const fetchImpl = jest.fn(
      async () =>
        new Response(JSON.stringify({ error: "Nope" }), {
          status: 401,
          headers: { "retry-after": "3" },
        }),
    );
    await expect(
      requestAppleSession("https://api.test", {} as never, fetchImpl),
    ).rejects.toEqual(expect.any(AppleAuthRequestError));
    await expect(
      requestAppleSession("https://api.test", {} as never, fetchImpl),
    ).rejects.toMatchObject({
      status: 401,
      message: "Nope",
      retryAfterMs: 3000,
    });
  });
});
