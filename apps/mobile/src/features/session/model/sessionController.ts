import { applySignedInUser, queryKeys } from "@marketplace/api-client/query";
import type { AuthUser, TokenPair } from "@marketplace/shared";
import { type AppData, snapshotOf } from "@/data";
import type { SessionStore, SessionUser } from "./sessionStore";

export const RESTORE_SPLASH_LIMIT_MS = 3_000;
export const FOREGROUND_RECHECK_MS = 60_000;
export const INSTALL_MARKER_KEY = "marketplace.installed";

export type SessionControllerData = Pick<
  AppData,
  | "api"
  | "queryClient"
  | "clearCaches"
  | "sessionSnapshot"
  | "tokenStore"
  | "storage"
>;

export interface SessionControllerDeps {
  data: SessionControllerData;
  store: SessionStore;
  restoreLimitMs?: number;
  now?: () => number;
}

export interface SessionController {
  restore(): Promise<void>;
  signIn(tokens: TokenPair | null, user: AuthUser): Promise<void>;
  signOut(): Promise<void>;
  markBanned(): void;
  updateUser(patch: Partial<SessionUser>): Promise<void>;
  handleSessionExpired(): Promise<void>;
  onForeground(): Promise<void>;
}

export function createSessionController(
  deps: SessionControllerDeps,
): SessionController {
  const { data, store } = deps;
  const now = deps.now ?? Date.now;
  const restoreLimitMs = deps.restoreLimitMs ?? RESTORE_SPLASH_LIMIT_MS;
  let lastCheckAt = 0;
  let retryPending = false;
  let revalidating: Promise<void> | null = null;

  function showUser(user: SessionUser): void {
    store.setState({
      status: user.role === "banned" ? "banned" : "signedIn",
      user,
    });
  }

  async function clearLocalSession(): Promise<void> {
    await Promise.allSettled([
      data.clearCaches(),
      data.sessionSnapshot.clear(),
      data.tokenStore.setRefreshToken(null),
    ]);
  }

  async function applyServerUser(user: AuthUser): Promise<void> {
    const known = store.getState().user ?? (await data.sessionSnapshot.read());
    if (known && known.id !== user.id) await data.clearCaches();
    await applySignedInUser(data.queryClient, user);
    await data.sessionSnapshot.write(snapshotOf(user));
    lastCheckAt = now();
    retryPending = false;
    showUser(user);
  }

  async function endSession(expired: boolean): Promise<void> {
    retryPending = false;
    await clearLocalSession();
    store.setState({
      status: "signedOut",
      user: null,
      notice: expired ? "expired" : null,
    });
  }

  async function runRevalidate(): Promise<void> {
    const wasRestoring = store.getState().status === "restoring";
    try {
      const user = await data.api.restoreSession();
      if (user) await applyServerUser(user);
      else await endSession(!wasRestoring && store.getState().user !== null);
    } catch {
      retryPending = true;
      if (store.getState().status !== "restoring") return;
      const cached = await data.sessionSnapshot.read();
      if (cached) showUser(cached);
      else store.setState({ status: "signedOut", user: null });
    }
  }

  function revalidate(): Promise<void> {
    if (revalidating) return revalidating;
    const promise = runRevalidate().finally(() => {
      if (revalidating === promise) revalidating = null;
    });
    revalidating = promise;
    return promise;
  }

  async function firstLaunchCleanup(): Promise<void> {
    try {
      if ((await data.storage.getItem(INSTALL_MARKER_KEY)) !== null) return;
      await data.tokenStore.setRefreshToken(null);
      await data.sessionSnapshot.clear();
      await data.storage.setItem(INSTALL_MARKER_KEY, "1");
    } catch {
      return;
    }
  }

  let restoring: Promise<void> | null = null;

  async function runRestore(): Promise<void> {
    await firstLaunchCleanup();
    const [cached, refreshToken] = await Promise.all([
      data.sessionSnapshot.read(),
      data.tokenStore.getRefreshToken().catch(() => null),
    ]);
    if (refreshToken === null) {
      if (cached) await data.sessionSnapshot.clear();
      store.setState({ status: "signedOut", user: null, ready: true });
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      if (cached && store.getState().status === "restoring") {
        showUser(cached);
      }
      store.setState({ ready: true });
    }, restoreLimitMs);
    try {
      await revalidate();
    } finally {
      settled = true;
      clearTimeout(timer);
      store.setState({ ready: true });
    }
  }

  return {
    restore() {
      restoring ??= runRestore();
      return restoring;
    },

    async signIn(tokens, user) {
      if (tokens && data.api.getAccessToken() !== tokens.accessToken) {
        await data.tokenStore.setRefreshToken(tokens.refreshToken);
        await data.api.refreshAccessToken();
      }
      await applyServerUser(user);
    },

    async signOut() {
      retryPending = false;
      store.setState({ status: "signedOut", user: null, notice: null });
      try {
        await data.api.auth.logout();
      } finally {
        await clearLocalSession();
      }
    },

    markBanned() {
      const { status, user } = store.getState();
      if (status === "signedOut" || status === "banned") return;
      if (!user) return;
      const banned = { ...user, role: "banned" as const };
      store.setState({ status: "banned", user: banned });
      void data.sessionSnapshot.write(snapshotOf(banned));
    },

    async updateUser(patch) {
      const current = store.getState().user;
      if (!current) return;
      const next: SessionUser = { ...current, ...patch, id: current.id };
      showUser(next);
      data.queryClient.setQueryData<AuthUser>(queryKeys.auth.me(), (me) =>
        me ? { ...me, ...patch, id: me.id } : me,
      );
      await data.sessionSnapshot.write(snapshotOf(next));
    },

    async handleSessionExpired() {
      const { status } = store.getState();
      if (status !== "signedIn" && status !== "banned") return;
      await endSession(true);
    },

    async onForeground() {
      const { status } = store.getState();
      const signedIn = status === "signedIn" || status === "banned";
      const due = now() - lastCheckAt > FOREGROUND_RECHECK_MS;
      if ((signedIn && due) || (status === "signedOut" && retryPending)) {
        await revalidate();
      }
    },
  };
}
