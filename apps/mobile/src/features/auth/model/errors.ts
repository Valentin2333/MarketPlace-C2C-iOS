import { describeApiError } from "@/data";
import { authCopy } from "./copy";

export type AuthErrorView = {
  kind: string;
  code: string | null;
  status: number | null;
  message: string;
  retryAfterMs: number | null;
};

function field<T>(error: unknown, key: string, guard: (v: unknown) => v is T) {
  if (typeof error !== "object" || error === null) return null;
  const value = (error as Record<string, unknown>)[key];
  return guard(value) ? value : null;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export function errorCode(error: unknown): string | null {
  return field(error, "code", isString);
}

export function errorStatus(error: unknown): number | null {
  return field(error, "status", isNumber);
}

export function authErrorView(error: unknown): AuthErrorView {
  const description = describeApiError(error);
  const code = errorCode(error);
  const status = errorStatus(error);
  const retryAfterMs = field(error, "retryAfterMs", isNumber);
  let message = description.serverMessage ?? authCopy.genericError;
  if (description.kind === "timeout") {
    message = "The server is taking too long to respond. Please try again.";
  }
  if (description.kind === "network") message = authCopy.offlineFull;
  return { kind: description.kind, code, status, message, retryAfterMs };
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export const TURNSTILE_MISSING = "Please complete the human verification.";
export const TURNSTILE_REJECTED =
  "Human verification failed. Please try again.";

export function isTurnstileError(view: AuthErrorView): boolean {
  if (view.status === 502) return true;
  return (
    view.status === 400 &&
    (view.message === TURNSTILE_MISSING || view.message === TURNSTILE_REJECTED)
  );
}

export function turnstileMessage(view: AuthErrorView): string {
  if (view.status === 502) return authCopy.turnstileUnreachable;
  if (view.message === TURNSTILE_MISSING) return authCopy.turnstileWait;
  return authCopy.turnstileFailed;
}
