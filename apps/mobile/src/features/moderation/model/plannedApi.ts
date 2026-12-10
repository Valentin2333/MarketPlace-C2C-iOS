import {
  ApiError,
  displayableServerMessage,
  type FetchLike,
} from "@marketplace/api-client";
import {
  type BlockedUser,
  blockedUsersResponseSchema,
  type MessageReportDetail,
  type MessageReportGroup,
  type MessageReportReason,
  messageReportDetailSchema,
  messageReportGroupsResponseSchema,
} from "@marketplace/shared/planned";
import type { z } from "zod";

export interface PlannedApiDeps {
  baseUrl: string;
  fetch: FetchLike;
  getToken: () => Promise<string | null>;
  refreshToken: () => Promise<string | null>;
  appVersion?: string;
  timeoutMs?: number;
}

interface Call<T> {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  route: string;
  path: string;
  json?: unknown;
  schema: z.ZodType<T> | null;
  signal?: AbortSignal;
}

const DEFAULT_TIMEOUT_MS = 15_000;

function errorBody(text: string): { error?: unknown; code?: unknown } {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {};
  }
}

export function createPlannedApi(deps: PlannedApiDeps) {
  async function send(
    call: Call<unknown>,
    token: string | null,
  ): Promise<{ status: number; text: string }> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (call.json !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    if (deps.appVersion) headers["X-App-Version"] = deps.appVersion;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const forward = () => controller.abort();
    call.signal?.addEventListener("abort", forward, { once: true });
    try {
      const response = await deps.fetch(
        `${deps.baseUrl.replace(/\/+$/, "")}${call.path}`,
        {
          method: call.method,
          headers,
          body: call.json === undefined ? undefined : JSON.stringify(call.json),
          signal: controller.signal,
        },
      );
      return { status: response.status, text: await response.text() };
    } catch (error) {
      throw new ApiError(
        { kind: timedOut ? "timeout" : "network", route: call.route },
        { cause: error },
      );
    } finally {
      clearTimeout(timer);
      call.signal?.removeEventListener("abort", forward);
    }
  }

  async function request<T>(call: Call<T>): Promise<T> {
    const token = await deps.getToken();
    let raw = await send(call as Call<unknown>, token);
    if (raw.status === 401) {
      const fresh = await deps.refreshToken();
      if (fresh !== null && fresh !== token) {
        raw = await send(call as Call<unknown>, fresh);
      }
    }
    if (raw.status >= 200 && raw.status < 300) {
      if (call.schema === null) return undefined as T;
      let value: unknown;
      try {
        value = JSON.parse(raw.text);
      } catch {
        value = undefined;
      }
      const parsed = call.schema.safeParse(value);
      if (parsed.success) return parsed.data;
      throw new ApiError({
        kind: "contract",
        route: call.route,
        status: raw.status,
        issues: parsed.error.issues.map((issue) => issue.path.join(".")),
      });
    }
    const body = errorBody(raw.text);
    throw new ApiError({
      kind: "http",
      route: call.route,
      status: raw.status,
      message: displayableServerMessage(body.error),
      code: typeof body.code === "string" ? body.code : null,
    });
  }

  const segment = encodeURIComponent;

  return {
    blocks: {
      list: async (signal?: AbortSignal): Promise<BlockedUser[]> =>
        (
          await request({
            method: "GET",
            route: "GET /users/me/blocks",
            path: "/users/me/blocks",
            schema: blockedUsersResponseSchema,
            signal,
          })
        ).users,
      block: (userId: string) =>
        request<void>({
          method: "POST",
          route: "POST /users/:id/block",
          path: `/users/${segment(userId)}/block`,
          schema: null,
        }),
      unblock: (userId: string) =>
        request<void>({
          method: "DELETE",
          route: "DELETE /users/:id/block",
          path: `/users/${segment(userId)}/block`,
          schema: null,
        }),
    },
    messageReports: {
      report: (messageId: string, reason: MessageReportReason) =>
        request<void>({
          method: "POST",
          route: "POST /messages/:messageId/reports",
          path: `/messages/${segment(messageId)}/reports`,
          json: { reason },
          schema: null,
        }),
      list: async (signal?: AbortSignal): Promise<MessageReportGroup[]> =>
        (
          await request({
            method: "GET",
            route: "GET /admin/message-reports",
            path: "/admin/message-reports",
            schema: messageReportGroupsResponseSchema,
            signal,
          })
        ).reports,
      detail: (
        reportId: string,
        signal?: AbortSignal,
      ): Promise<MessageReportDetail> =>
        request({
          method: "GET",
          route: "GET /admin/message-reports/:reportId",
          path: `/admin/message-reports/${segment(reportId)}`,
          schema: messageReportDetailSchema,
          signal,
        }),
      markSeen: (reportId: string) =>
        request<void>({
          method: "PATCH",
          route: "PATCH /admin/message-reports/:reportId/seen",
          path: `/admin/message-reports/${segment(reportId)}/seen`,
          schema: null,
        }),
      dismiss: (reportId: string) =>
        request<void>({
          method: "DELETE",
          route: "DELETE /admin/message-reports/:reportId",
          path: `/admin/message-reports/${segment(reportId)}`,
          schema: null,
        }),
    },
  };
}

export type PlannedApi = ReturnType<typeof createPlannedApi>;
