import { describe, expect, it, vi } from "vitest";
import { isApiError, REDACTED_RAW } from "../src/index.ts";
import {
  IDS,
  json,
  listingDetail,
  me,
  setupClient,
  signIn,
  tokenPair,
} from "./helpers.ts";

describe("session regressions", () => {
  it("reports session expiry once when parallel replays are all rejected", async () => {
    const setup = setupClient();
    await signIn(setup);
    setup.fake.on("POST", "/auth/refresh", async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return json(200, tokenPair());
    });
    setup.fake.on("GET", "/favorites", json(401, { error: "Invalid token" }));
    setup.fake.on(
      "GET",
      "/messages/unread",
      json(401, { error: "Invalid token" }),
    );
    setup.fake.on(
      "GET",
      "/messages/conversations",
      json(401, { error: "Invalid token" }),
    );

    await Promise.allSettled([
      setup.api.favorites.list(),
      setup.api.messages.unread(),
      setup.api.messages.conversations(),
    ]);

    expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(1);
    expect(setup.onSessionExpired).toHaveBeenCalledOnce();
    expect(setup.tokenStore.token).toBeNull();
  });

  it("keeps a new login when a late replay of the old session is rejected", async () => {
    const setup = setupClient();
    await signIn(setup);
    let releaseReplay: () => void = () => undefined;
    setup.fake.once("GET", "/favorites", json(401, { error: "expired" }));
    setup.fake.once(
      "GET",
      "/favorites",
      () =>
        new Promise<Response>((resolve) => {
          releaseReplay = () => resolve(json(401, { error: "expired" }));
        }),
    );
    setup.fake.on("POST", "/auth/refresh", json(200, tokenPair()));

    const pending = setup.api.favorites.list().catch((error) => error);
    await vi.waitFor(() =>
      expect(setup.fake.callsTo("GET", "/favorites")).toHaveLength(2),
    );
    const relogin = await signIn(setup);
    releaseReplay();
    const error = await pending;

    expect(isApiError(error) && error.status).toBe(401);
    expect(setup.onSessionExpired).not.toHaveBeenCalled();
    expect(setup.tokenStore.token).toBe(relogin.refreshToken);
    expect(setup.api.getAccessToken()).toBe(relogin.accessToken);
  });

  it("reports expiry again for a later session", async () => {
    const setup = setupClient();
    setup.fake.on(
      "POST",
      "/auth/refresh",
      json(401, { error: "Invalid or expired refresh token" }),
    );
    await signIn(setup);
    await setup.api.refreshAccessToken();
    await signIn(setup);
    await setup.api.refreshAccessToken();

    expect(setup.onSessionExpired).toHaveBeenCalledTimes(2);
  });

  it("gives every caller joining a failed refresh the still-valid token", async () => {
    const setup = setupClient();
    const pair = await signIn(setup, me, { ttlSec: 30 });
    setup.fake.on("POST", "/auth/refresh", async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      throw new TypeError("Network request failed");
    });

    const tokens = await Promise.all([
      setup.api.getFreshAccessToken(),
      setup.api.getFreshAccessToken(),
      setup.api.getFreshAccessToken({ minValiditySec: 120 }),
    ]);

    expect(tokens).toEqual([
      pair.accessToken,
      pair.accessToken,
      pair.accessToken,
    ]);
    expect(setup.fake.callsTo("POST", "/auth/refresh")).toHaveLength(1);
  });

  it("redacts raw bodies of auth routes so tokens never sit in errors", async () => {
    const setup = setupClient({ refreshToken: "stored-refresh" });
    const pair = tokenPair();
    setup.fake.on(
      "POST",
      "/auth/login",
      json(200, { user: { id: IDS.me }, ...pair }),
    );
    setup.fake.on(
      "POST",
      "/auth/refresh",
      json(500, { error: "Internal server error", refreshToken: "leak" }),
    );
    setup.fake.on(
      "GET",
      `/listings/${IDS.listing}`,
      json(200, { listing: { ...listingDetail(), price: "1" } }),
    );

    const login = await setup.api.auth
      .login({ email: me.email, password: "secret-pass" })
      .catch((error) => error);
    const refresh = await setup.api
      .refreshAccessToken()
      .catch((error) => error);
    const listing = await setup.api.listings
      .get(IDS.listing)
      .catch((error) => error);

    expect(isApiError(login) && login.kind).toBe("contract");
    expect(isApiError(login) && login.raw).toBe(REDACTED_RAW);
    expect(isApiError(refresh) && refresh.raw).toBe(REDACTED_RAW);
    expect(JSON.stringify([login.raw, refresh.raw])).not.toContain(
      pair.refreshToken,
    );
    expect(isApiError(listing) && listing.raw).toMatchObject({
      listing: { price: "1" },
    });
  });
});
