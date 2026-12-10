import type { TokenPair } from "@marketplace/shared";
import { isApiError } from "./errors.ts";
import { accessTokenExpiresAt, readAccessTokenClaims } from "./jwt.ts";
import type { Log } from "./logger.ts";

export interface TokenStore {
  getRefreshToken(): Promise<string | null>;
  setRefreshToken(token: string | null): Promise<void>;
}

export interface FreshTokenOptions {
  minValiditySec?: number;
}

export const HTTP_MIN_TOKEN_VALIDITY_SEC = 60;
export const WS_MIN_TOKEN_VALIDITY_SEC = 120;

export interface Session {
  getAccessToken(): string | null;
  getAccessTokenExpiresAt(): number | null;
  getFreshAccessToken(options?: FreshTokenOptions): Promise<string | null>;
  refresh(): Promise<string | null>;
  settle(): Promise<void>;
  setTokens(pair: TokenPair): Promise<void>;
  clear(): Promise<void>;
  expire(): Promise<void>;
  notifyBanned(): void;
}

export interface SessionDeps {
  tokenStore: TokenStore;
  requestRefresh(refreshToken: string): Promise<TokenPair>;
  onSessionExpired?: () => void;
  onBanned?: () => void;
  log: Log;
}

interface AccessState {
  token: string;
  expiresAt: number | null;
}

const SESSION_ENDING_STATUSES: ReadonlySet<number> = new Set([400, 401]);

export function createSession(deps: SessionDeps): Session {
  let access: AccessState | null = null;
  let epoch = 0;
  let inflight: Promise<string | null> | null = null;
  let bannedNotified = false;
  let expiredEpoch = -1;

  function notifyBanned(): void {
    if (bannedNotified) return;
    bannedNotified = true;
    deps.log("info", "auth.banned");
    deps.onBanned?.();
  }

  function applyAccessToken(token: string): void {
    const claims = readAccessTokenClaims(token);
    access = { token, expiresAt: accessTokenExpiresAt(claims, Date.now()) };
    if (claims?.role === "banned") notifyBanned();
    else bannedNotified = false;
  }

  async function expire(): Promise<void> {
    if (expiredEpoch === epoch) return;
    epoch += 1;
    expiredEpoch = epoch;
    access = null;
    bannedNotified = false;
    await deps.tokenStore.setRefreshToken(null);
    deps.log("info", "auth.session_expired");
    deps.onSessionExpired?.();
  }

  async function runRefresh(): Promise<string | null> {
    const startEpoch = epoch;
    const refreshToken = await deps.tokenStore.getRefreshToken();
    if (refreshToken === null) {
      if (epoch === startEpoch) access = null;
      return null;
    }
    let pair: TokenPair;
    try {
      pair = await deps.requestRefresh(refreshToken);
    } catch (error) {
      if (epoch !== startEpoch) return access?.token ?? null;
      if (
        isApiError(error) &&
        error.kind === "http" &&
        error.status !== null &&
        SESSION_ENDING_STATUSES.has(error.status)
      ) {
        deps.log("info", "auth.refresh", { outcome: "rejected" });
        await expire();
        return null;
      }
      deps.log("warn", "auth.refresh", { outcome: "failed" });
      throw error;
    }
    if (epoch !== startEpoch) return access?.token ?? null;
    epoch += 1;
    const storeEpoch = epoch;
    await deps.tokenStore.setRefreshToken(pair.refreshToken);
    if (epoch !== storeEpoch) return access?.token ?? null;
    applyAccessToken(pair.accessToken);
    deps.log("debug", "auth.refresh", { outcome: "ok" });
    return pair.accessToken;
  }

  function refresh(): Promise<string | null> {
    if (inflight) return inflight;
    const promise = runRefresh().finally(() => {
      if (inflight === promise) inflight = null;
    });
    inflight = promise;
    return promise;
  }

  return {
    getAccessToken: () => access?.token ?? null,
    getAccessTokenExpiresAt: () => access?.expiresAt ?? null,
    async getFreshAccessToken({
      minValiditySec = HTTP_MIN_TOKEN_VALIDITY_SEC,
    }: FreshTokenOptions = {}) {
      const current = access;
      const now = Date.now();
      if (
        !inflight &&
        current &&
        (current.expiresAt === null ||
          current.expiresAt - now > minValiditySec * 1000)
      ) {
        return current.token;
      }
      try {
        return await refresh();
      } catch (error) {
        const still = access;
        if (still?.expiresAt != null && still.expiresAt > Date.now()) {
          return still.token;
        }
        throw error;
      }
    },
    refresh,
    async settle() {
      if (!inflight) return;
      try {
        await inflight;
      } catch {
        return;
      }
    },
    async setTokens(pair) {
      epoch += 1;
      const myEpoch = epoch;
      await deps.tokenStore.setRefreshToken(pair.refreshToken);
      if (epoch !== myEpoch) return;
      applyAccessToken(pair.accessToken);
    },
    async clear() {
      epoch += 1;
      access = null;
      bannedNotified = false;
      await deps.tokenStore.setRefreshToken(null);
    },
    expire,
    notifyBanned,
  };
}
