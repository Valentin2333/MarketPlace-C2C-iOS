import {
  parseWsMessage,
  WS_CLOSE_CODES,
  type WsEvent,
} from "@marketplace/shared";
import { type ApiLogger, createLog } from "./logger.ts";
import {
  BASE_RETRY_DELAY_MS,
  fullJitterDelay,
  MAX_RETRY_DELAY_MS,
} from "./retry.ts";
import { WS_MIN_TOKEN_VALIDITY_SEC } from "./session.ts";

type Handler<E> = { bivarianceHack(event: E): void }["bivarianceHack"];

export interface WebSocketCloseEventLike {
  code: number;
}

export interface WebSocketMessageEventLike {
  data: unknown;
}

export interface WebSocketLike {
  onopen: Handler<unknown> | null;
  onmessage: Handler<WebSocketMessageEventLike> | null;
  onerror: Handler<unknown> | null;
  onclose: Handler<WebSocketCloseEventLike> | null;
  close(code?: number, reason?: string): void;
}

export type WebSocketConstructorLike = new (
  url: string,
  protocols?: string | string[],
) => WebSocketLike;

export type RealtimeStatus = "connecting" | "open" | "closed" | "backoff";

export type RealtimeStopReason =
  | "disconnected"
  | "session_expired"
  | "forbidden";

export interface RealtimeSnapshot {
  readonly status: RealtimeStatus;
  readonly failures: number;
  readonly stopReason: RealtimeStopReason | null;
}

export interface RealtimeClientOptions {
  url: string;
  getAccessToken: () => Promise<string | null> | string | null;
  refreshAccessToken: () => Promise<string | null>;
  onEvent: (event: WsEvent) => void;
  WebSocketImpl?: WebSocketConstructorLike;
  strictAuth?: boolean | (() => boolean);
  onOpen?: () => void;
  onSessionExpired?: () => void;
  onForbidden?: () => void;
  logger?: ApiLogger;
  random?: () => number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  stableResetMs?: number;
}

export interface RealtimeClient {
  connect(): void;
  disconnect(): void;
  getSnapshot(): RealtimeSnapshot;
  subscribe(listener: (snapshot: RealtimeSnapshot) => void): () => void;
}

export const STABLE_CONNECTION_RESET_MS = 30_000;
export const DEGRADED_AFTER_FAILURES = 3;
export const BEARER_SUBPROTOCOL = "bearer";

export function buildRealtimeUrl(
  url: string,
  token: string,
  strictAuth: boolean,
): string {
  const separator = url.includes("?") ? "&" : "?";
  const base = `${url}${separator}strict=1`;
  return strictAuth ? base : `${base}&token=${encodeURIComponent(token)}`;
}

export function isRealtimeDegraded(snapshot: RealtimeSnapshot): boolean {
  return snapshot.failures >= DEGRADED_AFTER_FAILURES;
}

export function realtimeAuthFrom(api: {
  getFreshAccessToken(options?: {
    minValiditySec?: number;
  }): Promise<string | null>;
  refreshAccessToken(): Promise<string | null>;
}): Pick<RealtimeClientOptions, "getAccessToken" | "refreshAccessToken"> {
  return {
    getAccessToken: () =>
      api.getFreshAccessToken({ minValiditySec: WS_MIN_TOKEN_VALIDITY_SEC }),
    refreshAccessToken: () => api.refreshAccessToken(),
  };
}

