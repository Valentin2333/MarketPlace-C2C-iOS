export type ApiErrorKind = "network" | "timeout" | "http" | "contract";

export type ApiErrorCategory =
  | "network"
  | "timeout"
  | "validation"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "payload_too_large"
  | "rate_limited"
  | "server"
  | "storage_full"
  | "contract"
  | "unknown";

export interface ApiErrorInit {
  kind: ApiErrorKind;
  route: string;
  message?: string;
  status?: number | null;
  code?: string | null;
  field?: string | null;
  retryAfter?: number | null;
  raw?: unknown;
  issues?: readonly string[];
}

export class ApiError extends Error {
  override readonly name = "ApiError";
  readonly kind: ApiErrorKind;
  readonly route: string;
  readonly status: number | null;
  readonly code: string | null;
  readonly field: string | null;
  readonly retryAfter: number | null;
  readonly raw: unknown;
  readonly issues: readonly string[];

  constructor(init: ApiErrorInit, options?: { cause?: unknown }) {
    super(init.message ?? "", options);
    this.kind = init.kind;
    this.route = init.route;
    this.status = init.status ?? null;
    this.code = init.code ?? null;
    this.field = init.field ?? null;
    this.retryAfter = init.retryAfter ?? null;
    this.raw = init.raw;
    this.issues = init.issues ?? [];
  }

  get retryAfterMs(): number | null {
    return this.retryAfter === null ? null : this.retryAfter * 1000;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function errorCategory(error: unknown): ApiErrorCategory {
  if (!isApiError(error)) return "unknown";
  if (error.kind !== "http") return error.kind;
  const status = error.status ?? 0;
  switch (status) {
    case 400:
      return "validation";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 413:
      return "payload_too_large";
    case 429:
      return "rate_limited";
    case 507:
      return "storage_full";
    default:
      return status >= 500 ? "server" : "unknown";
  }
}

export function hasErrorCode(error: unknown, code: string): boolean {
  return isApiError(error) && error.code === code;
}

export function isHttpStatus(error: unknown, status: number): boolean {
  return isApiError(error) && error.kind === "http" && error.status === status;
}

const MAX_DISPLAY_MESSAGE_LENGTH = 200;

export function displayableServerMessage(value: unknown): string {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (text.length === 0 || text.length > MAX_DISPLAY_MESSAGE_LENGTH) return "";
  if (text.includes("<")) return "";
  if (text === "Internal server error") return "";
  if (text.startsWith("Cannot ")) return "";
  return text;
}

export function parseRetryAfter(
  headers: { get(name: string): string | null },
  now: number = Date.now(),
): number | null {
  const retryAfter = headers.get("retry-after");
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
    const date = Date.parse(trimmed);
    if (!Number.isNaN(date)) return Math.max(0, Math.ceil((date - now) / 1000));
  }
  const reset = headers.get("ratelimit-reset");
  if (reset !== null && /^\d+$/.test(reset.trim())) return Number(reset.trim());
  return null;
}
