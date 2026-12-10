import { afterEach, describe, expect, it, vi } from "vitest";
import {
  accessTokenExpiresAt,
  decodeBase64Url,
  decodeJwtPayload,
  isApiError,
  readAccessTokenClaims,
} from "../src/index.ts";
import {
  accessToken,
  empty,
  IDS,
  json,
  MemoryTokenStore,
  makeJwt,
  me,
  setupClient,
  signIn,
  tokenPair,
} from "./helpers.ts";

afterEach(() => {
  vi.useRealTimers();
});

function bearerOf(headers: Record<string, string>): string | undefined {
  return headers.authorization?.replace(/^Bearer /, "");
}

describe("JWT decoding", () => {
  it("decodes base64url payloads without verifying them", () => {
    const token = makeJwt({ sub: IDS.me, role: "admin", iat: 100, exp: 1000 });
    expect(decodeJwtPayload(token)).toEqual({
      sub: IDS.me,
      role: "admin",
      iat: 100,
      exp: 1000,
    });
    expect(readAccessTokenClaims(token)?.role).toBe("admin");
    expect(decodeBase64Url(Buffer.from("Zoë ✓").toString("base64url"))).toBe(
      "Zoë ✓",
    );
    expect(decodeBase64Url("a")).toBeNull();
    expect(decodeBase64Url("!!!!")).toBeNull();
    expect(decodeJwtPayload("not-a-jwt")).toBeNull();
    expect(decodeJwtPayload("a.!!!.c")).toBeNull();
    expect(
      decodeJwtPayload(`a.${Buffer.from("{").toString("base64url")}.c`),
    ).toBeNull();
    expect(readAccessTokenClaims(makeJwt({ role: "user" }))).toBeNull();
  });

  it("computes expiry from receivedAt plus the token lifetime", () => {
    expect(accessTokenExpiresAt({ sub: "x", role: "user" }, 5000)).toBeNull();
    expect(
      accessTokenExpiresAt({ sub: "x", role: "user", iat: 10, exp: 910 }, 5000),
    ).toBe(5000 + 900_000);
    expect(
      accessTokenExpiresAt({ sub: "x", role: "user", exp: 910 }, 5000),
    ).toBe(910_000);
    expect(accessTokenExpiresAt(null, 5000)).toBeNull();
  });
});