export function createRealtimeClient(
  options: RealtimeClientOptions,
): RealtimeClient {
  const log = createLog(options.logger);
  const baseMs = options.baseDelayMs ?? BASE_RETRY_DELAY_MS;
  const maxMs = options.maxDelayMs ?? MAX_RETRY_DELAY_MS;
  const stableResetMs = options.stableResetMs ?? STABLE_CONNECTION_RESET_MS;
  const random = options.random ?? Math.random;
  const listeners = new Set<(snapshot: RealtimeSnapshot) => void>();
  const warnedEvents = new Set<string>();

  let wanted = false;
  let generation = 0;
  let socket: WebSocketLike | null = null;
  let backoffTimer: ReturnType<typeof setTimeout> | null = null;
  let stableTimer: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;
  let authRetried = false;
  let snapshot: RealtimeSnapshot = {
    status: "closed",
    failures: 0,
    stopReason: null,
  };

  function publish(
    status: RealtimeStatus,
    stopReason: RealtimeStopReason | null = null,
  ): void {
    if (
      snapshot.status === status &&
      snapshot.failures === failures &&
      snapshot.stopReason === stopReason
    ) {
      return;
    }
    snapshot = { status, failures, stopReason };
    for (const listener of [...listeners]) {
      try {
        listener(snapshot);
      } catch {
        log("error", "realtime.listener_failed");
      }
    }
  }

  function clearTimers(): void {
    if (backoffTimer !== null) clearTimeout(backoffTimer);
    if (stableTimer !== null) clearTimeout(stableTimer);
    backoffTimer = null;
    stableTimer = null;
  }

  function closeSocket(): void {
    const current = socket;
    socket = null;
    if (!current) return;
    current.onopen = null;
    current.onmessage = null;
    current.onerror = null;
    current.onclose = null;
    try {
      current.close(WS_CLOSE_CODES.NORMAL);
    } catch {
      log("debug", "realtime.close_failed");
    }
  }

  function stop(reason: RealtimeStopReason): void {
    wanted = false;
    generation += 1;
    clearTimers();
    closeSocket();
    publish("closed", reason);
  }

  function scheduleReconnect(): void {
    if (!wanted) return;
    const delay = fullJitterDelay(failures, { baseMs, maxMs, random });
    failures += 1;
    publish("backoff");
    log("debug", "realtime.backoff", { delayMs: delay, failures });
    backoffTimer = setTimeout(() => {
      backoffTimer = null;
      void open(false);
    }, delay);
  }

  function handleMessage(data: unknown): void {
    const result = parseWsMessage(data);
    if (result.ok) {
      try {
        options.onEvent(result.event);
      } catch {
        log("error", "realtime.handler_failed", { event: result.event.event });
      }
      return;
    }
    if (result.reason === "invalid_payload") {
      if (warnedEvents.has(result.eventName)) return;
      warnedEvents.add(result.eventName);
      log("warn", "realtime.invalid_payload", {
        event: result.eventName,
        issues: result.issuePaths,
      });
      return;
    }
    log("debug", "realtime.dropped", { reason: result.reason });
  }

  function handleClose(code: number): void {
    if (!wanted) return;
    log("debug", "realtime.closed", { code });
    if (code === WS_CLOSE_CODES.FORBIDDEN) {
      stop("forbidden");
      options.onForbidden?.();
      return;
    }
    if (code === WS_CLOSE_CODES.TOKEN_INVALID) {
      if (!authRetried) {
        authRetried = true;
        void open(true);
        return;
      }
      stop("session_expired");
      options.onSessionExpired?.();
      return;
    }
    scheduleReconnect();
  }

  async function resolveToken(forceRefresh: boolean): Promise<string | null> {
    if (forceRefresh) return options.refreshAccessToken();
    const token = await options.getAccessToken();
    return token ?? options.refreshAccessToken();
  }

  async function open(forceRefresh: boolean): Promise<void> {
    generation += 1;
    const myGeneration = generation;
    closeSocket();
    publish("connecting");
    let token: string | null;
    try {
      token = await resolveToken(forceRefresh);
    } catch {
      if (myGeneration !== generation) return;
      log("warn", "realtime.token", { outcome: "failed" });
      scheduleReconnect();
      return;
    }
    if (myGeneration !== generation) return;
    if (token === null) {
      stop("session_expired");
      options.onSessionExpired?.();
      return;
    }
    const strictAuth =
      typeof options.strictAuth === "function"
        ? options.strictAuth()
        : (options.strictAuth ?? false);
    const url = buildRealtimeUrl(options.url, token, strictAuth);
    const Impl =
      options.WebSocketImpl ??
      (globalThis.WebSocket as unknown as WebSocketConstructorLike);
    let ws: WebSocketLike;
    try {
      ws = strictAuth
        ? new Impl(url, [BEARER_SUBPROTOCOL, token])
        : new Impl(url);
    } catch {
      log("warn", "realtime.construct_failed");
      scheduleReconnect();
      return;
    }
    socket = ws;
    ws.onopen = () => {
      if (myGeneration !== generation) return;
      publish("open");
      stableTimer = setTimeout(() => {
        stableTimer = null;
        failures = 0;
        authRetried = false;
        publish("open");
      }, stableResetMs);
      try {
        options.onOpen?.();
      } catch {
        log("error", "realtime.on_open_failed");
      }
    };
    ws.onmessage = (event) => {
      if (myGeneration !== generation) return;
      handleMessage(event.data);
    };
    ws.onerror = () => {
      if (myGeneration !== generation) return;
      log("debug", "realtime.socket_error");
    };
    ws.onclose = (event) => {
      if (myGeneration !== generation) return;
      socket = null;
      if (stableTimer !== null) clearTimeout(stableTimer);
      stableTimer = null;
      handleClose(event.code);
    };
  }

  return {
    connect() {
      if (
        wanted &&
        (snapshot.status === "open" || snapshot.status === "connecting")
      ) {
        return;
      }
      wanted = true;
      failures = 0;
      authRetried = false;
      clearTimers();
      void open(false);
    },
    disconnect() {
      wanted = false;
      failures = 0;
      generation += 1;
      clearTimers();
      closeSocket();
      publish("closed", "disconnected");
    },
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
