import { DEFAULT_CONFIG } from "@marketplace/shared/planned";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  buildQueryString,
  displayableServerMessage,
  errorCategory,
  isApiError,
  parseRetryAfter,
} from "../src/index.ts";
import {
  BASE_URL,
  empty,
  IDS,
  json,
  listingDetail,
  listingSummary,
  setupClient,
  signIn,
} from "./helpers.ts";

afterEach(() => {
  vi.useRealTimers();
});

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (isApiError(error)) return error;
    throw error;
  }
  throw new Error("Expected the request to fail");
}

describe("request pipeline", () => {
  it("parses a successful response with its shared schema", async () => {
    const setup = setupClient();
    setup.fake.on(
      "GET",
      "/listings",
      json(200, { listings: [listingSummary(IDS.listing)], total: 1 }),
    );

    const page = await setup.api.listings.list({
      q: "bike",
      category: 3,
      ids: [IDS.listing, IDS.listing2],
      sort: "price_asc",
      limit: 20,
      offset: 0,
      city: "",
    });

    expect(page.total).toBe(1);
    expect(page.listings[0]?.id).toBe(IDS.listing);
    const [call] = setup.fake.calls;
    expect(call?.url.toString()).toBe(
      `${BASE_URL}/listings?q=bike&category=3&ids=${IDS.listing}%2C${IDS.listing2}&sort=price_asc&limit=20&offset=0`,
    );
    expect(call?.headers.accept).toBe("application/json");
    expect(call?.headers.authorization).toBeUndefined();
    expect(call?.headers["content-type"]).toBeUndefined();
  });

  it("sends JSON bodies with a JSON content type and the app version", async () => {
    const setup = setupClient({ appVersion: "1.4.0" });
    setup.fake.on("POST", "/auth/password-reset/request", empty());

    await expect(
      setup.api.auth.requestPasswordReset({ email: "maria@example.com" }),
    ).resolves.toBeUndefined();

    const [call] = setup.fake.calls;
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(call?.headers["x-app-version"]).toBe("1.4.0");
    expect(call?.body).toEqual({ email: "maria@example.com" });
  });

  it("encodes path segments", async () => {
    const setup = setupClient();
    setup.fake.on("GET", "/listings/a%2Fb", json(404, { error: "Not found" }));

    const error = await captureError(setup.api.listings.get("a/b"));
    expect(error.status).toBe(404);
    expect(error.route).toBe("GET /listings/:id");
  });

  it("strips the trailing slash of the base URL", async () => {
    const setup = setupClient({ baseUrl: `${BASE_URL}/` });
    setup.fake.on("GET", "/health", json(200, { status: "ok" }));
    await expect(setup.api.system.health()).resolves.toEqual({ status: "ok" });
  });

  it("maps a 403 EMAIL_NOT_VERIFIED body to an http error with its code", async () => {
    const setup = setupClient();
    setup.fake.on(
      "POST",
      "/auth/login",
      json(403, {
        error: "Please verify your email before logging in.",
        code: "EMAIL_NOT_VERIFIED",
      }),
    );

    const error = await captureError(
      setup.api.auth.login({ email: "a@b.cd", password: "password1" }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe("http");
    expect(error.status).toBe(403);
    expect(error.code).toBe("EMAIL_NOT_VERIFIED");
    expect(error.message).toBe("Please verify your email before logging in.");
    expect(errorCategory(error)).toBe("forbidden");
    expect(setup.tokenStore.token).toBeNull();
  });

  it("reads Retry-After seconds on 429", async () => {
    const setup = setupClient();
    setup.fake.on(
      "POST",
      "/auth/login",
      json(
        429,
        { error: "Too many login attempts, please try again later." },
        { "Retry-After": "42" },
      ),
    );

    const error = await captureError(
      setup.api.auth.login({ email: "a@b.cd", password: "password1" }),
    );

    expect(error.status).toBe(429);
    expect(error.retryAfter).toBe(42);
    expect(error.retryAfterMs).toBe(42_000);
    expect(errorCategory(error)).toBe("rate_limited");
  });

  it("parses Retry-After HTTP dates and the RateLimit-Reset fallback", () => {
    const now = Date.parse("2026-12-09T10:00:00.000Z");
    const date = new Headers({
      "Retry-After": "Wed, 09 Dec 2026 10:01:30 GMT",
    });
    expect(parseRetryAfter(date, now)).toBe(90);
    const past = new Headers({
      "Retry-After": "Wed, 09 Dec 2026 09:00:00 GMT",
    });
    expect(parseRetryAfter(past, now)).toBe(0);
    const reset = new Headers({ "RateLimit-Reset": "17" });
    expect(parseRetryAfter(reset, now)).toBe(17);
    expect(parseRetryAfter(new Headers({ "Retry-After": "soon" }), now)).toBe(
      null,
    );
    expect(parseRetryAfter(new Headers(), now)).toBeNull();
  });

  it("hides non-displayable server messages", async () => {
    const setup = setupClient();
    setup.fake.on(
      "GET",
      "/categories",
      new Response("<html>Bad gateway</html>", { status: 502 }),
    );

    const error = await captureError(setup.api.categories.list());
    expect(error.message).toBe("");
    expect(error.raw).toBe("<html>Bad gateway</html>");
    expect(errorCategory(error)).toBe("server");
    expect(displayableServerMessage("Internal server error")).toBe("");
    expect(displayableServerMessage("Cannot GET /nope")).toBe("");
    expect(displayableServerMessage("x".repeat(201))).toBe("");
    expect(displayableServerMessage(42)).toBe("");
    expect(displayableServerMessage(" Title is required ")).toBe(
      "Title is required",
    );
  });

  it("maps every status family to an error category", () => {
    const http = (status: number) =>
      new ApiError({ kind: "http", route: "GET /x", status });
    expect(errorCategory(http(400))).toBe("validation");
    expect(errorCategory(http(401))).toBe("unauthorized");
    expect(errorCategory(http(404))).toBe("not_found");
    expect(errorCategory(http(409))).toBe("conflict");
    expect(errorCategory(http(413))).toBe("payload_too_large");
    expect(errorCategory(http(507))).toBe("storage_full");
    expect(errorCategory(http(503))).toBe("server");
    expect(errorCategory(http(418))).toBe("unknown");
    expect(errorCategory(new ApiError({ kind: "timeout", route: "x" }))).toBe(
      "timeout",
    );
    expect(errorCategory(new Error("boom"))).toBe("unknown");
  });

  it("reports a contract failure and keeps the raw body", async () => {
    const setup = setupClient();
    const raw = { listing: { ...listingDetail(), price: "450.00" } };
    setup.fake.on("GET", `/listings/${IDS.listing}`, json(200, raw));

    const error = await captureError(setup.api.listings.get(IDS.listing));

    expect(error.kind).toBe("contract");
    expect(error.status).toBe(200);
    expect(error.raw).toEqual(raw);
    expect(error.issues).toEqual(["listing.price"]);
    expect(errorCategory(error)).toBe("contract");
    const contractLog = setup.logs.entries.find(
      (entry) => entry.event === "api.contract",
    );
    expect(contractLog?.data).toEqual({
      route: "GET /listings/:id",
      status: 200,
      issues: ["listing.price"],
    });
  });

  it("treats a non-JSON success body as a contract failure", async () => {
    const setup = setupClient();
    setup.fake.on("GET", "/categories", new Response("ok", { status: 200 }));

    const error = await captureError(setup.api.categories.list());
    expect(error.kind).toBe("contract");
    expect(error.raw).toBe("ok");
    expect(error.issues).toEqual(["(body)"]);
  });

  it("maps a rejected fetch to a network error", async () => {
    const setup = setupClient();
    const cause = new TypeError("Network request failed");
    setup.fake.on("GET", "/categories", () => {
      throw cause;
    });

    const error = await captureError(setup.api.categories.list());
    expect(error.kind).toBe("network");
    expect(error.status).toBeNull();
    expect(error.cause).toBe(cause);
    expect(errorCategory(error)).toBe("network");
  });

  it("aborts after the timeout and reports a timeout error", async () => {
    const setup = setupClient({ timeoutMs: 25 });
    setup.fake.on(
      "GET",
      "/categories",
      (request) =>
        new Promise<Response>((_resolve, reject) => {
          request.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );

    const error = await captureError(setup.api.categories.list());
    expect(error.kind).toBe("timeout");
    expect(error.route).toBe("GET /categories");
  });

  it("accepts a per-request timeout and a timeout function", async () => {
    let timeout = 10_000;
    const setup = setupClient({ timeoutMs: () => timeout });
    const hang = (request: { signal: AbortSignal | null }) =>
      new Promise<Response>((_resolve, reject) => {
        request.signal?.addEventListener("abort", () =>
          reject(new Error("aborted")),
        );
      });
    setup.fake.on("GET", "/health", hang);

    const perRequest = await captureError(
      setup.api.system.health({ timeoutMs: 5 }),
    );
    expect(perRequest.kind).toBe("timeout");

    timeout = 5;
    const fromFunction = await captureError(setup.api.system.health());
    expect(fromFunction.kind).toBe("timeout");
  });

  it("rethrows the caller's abort reason instead of an ApiError", async () => {
    const setup = setupClient();
    setup.fake.on(
      "GET",
      "/categories",
      (request) =>
        new Promise<Response>((_resolve, reject) => {
          request.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    );
    const controller = new AbortController();
    const reason = new Error("screen closed");

    const pending = setup.api.categories.list({ signal: controller.signal });
    controller.abort(reason);
    await expect(pending).rejects.toBe(reason);

    const already = new AbortController();
    already.abort(reason);
    await expect(
      setup.api.categories.list({ signal: already.signal }),
    ).rejects.toBe(reason);
  });

  it("returns /config defaults when the server has no /config route", async () => {
    const setup = setupClient({
      configDefaults: { turnstileSiteKey: "site-key" },
    });
    setup.fake.on("GET", "/config", json(404, { error: "Not found" }));

    const config = await setup.api.config.get();

    expect(config.features).toEqual(DEFAULT_CONFIG.features);
    expect(config.turnstile.siteKey).toBe("site-key");
  });

  it("parses /config when the server has it and rethrows other failures", async () => {
    const setup = setupClient();
    setup.fake.once(
      "GET",
      "/config",
      json(200, {
        ...DEFAULT_CONFIG,
        features: { ...DEFAULT_CONFIG.features, wsStrictAuth: true },
      }),
    );
    setup.fake.once("GET", "/config", json(500, { error: "boom" }));

    const config = await setup.api.config.get();
    expect(config.features.wsStrictAuth).toBe(true);
    const error = await captureError(setup.api.config.get());
    expect(error.status).toBe(500);
  });

  it("never logs tokens, bodies, emails or concrete ids", async () => {
    const setup = setupClient();
    const pair = await signIn(setup);
    setup.fake.on(
      "GET",
      `/listings/${IDS.listing}`,
      json(200, { listing: listingDetail() }),
    );
    setup.fake.on(
      "POST",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(500, { error: "Internal server error" }),
    );

    await setup.api.listings.get(IDS.listing);
    await captureError(
      setup.api.messages.send(IDS.listing, IDS.other, "my phone is 0888"),
    );

    const logged = JSON.stringify(setup.logs.entries);
    expect(setup.logs.entries.length).toBeGreaterThan(0);
    for (const secret of [
      pair.accessToken,
      pair.refreshToken,
      "maria@example.com",
      "secret-pass",
      "0888",
      IDS.listing,
      IDS.other,
    ]) {
      expect(logged).not.toContain(secret);
    }
    expect(logged).toContain("POST /messages/:listingId/:otherId");
  });

  it("swallows logger failures", async () => {
    const setup = setupClient({
      logger: {
        debug: () => {
          throw new Error("logger down");
        },
      },
    });
    setup.fake.on("GET", "/health", json(200, { status: "ok" }));
    await expect(setup.api.system.health()).resolves.toEqual({ status: "ok" });
  });

  it("builds query strings from scalar and list values", () => {
    expect(buildQueryString(undefined)).toBe("");
    expect(buildQueryString({ a: undefined, b: null, c: "" })).toBe("");
    expect(buildQueryString({ ids: [] })).toBe("");
    expect(buildQueryString({ q: "a b", n: 0, ids: ["x", "y"] })).toBe(
      "?q=a+b&n=0&ids=x%2Cy",
    );
  });

  it("uses the global fetch when none is injected", async () => {
    const original = globalThis.fetch;
    const globalFetch = vi.fn(async () => json(200, { status: "ok" }));
    globalThis.fetch = globalFetch as unknown as typeof fetch;
    try {
      const { createApiClient } = await import("../src/index.ts");
      const api = createApiClient({
        baseUrl: BASE_URL,
        tokenStore: {
          getRefreshToken: async () => null,
          setRefreshToken: async () => undefined,
        },
      });
      await expect(api.system.health()).resolves.toEqual({ status: "ok" });
      expect(globalFetch).toHaveBeenCalledOnce();
    } finally {
      globalThis.fetch = original;
    }
  });
});
