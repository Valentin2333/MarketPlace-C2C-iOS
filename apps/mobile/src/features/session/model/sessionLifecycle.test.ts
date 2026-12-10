import { queryKeys } from "@marketplace/api-client/query";
import {
  createTestAppData,
  type FakeRoute,
  type TestAppData,
  testUser,
} from "@/data/testing";
import {
  createSessionController,
  RESTORE_SPLASH_LIMIT_MS,
  RESTORE_STEP_LIMIT_MS,
} from "./sessionController";
import { resetSessionStore, sessionStore } from "./sessionStore";

const snapshotJson = JSON.stringify({
  id: testUser.id,
  role: "user",
  name: "Ana",
  avatarUrl: null,
});

const tokens = {
  status: 200,
  body: { accessToken: "access-1", refreshToken: "refresh-2" },
};

const signedInRoutes = {
  "POST /auth/refresh": tokens,
  "GET /auth/me": { status: 200, body: { user: testUser } },
  "POST /auth/logout": { status: 204 },
  "GET /favorites": { status: 200, body: { listingIds: [] } },
};

function deferred() {
  let resolve: (route: FakeRoute) => void = () => undefined;
  const promise = new Promise<FakeRoute>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let app: TestAppData;

function controllerFor(test: TestAppData) {
  return createSessionController({ data: test.data, store: sessionStore });
}

async function bearerAfterSessionEnd(test: TestAppData) {
  const before = test.fetch.requests.length;
  await test.data.api.favorites.list().catch(() => undefined);
  return test.fetch.requests
    .slice(before)
    .map((request) => request.authorization);
}

beforeEach(() => resetSessionStore());
afterEach(() => {
  jest.useRealTimers();
  app?.data.queryClient.clear();
});

describe("ending a session drops the in-memory access token", () => {
  it("after a realtime session expiry", async () => {
    app = createTestAppData({
      routes: signedInRoutes,
      refreshToken: "refresh-1",
    });
    const controller = controllerFor(app);
    await controller.restore();
    expect(app.data.api.getAccessToken()).toBe("access-1");

    await controller.handleSessionExpired();

    expect(app.data.api.getAccessToken()).toBeNull();
    expect(await bearerAfterSessionEnd(app)).toEqual([null]);
  });

  it("after /auth/me answers 401 during restore", async () => {
    app = createTestAppData({
      routes: {
        ...signedInRoutes,
        "GET /auth/me": { status: 401, body: { error: "Unauthorized" } },
      },
      refreshToken: "refresh-1",
    });
    await controllerFor(app).restore();

    expect(sessionStore.getState().status).toBe("signedOut");
    expect(await bearerAfterSessionEnd(app)).toEqual([null]);
  });

  it("after sign-out", async () => {
    app = createTestAppData({
      routes: signedInRoutes,
      refreshToken: "refresh-1",
    });
    const controller = controllerFor(app);
    await controller.restore();

    await controller.signOut();

    expect(await bearerAfterSessionEnd(app)).toEqual([null]);
  });
});

describe("guest cold start", () => {
  it("removes the previous user's favorites from memory", async () => {
    app = createTestAppData({ routes: signedInRoutes });
    app.data.queryClient.setQueryData(queryKeys.favorites.ids(), ["x"]);
    app.data.queryClient.setQueryData(queryKeys.categories(), [{ id: 1 }]);

    await controllerFor(app).restore();

    expect(
      app.data.queryClient.getQueryData(queryKeys.favorites.ids()),
    ).toBeUndefined();
    expect(app.data.queryClient.getQueryData(queryKeys.categories())).toEqual([
      { id: 1 },
    ]);
  });
});

describe("bans during restore", () => {
  it("applies a ban reported while restoring once the restore settles", async () => {
    const refresh = deferred();
    app = createTestAppData({
      routes: {
        ...signedInRoutes,
        "POST /auth/refresh": () => refresh.promise,
      },
      refreshToken: "refresh-1",
    });
    const controller = controllerFor(app);
    const restoring = controller.restore();
    await flush();

    controller.markBanned();
    expect(sessionStore.getState().status).toBe("restoring");

    refresh.resolve(tokens);
    await restoring;

    expect(sessionStore.getState()).toMatchObject({
      status: "banned",
      user: { id: testUser.id, role: "banned" },
    });
  });

  it("treats 403 ACCOUNT_BANNED from /auth/me as banned, not as offline", async () => {
    app = createTestAppData({
      routes: {
        ...signedInRoutes,
        "GET /auth/me": {
          status: 403,
          body: { error: "Banned", code: "ACCOUNT_BANNED" },
        },
      },
      refreshToken: "refresh-1",
      snapshot: snapshotJson,
    });
    await controllerFor(app).restore();

    expect(sessionStore.getState()).toMatchObject({
      status: "banned",
      user: { id: testUser.id, role: "banned" },
    });
  });
});

describe("session expiry race", () => {
  it("keeps the expired notice when the restore also ends the session", async () => {
    jest.useFakeTimers();
    const refresh = deferred();
    app = createTestAppData({
      routes: {
        ...signedInRoutes,
        "POST /auth/refresh": () => refresh.promise,
      },
      refreshToken: "refresh-1",
      snapshot: snapshotJson,
    });
    const controller = controllerFor(app);
    const restoring = controller.restore();
    await jest.advanceTimersByTimeAsync(RESTORE_SPLASH_LIMIT_MS);
    expect(sessionStore.getState().status).toBe("signedIn");

    await controller.handleSessionExpired();
    refresh.resolve({ status: 401, body: { error: "expired" } });
    await jest.advanceTimersByTimeAsync(0);
    await restoring;

    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      notice: "expired",
    });
  });
});

describe("restore timeouts", () => {
  it("lifts the splash at 3 s even when the keychain hangs", async () => {
    jest.useFakeTimers();
    app = createTestAppData({ routes: signedInRoutes });
    app.data.tokenStore.getRefreshToken = () => new Promise(() => undefined);
    const restoring = controllerFor(app).restore();

    await jest.advanceTimersByTimeAsync(RESTORE_STEP_LIMIT_MS);
    await restoring;

    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      ready: true,
    });
  });
});

describe("sign-out order", () => {
  it("disconnects realtime and clears the UI before the logout request ends", async () => {
    const logout = deferred();
    app = createTestAppData({
      routes: { ...signedInRoutes, "POST /auth/logout": () => logout.promise },
      refreshToken: "refresh-1",
    });
    const controller = controllerFor(app);
    await controller.restore();
    const disconnect = jest.spyOn(app.data.realtime.client, "disconnect");
    app.data.queryClient.setQueryData(queryKeys.favorites.ids(), ["x"]);

    const signingOut = controller.signOut();
    await flush();

    expect(disconnect).toHaveBeenCalled();
    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      user: null,
    });

    logout.resolve({ status: 204 });
    await signingOut;
    expect(app.fetch.calls).toContain("POST /auth/logout");
    expect(
      app.data.queryClient.getQueryData(queryKeys.favorites.ids()),
    ).toBeUndefined();
  });
});
