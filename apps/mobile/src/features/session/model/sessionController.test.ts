import { queryKeys } from "@marketplace/api-client/query";
import { PERSIST_STORAGE_KEY } from "@/data/persistence";
import { createTestAppData, type TestAppData, testUser } from "@/data/testing";
import {
  createSessionController,
  INSTALL_MARKER_KEY,
  RESTORE_SPLASH_LIMIT_MS,
} from "./sessionController";
import { resetSessionStore, sessionStore } from "./sessionStore";

const snapshotJson = JSON.stringify({
  id: testUser.id,
  role: "user",
  name: "Ana",
  avatarUrl: null,
});

const signedInRoutes = {
  "POST /auth/refresh": {
    status: 200,
    body: { accessToken: "access-1", refreshToken: "refresh-2" },
  },
  "GET /auth/me": { status: 200, body: { user: testUser } },
  "POST /auth/logout": { status: 204 },
};

let app: TestAppData;

function controllerFor(test: TestAppData) {
  return createSessionController({ data: test.data, store: sessionStore });
}

beforeEach(() => resetSessionStore());
afterEach(() => app?.data.queryClient.clear());

describe("session restore", () => {
  it("signs in with the server user", async () => {
    app = createTestAppData({
      routes: signedInRoutes,
      refreshToken: "refresh-1",
    });
    await controllerFor(app).restore();

    expect(sessionStore.getState()).toMatchObject({
      status: "signedIn",
      ready: true,
      user: expect.objectContaining({ id: testUser.id, email: testUser.email }),
    });
    expect(app.tokens.value).toBe("refresh-2");
    expect(JSON.parse(app.snapshot.value ?? "null")).toEqual(
      JSON.parse(snapshotJson),
    );
    expect(app.data.queryClient.getQueryData(queryKeys.auth.me())).toEqual(
      testUser,
    );
  });

  it("is signed out at once without a refresh token", async () => {
    app = createTestAppData({ routes: signedInRoutes, snapshot: snapshotJson });
    await controllerFor(app).restore();

    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      ready: true,
    });
    expect(app.snapshot.value).toBeNull();
    expect(app.fetch.calls).toEqual([]);
  });

  it("signs out when the refresh token is rejected", async () => {
    app = createTestAppData({
      routes: { "POST /auth/refresh": { status: 401, body: { error: "x" } } },
      refreshToken: "refresh-1",
      snapshot: snapshotJson,
    });
    await controllerFor(app).restore();

    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      user: null,
      notice: null,
    });
    expect(app.tokens.value).toBeNull();
    expect(app.snapshot.value).toBeNull();
  });

  it("keeps the cached user when the server is unreachable", async () => {
    app = createTestAppData({
      routes: {
        "POST /auth/refresh": () => Promise.reject(new TypeError("offline")),
      },
      refreshToken: "refresh-1",
      snapshot: snapshotJson,
    });
    await controllerFor(app).restore();

    expect(sessionStore.getState()).toMatchObject({
      status: "signedIn",
      user: { id: testUser.id, name: "Ana" },
    });
    expect(app.tokens.value).toBe("refresh-1");
  });

  it("falls back to the cached user after 3 s and applies the server answer later", async () => {
    jest.useFakeTimers();
    let answer: () => void = () => undefined;
    app = createTestAppData({
      routes: {
        ...signedInRoutes,
        "POST /auth/refresh": () =>
          new Promise((resolve) => {
            answer = () => resolve(signedInRoutes["POST /auth/refresh"]);
          }),
      },
      refreshToken: "refresh-1",
      snapshot: snapshotJson,
    });
    const restoring = controllerFor(app).restore();
    await jest.advanceTimersByTimeAsync(RESTORE_SPLASH_LIMIT_MS);

    expect(sessionStore.getState()).toMatchObject({
      status: "signedIn",
      ready: true,
      user: { id: testUser.id },
    });
    expect(sessionStore.getState().user?.email).toBeUndefined();

    answer();
    jest.useRealTimers();
    await restoring;
    expect(sessionStore.getState().user?.email).toBe(testUser.email);
  });

  it("clears keychain leftovers on the first launch after install", async () => {
    app = createTestAppData({
      routes: signedInRoutes,
      refreshToken: "refresh-1",
      snapshot: snapshotJson,
      storage: {},
    });
    await controllerFor(app).restore();

    expect(sessionStore.getState().status).toBe("signedOut");
    expect(app.tokens.value).toBeNull();
    expect(app.storage.values.get(INSTALL_MARKER_KEY)).toBe("1");
  });
});

