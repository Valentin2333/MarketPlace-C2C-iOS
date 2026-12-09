import { apiErrorBodySchema, ERROR_CODES } from "@marketplace/shared";
import type { z } from "zod";
import {
  ApiError,
  displayableServerMessage,
  parseRetryAfter,
} from "./errors.ts";
import type { Log } from "./logger.ts";
import type { Session } from "./session.ts";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type QueryValue = string | number | readonly string[] | null | undefined;

export interface RequestSpec<T> {
  method: HttpMethod;
  route: string;
  path: string;
  query?: Readonly<Record<string, QueryValue>>;
  json?: unknown;
  formData?: FormData;
  auth?: boolean;
  schema: z.ZodType<T> | null;
  timeoutMs?: number;
}

export interface HttpDeps {
  baseUrl: string;
  fetch: FetchLike;
  timeoutMs: number | (() => number);
  appVersion?: string;
  session: Session;
  log: Log;
}

interface RawResponse {
  status: number;
  headers: Headers;
  text: string;
}

export type Requester = <T>(
  spec: RequestSpec<T>,
  options?: RequestOptions,
) => Promise<T>;

export function buildQueryString(
  query: Readonly<Record<string, QueryValue>> | undefined,
): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number") {
      const text = String(value);
      if (text.length > 0) params.append(key, text);
      continue;
    }
    if (value.length > 0) params.append(key, value.join(","));
  }
  const text = params.toString();
  return text.length > 0 ? `?${text}` : "";
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}${path}`;
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  if (text.trim().length === 0) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

export const REDACTED_RAW = "[redacted]";

export function safeRaw(route: string, value: unknown): unknown {
  return route.includes(" /auth/") ? REDACTED_RAW : value;
}

function issuePaths(error: z.ZodError): string[] {
  return error.issues.map((issue) => issue.path.map(String).join("."));
}

export function createRequester(deps: HttpDeps): Requester {
  const { session, log } = deps;

  function resolveTimeout(override: number | undefined): number {
    if (override !== undefined) return override;
    return typeof deps.timeoutMs === "function"
      ? deps.timeoutMs()
      : deps.timeoutMs;
  }

  async function send<T>(
    spec: RequestSpec<T>,
    token: string | null,
    options: RequestOptions,
  ): Promise<RawResponse> {
    const headers: Record<string, string> = { Accept: "application/json" };
    let body: BodyInit | undefined;
    if (spec.formData) {
      body = spec.formData;
    } else if (spec.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(spec.json);
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    if (deps.appVersion) headers["X-App-Version"] = deps.appVersion;

    const external = options.signal;
    if (external?.aborted) throw external.reason;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(
      () => {
        timedOut = true;
        controller.abort();
      },
      resolveTimeout(options.timeoutMs ?? spec.timeoutMs),
    );
    const forwardAbort = () => controller.abort(external?.reason);
    external?.addEventListener("abort", forwardAbort, { once: true });
    const url = joinUrl(deps.baseUrl, spec.path) + buildQueryString(spec.query);
    try {
      const response = await deps.fetch(url, {
        method: spec.method,
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      return { status: response.status, headers: response.headers, text };
    } catch (error) {
      if (external?.aborted) throw external.reason;
      const kind = timedOut ? "timeout" : "network";
      log("warn", "api.error", { route: spec.route, kind, status: null });
      throw new ApiError({ kind, route: spec.route }, { cause: error });
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", forwardAbort);
    }
  }

  function toResult<T>(spec: RequestSpec<T>, raw: RawResponse): T {
    if (raw.status >= 200 && raw.status < 300) {
      if (spec.schema === null) return undefined as T;
      const json = parseJson(raw.text);
      const parsed = json.ok ? spec.schema.safeParse(json.value) : null;
      if (parsed?.success) {
        log("debug", "api.request", { route: spec.route, status: raw.status });
        return parsed.data;
      }
      const issues = parsed ? issuePaths(parsed.error) : ["(body)"];
      log("error", "api.contract", {
        route: spec.route,
        status: raw.status,
        issues,
      });
      throw new ApiError({
        kind: "contract",
        route: spec.route,
        status: raw.status,
        raw: safeRaw(spec.route, json.ok ? json.value : raw.text),
        issues,
      });
    }
    const json = parseJson(raw.text);
    const errorBody = json.ok ? apiErrorBodySchema.safeParse(json.value) : null;
    const body = errorBody?.success ? errorBody.data : null;
    const error = new ApiError({
      kind: "http",
      route: spec.route,
      status: raw.status,
      message: displayableServerMessage(body?.error),
      code: body?.code ?? null,
      field: body?.field ?? null,
      retryAfter: parseRetryAfter(raw.headers),
      raw: safeRaw(spec.route, json.ok ? json.value : raw.text),
    });
    log("warn", "api.error", {
      route: spec.route,
      kind: "http",
      status: raw.status,
      code: error.code,
    });
    if (raw.status === 403 && error.code === ERROR_CODES.ACCOUNT_BANNED) {
      session.notifyBanned();
    }
    throw error;
  }

  return async function request<T>(
    spec: RequestSpec<T>,
    options: RequestOptions = {},
  ): Promise<T> {
    const token = spec.auth ? await session.getFreshAccessToken() : null;
    let raw = await send(spec, token, options);
    if (raw.status === 401 && spec.auth) {
      const current = session.getAccessToken();
      const retryToken =
        current !== null && current !== token
          ? current
          : await session.refresh();
      if (retryToken !== null) {
        raw = await send(spec, retryToken, options);
        if (raw.status === 401 && session.getAccessToken() === retryToken) {
          await session.expire();
        }
      }
    }
    return toResult(spec, raw);
  };
}
