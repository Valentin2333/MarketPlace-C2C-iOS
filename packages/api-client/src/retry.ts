import { isApiError } from "./errors.ts";

export const BASE_RETRY_DELAY_MS = 1000;
export const MAX_RETRY_DELAY_MS = 30_000;
export const MAX_QUERY_RETRIES = 3;
export const MAX_RATE_LIMIT_RETRY_MS = 30_000;

const TRANSIENT_STATUSES: ReadonlySet<number> = new Set([500, 502, 503, 504]);

export interface JitterOptions {
  baseMs?: number;
  maxMs?: number;
  random?: () => number;
}

export function fullJitterDelay(
  attempt: number,
  {
    baseMs = BASE_RETRY_DELAY_MS,
    maxMs = MAX_RETRY_DELAY_MS,
    random = Math.random,
  }: JitterOptions = {},
): number {
  const ceiling = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt));
  return Math.floor(random() * ceiling);
}

export function isTransientError(error: unknown): boolean {
  if (!isApiError(error)) return false;
  if (error.kind === "network" || error.kind === "timeout") return true;
  return (
    error.kind === "http" &&
    error.status !== null &&
    TRANSIENT_STATUSES.has(error.status)
  );
}

export function queryRetry(failureCount: number, error: unknown): boolean {
  if (!isApiError(error)) return false;
  if (error.kind === "http" && error.status === 429) {
    const wait = error.retryAfterMs;
    return failureCount < 1 && wait !== null && wait <= MAX_RATE_LIMIT_RETRY_MS;
  }
  return failureCount < MAX_QUERY_RETRIES && isTransientError(error);
}

export function queryRetryDelay(failureCount: number, error: unknown): number {
  const jitter = fullJitterDelay(failureCount);
  const retryAfterMs = isApiError(error) ? error.retryAfterMs : null;
  return retryAfterMs === null ? jitter : Math.max(retryAfterMs, jitter);
}

export function retryOnceOnTimeout(
  failureCount: number,
  error: unknown,
): boolean {
  return failureCount < 1 && isApiError(error) && error.kind === "timeout";
}