describe("session actions", () => {
  it("signOut logs out and clears tokens, snapshot and both caches", async () => {
    app = createTestAppData({
      routes: signedInRoutes,
      refreshToken: "refresh-1",
    });
    const controller = controllerFor(app);
    await controller.restore();
    app.data.queryClient.setQueryData(queryKeys.categories(), [{ id: 1 }]);
    app.storage.values.set(PERSIST_STORAGE_KEY, "{}");

    await controller.signOut();

    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      user: null,
    });
    expect(app.fetch.calls).toContain("POST /auth/logout");
    expect(app.tokens.value).toBeNull();
    expect(app.snapshot.value).toBeNull();
    expect(app.data.queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(app.storage.values.has(PERSIST_STORAGE_KEY)).toBe(false);
  });

  it("signIn clears the caches when another user was signed in", async () => {
    app = createTestAppData({ routes: signedInRoutes, snapshot: snapshotJson });
    const controller = controllerFor(app);
    app.data.queryClient.setQueryData(queryKeys.favorites.ids(), ["a"]);
    const other = {
      ...testUser,
      id: "22222222-2222-4222-8222-222222222222",
      role: "admin" as const,
    };

    await controller.signIn(null, other);

    expect(sessionStore.getState()).toMatchObject({
      status: "signedIn",
      user: { id: other.id, role: "admin" },
    });
    expect(
      app.data.queryClient.getQueryData(queryKeys.favorites.ids()),
    ).toBeUndefined();
  });

  it("signIn stores an external token pair without a refresh round trip", async () => {
    app = createTestAppData({ routes: signedInRoutes });
    const controller = controllerFor(app);

    await controller.signIn(
      { accessToken: "apple-access", refreshToken: "apple-refresh" },
      testUser,
    );

    expect(app.tokens.value).toBe("apple-refresh");
    expect(app.data.api.getAccessToken()).toBe("apple-access");
    expect(app.fetch.calls).not.toContain("POST /auth/refresh");
    expect(sessionStore.getState().status).toBe("signedIn");
  });

  it("a banned user lands on the banned status", async () => {
    app = createTestAppData({ routes: signedInRoutes });
    const controller = controllerFor(app);
    await controller.signIn(null, { ...testUser, role: "banned" });

    expect(sessionStore.getState().status).toBe("banned");
  });

  it("markBanned and session expiry update the status", async () => {
    app = createTestAppData({
      routes: signedInRoutes,
      refreshToken: "refresh-1",
    });
    const controller = controllerFor(app);
    await controller.restore();

    controller.markBanned();
    expect(sessionStore.getState().status).toBe("banned");

    await controller.handleSessionExpired();
    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      notice: "expired",
    });
    expect(app.tokens.value).toBeNull();
  });

  it("ignores session expiry while restoring", async () => {
    app = createTestAppData({ routes: signedInRoutes });
    await controllerFor(app).handleSessionExpired();

    expect(sessionStore.getState().status).toBe("restoring");
  });

  it("updateUser merges the patch into the user, the snapshot and auth.me", async () => {
    app = createTestAppData({
      routes: signedInRoutes,
      refreshToken: "refresh-1",
    });
    const controller = controllerFor(app);
    await controller.restore();

    await controller.updateUser({ name: "Ana B." });

    expect(sessionStore.getState().user?.name).toBe("Ana B.");
    expect(JSON.parse(app.snapshot.value ?? "{}").name).toBe("Ana B.");
    expect(
      app.data.queryClient.getQueryData<{ name: string }>(queryKeys.auth.me())
        ?.name,
    ).toBe("Ana B.");
  });
});
