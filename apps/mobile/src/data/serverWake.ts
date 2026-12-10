import { DEFAULT_TIMEOUT_MS, type FetchLike } from "@marketplace/api-client";

export const WAKE_BANNER_DELAY_MS = 3_000;
export const WAKING_TIMEOUT_MS = 60_000;
export const SERVER_IDLE_SLEEP_MS = 10 * 60_000;

export interface ServerWakeTracker {
  wrapFetch(fetch: FetchLike): FetchLike;
  timeoutMs(): number;
  isWaking(): boolean;
  subscribe(listener: () => void): () => void;
}

export interface ServerWakeOptions {
  now?: () => number;
  bannerDelayMs?: number;
}

export function createServerWakeTracker(
  options: ServerWakeOptions = {},
): ServerWakeTracker {
  const now = options.now ?? Date.now;
  const bannerDelayMs = options.bannerDelayMs ?? WAKE_BANNER_DELAY_MS;
  const listeners = new Set<() => void>();
  let lastResponseAt: number | null = null;
  let pending = 0;
  let waking = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function mayBeAsleep(): boolean {
    return (
      lastResponseAt === null || now() - lastResponseAt > SERVER_IDLE_SLEEP_MS
    );
  }

  function setWaking(next: boolean): void {
    if (waking === next) return;
    waking = next;
    for (const listener of [...listeners]) listener();
  }

  function clearTimer(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  return {
    wrapFetch: (fetch) => async (input, init) => {
      pending += 1;
      if (mayBeAsleep() && timer === null && !waking) {
        timer = setTimeout(() => {
          timer = null;
          if (pending > 0 && mayBeAsleep()) setWaking(true);
        }, bannerDelayMs);
      }
      try {
        const response = await fetch(input, init);
        lastResponseAt = now();
        clearTimer();
        setWaking(false);
        return response;
      } finally {
        pending -= 1;
        if (pending === 0) {
          clearTimer();
          setWaking(false);
        }
      }
    },
    timeoutMs: () => (mayBeAsleep() ? WAKING_TIMEOUT_MS : DEFAULT_TIMEOUT_MS),
    isWaking: () => waking,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