describe("session", () => {
  it("stores the refresh token and keeps the access token in memory on login", async () => {
    const setup = setupClient();
    const pair = tokenPair();
    setup.fake.on("POST", "/auth/login", json(200, { user: me, ...pair }));

    const result = await setup.api.auth.login({
      email: me.email,
      password: "secret-pass",
    });

    expect(result).toEqual({ user: me });
    expect(setup.tokenStore.token).toBe(pair.refreshToken);
    expect(setup.api.getAccessToken()).toBe(pair.accessToken);
    expect(setup.api.getAccessTokenExpiresAt()).toBeGreaterThan(Date.now());
  });

  it("starts sessions from Google and email verification", async () => {
    const setup = setupClient();
    const google = tokenPair();
    const verify = tokenPair();
    setup.fake.on("POST", "/auth/google", json(200, { user: me, ...google }));
    setup.fake.on(
      "POST",
      "/auth/verify-email/confirm",
      json(200, { user: me, ...verify }),
    );

    await setup.api.auth.loginWithGoogle({ credential: "google-id-token" });
    expect(setup.tokenStore.token).toBe(google.refreshToken);
    await setup.api.auth.verifyEmail({ token: "email-token" });
    expect(setup.tokenStore.token).toBe(verify.refreshToken);
    expect(setup.api.getAccessToken()).toBe(verify.accessToken);
  });

  it("accepts a token pair obtained outside the client", async () => {
    const setup = setupClient();
    const pair = tokenPair();
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));

    await setup.api.setTokens(pair);
    await setup.api.auth.me();

    expect(setup.tokenStore.token).toBe(pair.refreshToken);
    expect(setup.api.getAccessToken()).toBe(pair.accessToken);
    expect(setup.fake.calls).toHaveLength(1);
    expect(
      setup.fake.callsTo("GET", "/auth/me")[0]?.headers.authorization,
    ).toBe(`Bearer ${pair.accessToken}`);
  });

  it("replaces the current session with an external token pair", async () => {
    const setup = setupClient();
    await signIn(setup);
    const replacement = tokenPair({ role: "admin" });

    await setup.api.setTokens(replacement);

    expect(setup.tokenStore.token).toBe(replacement.refreshToken);
    expect(setup.api.getAccessToken()).toBe(replacement.accessToken);
  });

  it("rejects an empty token pair without touching the session", async () => {
    const setup = setupClient();
    const pair = await signIn(setup);

    await expect(
      setup.api.setTokens({ accessToken: "", refreshToken: "" }),
    ).rejects.toThrow();
    expect(setup.tokenStore.token).toBe(pair.refreshToken);
    expect(setup.api.getAccessToken()).toBe(pair.accessToken);
  });

  it("reports a banned role in an external token pair", async () => {
    const setup = setupClient();

    await setup.api.setTokens(tokenPair({ role: "banned" }));

    expect(setup.onBanned).toHaveBeenCalledOnce();
  });

  it("sends the bearer token on authenticated routes only", async () => {
    const setup = setupClient();
    const pair = await signIn(setup);
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));
    setup.fake.on("GET", "/categories", json(200, { categories: [] }));

    await setup.api.auth.me();
    await setup.api.categories.list();

    expect(
      setup.fake.callsTo("GET", "/auth/me")[0]?.headers.authorization,
    ).toBe(`Bearer ${pair.accessToken}`);
    expect(
      setup.fake.callsTo("GET", "/categories")[0]?.headers.authorization,
    ).toBeUndefined();
  });

  it("refreshes once for concurrent 401s and replays every request once", async () => {
    const setup = setupClient();
    const first = await signIn(setup);
    const second = tokenPair();
    let refreshes = 0;
    setup.fake.on("POST", "/auth/refresh", async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return json(200, second);
    });
    const authorized = (request: { headers: Record<string, string> }) =>
      bearerOf(request.headers) === second.accessToken;
    setup.fake.on("GET", "/favorites", (request) =>
      authorized(request)
        ? json(200, { listingIds: [IDS.listing] })
        : json(401, { error: "Invalid or expired token" }),
    );
    setup.fake.on("GET", "/messages/unread", (request) =>
      authorized(request)
        ? json(200, { unread: [] })
        : json(401, { error: "Invalid or expired token" }),
    );
    setup.fake.on("GET", "/messages/conversations", (request) =>
      authorized(request)
        ? json(200, { conversations: [] })
        : json(401, { error: "Invalid or expired token" }),
    );

    const results = await Promise.all([
      setup.api.favorites.list(),
      setup.api.messages.unread(),
      setup.api.messages.conversations(),
    ]);

    expect(results[0]).toEqual({ listingIds: [IDS.listing] });
    expect(refreshes).toBe(1);
    expect(setup.fake.callsTo("POST", "/auth/refresh")[0]?.body).toEqual({
      refreshToken: first.refreshToken,
    });
    expect(setup.fake.callsTo("GET", "/favorites")).toHaveLength(2);
    expect(setup.fake.callsTo("GET", "/messages/unread")).toHaveLength(2);
    expect(setup.fake.callsTo("GET", "/messages/conversations")).toHaveLength(
      2,
    );
    expect(setup.tokenStore.token).toBe(second.refreshToken);
    expect(setup.api.getAccessToken()).toBe(second.accessToken);
    expect(setup.onSessionExpired).not.toHaveBeenCalled();
  });

  it("replays with a token another request already refreshed", async () => {
    const setup = setupClient();
    await signIn(setup);
    const second = tokenPair();
    let releaseFirst: () => void = () => undefined;
    setup.fake.once(
      "GET",
      "/favorites",
      () =>
        new Promise<Response>((resolve) => {
          releaseFirst = () =>
            resolve(json(401, { error: "Invalid or expired token" }));
        }),
    );
    setup.fake.on("GET", "/favorites", json(200, { listingIds: [] }));
    setup.fake.once("GET", "/auth/me", json(401, { error: "expired" }));
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));
    setup.fake.on("POST", "/auth/refresh", json(200, second));

    const pending = setup.api.favorites.list();
    await vi.waitFor(() => expect(setup.fake.calls.length).toBeGreaterThan(1));
    await setup.api.auth.me();
    releaseFirst();
    await pending;

    expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(1);
    expect(
      bearerOf(setup.fake.callsTo("GET", "/favorites")[1]?.headers ?? {}),
    ).toBe(second.accessToken);
  });

  it("ends the session when the replay is rejected again", async () => {
    const setup = setupClient();
    await signIn(setup);
    setup.fake.on("POST", "/auth/refresh", json(200, tokenPair()));
    setup.fake.on("GET", "/favorites", json(401, { error: "Invalid token" }));

    const error = await setup.api.favorites.list().catch((caught) => caught);

    expect(isApiError(error) && error.status).toBe(401);
    expect(setup.fake.callsTo("GET", "/favorites")).toHaveLength(2);
    expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(1);
    expect(setup.onSessionExpired).toHaveBeenCalledOnce();
    expect(setup.tokenStore.token).toBeNull();
    expect(setup.api.getAccessToken()).toBeNull();
  });

  it("clears tokens and reports session expiry when the refresh token is rejected", async () => {
    const setup = setupClient();
    await signIn(setup);
    setup.fake.on(
      "POST",
      "/auth/refresh",
      json(401, { error: "Invalid or expired refresh token" }),
    );
    setup.fake.on("GET", "/favorites", json(401, { error: "Invalid token" }));

    const error = await setup.api.favorites.list().catch((caught) => caught);

    expect(isApiError(error) && error.route).toBe("GET /favorites");
    expect(setup.fake.callsTo("GET", "/favorites")).toHaveLength(1);
    expect(setup.onSessionExpired).toHaveBeenCalledOnce();
    expect(setup.tokenStore.token).toBeNull();
    expect(setup.api.getAccessToken()).toBeNull();
  });

  it("keeps the session when the refresh fails on the network", async () => {
    const setup = setupClient();
    const pair = await signIn(setup);
    setup.fake.on("POST", "/auth/refresh", () => {
      throw new TypeError("Network request failed");
    });
    setup.fake.on("GET", "/favorites", json(401, { error: "Invalid token" }));

    const error = await setup.api.favorites.list().catch((caught) => caught);

    expect(isApiError(error) && error.kind).toBe("network");
    expect(isApiError(error) && error.route).toBe("POST /auth/refresh");
    expect(setup.onSessionExpired).not.toHaveBeenCalled();
    expect(setup.tokenStore.token).toBe(pair.refreshToken);
  });

  it("does not refresh for a 401 from a request without a session", async () => {
    const setup = setupClient();
    setup.fake.on("GET", "/favorites", json(401, { error: "Missing token" }));

    const error = await setup.api.favorites.list().catch((caught) => caught);

    expect(isApiError(error) && error.status).toBe(401);
    expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(0);
    expect(setup.onSessionExpired).not.toHaveBeenCalled();
  });

  it("refreshes proactively when the access token expires within 60 s", async () => {
    const setup = setupClient();
    await signIn(setup, me, { ttlSec: 30 });
    const fresh = tokenPair();
    setup.fake.on("POST", "/auth/refresh", json(200, fresh));
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));

    await setup.api.auth.me();

    expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(1);
    expect(
      bearerOf(setup.fake.callsTo("GET", "/auth/me")[0]?.headers ?? {}),
    ).toBe(fresh.accessToken);
  });

  it("falls back to a still-valid token when a proactive refresh fails", async () => {
    const setup = setupClient();
    const pair = await signIn(setup, me, { ttlSec: 30 });
    setup.fake.on("POST", "/auth/refresh", () => {
      throw new TypeError("offline");
    });
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));

    await setup.api.auth.me();

    expect(
      bearerOf(setup.fake.callsTo("GET", "/auth/me")[0]?.headers ?? {}),
    ).toBe(pair.accessToken);
  });

  it("measures token lifetime from when it was received, not the device clock", async () => {
    const setup = setupClient();
    const skewed = makeJwt({
      sub: IDS.me,
      role: "user",
      iat: 1_000,
      exp: 1_900,
    });
    setup.fake.on(
      "POST",
      "/auth/login",
      json(200, {
        user: me,
        accessToken: skewed,
        refreshToken: "r".repeat(96),
      }),
    );
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));
    await setup.api.auth.login({ email: me.email, password: "secret-pass" });

    await setup.api.auth.me();

    expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(0);
    expect(setup.api.getAccessTokenExpiresAt()).toBeGreaterThan(
      Date.now() + 800_000,
    );
  });

  it("returns a fresh token for the WebSocket with a 120 s margin", async () => {
    const setup = setupClient();
    await signIn(setup, me, { ttlSec: 100 });
    const fresh = tokenPair();
    setup.fake.on("POST", "/auth/refresh", json(200, fresh));

    expect(await setup.api.getFreshAccessToken()).not.toBe(fresh.accessToken);
    expect(await setup.api.getFreshAccessToken({ minValiditySec: 120 })).toBe(
      fresh.accessToken,
    );
  });

  it("restores a session from the stored refresh token", async () => {
    const stored = new MemoryTokenStore("stored-refresh");
    const setup = setupClient({ tokenStore: stored });
    const pair = tokenPair();
    setup.fake.on("POST", "/auth/refresh", json(200, pair));
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));

    await expect(setup.api.restoreSession()).resolves.toEqual(me);
    expect(setup.fake.callsTo("POST", "/auth/refresh")[0]?.body).toEqual({
      refreshToken: "stored-refresh",
    });
    expect(stored.token).toBe(pair.refreshToken);
  });

  it("restores nothing without a stored refresh token", async () => {
    const setup = setupClient();
    await expect(setup.api.restoreSession()).resolves.toBeNull();
    expect(setup.fake.calls).toHaveLength(0);
    expect(setup.onSessionExpired).not.toHaveBeenCalled();
  });

  it("restores nothing when the refresh token was revoked", async () => {
    const setup = setupClient({ refreshToken: "revoked" });
    setup.fake.on(
      "POST",
      "/auth/refresh",
      json(401, { error: "Invalid or expired refresh token" }),
    );

    await expect(setup.api.restoreSession()).resolves.toBeNull();
    expect(setup.onSessionExpired).toHaveBeenCalledOnce();
    expect(setup.tokenStore.token).toBeNull();
  });

  it("restores nothing when the account no longer exists", async () => {
    const setup = setupClient({ refreshToken: "stored" });
    setup.fake.on("POST", "/auth/refresh", json(200, tokenPair()));
    setup.fake.on("GET", "/auth/me", json(404, { error: "User not found" }));

    await expect(setup.api.restoreSession()).resolves.toBeNull();
    expect(setup.tokenStore.token).toBeNull();
  });

  it("surfaces a network failure while restoring, keeping the stored token", async () => {
    const setup = setupClient({ refreshToken: "stored" });
    setup.fake.on("POST", "/auth/refresh", json(200, tokenPair()));
    setup.fake.on("GET", "/auth/me", json(503, { error: "Waking up" }));

    const error = await setup.api.restoreSession().catch((caught) => caught);
    expect(isApiError(error) && error.status).toBe(503);
    expect(setup.tokenStore.token).not.toBeNull();
  });

  it("returns null when /auth/me rejects the refreshed token", async () => {
    const setup = setupClient({ refreshToken: "stored" });
    setup.fake.on("POST", "/auth/refresh", json(200, tokenPair()));
    setup.fake.on("GET", "/auth/me", json(401, { error: "Invalid token" }));

    await expect(setup.api.restoreSession()).resolves.toBeNull();
  });

  it("logs out best-effort and always clears tokens", async () => {
    const setup = setupClient();
    const pair = await signIn(setup);
    setup.fake.on("POST", "/auth/logout", () => {
      throw new TypeError("offline");
    });

    await expect(setup.api.auth.logout()).resolves.toBeUndefined();

    expect(setup.fake.callsTo("POST", "/auth/logout")[0]?.body).toEqual({
      refreshToken: pair.refreshToken,
    });
    expect(setup.tokenStore.token).toBeNull();
    expect(setup.api.getAccessToken()).toBeNull();

    await setup.api.auth.logout();
    expect(setup.fake.callsTo("POST", "/auth/logout")).toHaveLength(1);
  });

  it("discards a refresh that finishes after logout", async () => {
    const setup = setupClient();
    await signIn(setup, me, { ttlSec: 10 });
    let release: () => void = () => undefined;
    setup.fake.on(
      "POST",
      "/auth/refresh",
      () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(json(200, tokenPair()));
        }),
    );
    setup.fake.on("POST", "/auth/logout", empty());

    const refreshing = setup.api.refreshAccessToken();
    const loggingOut = setup.api.auth.logout();
    await vi.waitFor(() =>
      expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(1),
    );
    release();
    await refreshing;
    await loggingOut;

    expect(setup.tokenStore.token).toBeNull();
    expect(setup.api.getAccessToken()).toBeNull();
  });

  it("ignores a refresh result when the session was replaced meanwhile", async () => {
    const setup = setupClient();
    await signIn(setup);
    let release: () => void = () => undefined;
    setup.fake.on(
      "POST",
      "/auth/refresh",
      () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(json(200, tokenPair()));
        }),
    );

    const refreshing = setup.api.refreshAccessToken();
    await vi.waitFor(() =>
      expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(1),
    );
    const replacement = await signIn(setup);
    release();

    await expect(refreshing).resolves.toBe(replacement.accessToken);
    expect(setup.tokenStore.token).toBe(replacement.refreshToken);
  });

  it("clears the session after deleting the account", async () => {
    const setup = setupClient();
    await signIn(setup);
    setup.fake.on("DELETE", "/users/me", empty());

    await setup.api.users.deleteMe();

    expect(setup.tokenStore.token).toBeNull();
    expect(setup.api.getAccessToken()).toBeNull();
  });

  it("reports a banned role claim once per session", async () => {
    const setup = setupClient();
    await signIn(setup, { ...me, role: "banned" }, { role: "banned" });
    setup.fake.on("POST", "/auth/refresh", () =>
      json(200, tokenPair({ role: "banned" })),
    );
    await setup.api.refreshAccessToken();

    expect(setup.onBanned).toHaveBeenCalledOnce();

    await setup.api.clearSession();
    await signIn(setup, { ...me, role: "banned" }, { role: "banned" });
    expect(setup.onBanned).toHaveBeenCalledTimes(2);
  });

  it("reports 403 ACCOUNT_BANNED responses", async () => {
    const setup = setupClient();
    await signIn(setup);
    setup.fake.on(
      "POST",
      "/listings",
      json(403, { error: "Account suspended", code: "ACCOUNT_BANNED" }),
    );

    const error = await setup.api.listings
      .create({
        title: "Desk",
        description: "A sturdy oak desk with two drawers.",
        price: 10,
        city: "Sofia",
        categoryId: 1,
      })
      .catch((caught) => caught);

    expect(isApiError(error) && error.code).toBe("ACCOUNT_BANNED");
    expect(setup.onBanned).toHaveBeenCalledOnce();
  });

  it("issues an access token that carries the user id", () => {
    expect(readAccessTokenClaims(accessToken({ sub: IDS.other }))?.sub).toBe(
      IDS.other,
    );
  });
});
