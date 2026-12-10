import { applySignedInUser, queryKeys } from "@marketplace/api-client/query";
import {
  type AuthUser,
  ERROR_CODES,
  type TokenPair,
} from "@marketplace/shared";
import { type AppData, type SessionSnapshot, snapshotOf } from "@/data";
import type { SessionStatus, SessionStore, SessionUser } from "./sessionStore";
import { withTimeout } from "./timeout";

export const RESTORE_SPLASH_LIMIT_MS = 3_000;
export const RESTORE_STEP_LIMIT_MS = 2_000;
export const LOGOUT_WAIT_MS = 6_000;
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
  | "realtime"
>;

export interface SessionControllerDeps {
  data: SessionControllerData;
  store: SessionStore;
  restoreLimitMs?: number;
  stepLimitMs?: number;
  logoutWaitMs?: number;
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

const TIMED_OUT = Symbol("timed-out");

function isActive(status: SessionStatus): boolean {
  return status === "signedIn" || status === "banned";
}

function isBanError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === ERROR_CODES.ACCOUNT_BANNED
  );
}

export function createSessionController(
  deps: SessionControllerDeps,
): SessionController {
  const { data, store } = deps;
  const now = deps.now ?? Date.now;
  const restoreLimitMs = deps.restoreLimitMs ?? RESTORE_SPLASH_LIMIT_MS;
  const stepLimitMs = deps.stepLimitMs ?? RESTORE_STEP_LIMIT_MS;
  const logoutWaitMs = deps.logoutWaitMs ?? LOGOUT_WAIT_MS;
  let lastCheckAt = 0;
  let retryPending = false;
  let pendingBan = false;
  let epoch = 0;
  let endedEpoch = -1;
  let endedExpired = false;
  let revalidating: Promise<void> | null = null;
  let restoring: Promise<void> | null = null;

  function showUser(user: SessionUser): void {
    if (!isActive(store.getState().status)) epoch += 1;
    const banned = user.role === "banned" || pendingBan;
    pendingBan = false;
    const shown: SessionUser =
      banned && user.role !== "banned" ? { ...user, role: "banned" } : user;
    store.setState({ status: banned ? "banned" : "signedIn", user: shown });
    if (shown !== user) void data.sessionSnapshot.write(snapshotOf(shown));
  }

  function showBannedWithoutUser(): void {
    if (!isActive(store.getState().status)) epoch += 1;
    pendingBan = false;
    store.setState({ status: "banned", user: null });
  }

  async function clearLocalSession(): Promise<void> {
    await data.api.clearSession().catch(() => undefined);
    await Promise.allSettled([
      data.clearCaches(),
      data.sessionSnapshot.clear(),
      data.tokenStore.setRefreshToken(null),
    ]);
  }

  function removeUserScopedQueries(): void {
    data.queryClient.removeQueries({ queryKey: queryKeys.favorites.all() });
    data.queryClient.removeQueries({ queryKey: queryKeys.auth.all() });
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
    const sessionEpoch = epoch;
    if (endedEpoch === sessionEpoch) {
      if (expired && !endedExpired) {
        endedExpired = true;
        store.setState({ notice: "expired" });
      }
      return;
    }
    endedEpoch = sessionEpoch;
    endedExpired = expired;
    retryPending = false;
    pendingBan = false;
    data.realtime.client.disconnect();
    store.setState({
      status: "signedOut",
      user: null,
      ...(expired ? { notice: "expired" as const } : {}),
    });
    await clearLocalSession();
  }

  async function applyServerBan(): Promise<void> {
    lastCheckAt = now();
    retryPending = false;
    const user = store.getState().user ?? (await data.sessionSnapshot.read());
    if (user) {
      pendingBan = true;
      showUser(user);
    } else {
      showBannedWithoutUser();
    }
  }

  async function runRevalidate(): Promise<void> {
    const wasRestoring = store.getState().status === "restoring";
    try {
      const user = await data.api.restoreSession();
      if (user) await applyServerUser(user);
      else await endSession(!wasRestoring && store.getState().user !== null);
    } catch (error) {
      if (isBanError(error)) {
        await applyServerBan();
        return;
      }
      retryPending = true;
      if (store.getState().status !== "restoring") return;
      const cached = await data.sessionSnapshot.read();
      if (cached) showUser(cached);
      else {
        pendingBan = false;
        store.setState({ status: "signedOut", user: null });
      }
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

  function settleSignedOut(): void {
    pendingBan = false;
    if (store.getState().status === "restoring") {
      store.setState({ status: "signedOut", user: null });
    }
  }

  async function runRestore(): Promise<void> {
    let cached: SessionSnapshot | null = null;
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      if (cached && store.getState().status === "restoring") showUser(cached);
      store.setState({ ready: true });
    }, restoreLimitMs);
    try {
      await withTimeout(firstLaunchCleanup(), stepLimitMs, undefined);
      const [snapshot, refreshToken] = await Promise.all([
        withTimeout(data.sessionSnapshot.read(), stepLimitMs, null),
        withTimeout(
          data.tokenStore.getRefreshToken().catch(() => null),
          stepLimitMs,
          TIMED_OUT,
        ),
      ]);
      cached = snapshot;
      if (refreshToken === TIMED_OUT) {
        retryPending = true;
        settleSignedOut();
        return;
      }
      if (refreshToken === null) {
        removeUserScopedQueries();
        if (cached) await data.sessionSnapshot.clear();
        settleSignedOut();
        return;
      }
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
      data.realtime.client.disconnect();
      await data.queryClient.cancelQueries();
      endedEpoch = epoch;
      endedExpired = false;
      retryPending = false;
      pendingBan = false;
      store.setState({ status: "signedOut", user: null, notice: null });
      await withTimeout(
        data.api.auth.logout().catch(() => undefined),
        logoutWaitMs,
        undefined,
      );
      await clearLocalSession();
    },

    markBanned() {
      const { status, user } = store.getState();
      if (status === "restoring") {
        pendingBan = true;
        return;
      }
      if (status !== "signedIn" || !user) return;
      pendingBan = true;
      showUser(user);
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
      if (!isActive(store.getState().status)) return;
      await endSession(true);
    },

    async onForeground() {
      const { status } = store.getState();
      const due = now() - lastCheckAt > FOREGROUND_RECHECK_MS;
      if (
        (isActive(status) && due) ||
        (status === "signedOut" && retryPending)
      ) {
        await revalidate();
      }
    },
  };
}
