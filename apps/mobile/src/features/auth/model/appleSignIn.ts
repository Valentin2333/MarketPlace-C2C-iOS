import type { AuthResponse } from "@marketplace/shared";
import {
  type AppleAuthBody,
  appleAuthResponseSchema,
} from "@marketplace/shared/planned";

export class AppleAuthRequestError extends Error {
  override readonly name = "AppleAuthRequestError";
  readonly status: number;
  readonly retryAfterMs: number | null;

  constructor(status: number, message: string, retryAfterMs: number | null) {
    super(message);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

async function errorText(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null) {
      const error = (body as { error?: unknown }).error;
      if (typeof error === "string") return error;
    }
  } catch {
    return "";
  }
  return "";
}

function retryAfter(response: Response): number | null {
  const value = response.headers.get("retry-after");
  if (!value || !/^\d+$/.test(value.trim())) return null;
  return Number(value.trim()) * 1000;
}

export async function requestAppleSession(
  apiUrl: string,
  body: AppleAuthBody,
  fetchImpl: FetchLike = (input, init) => fetch(input, init),
): Promise<AuthResponse> {
  const response = await fetchImpl(`${apiUrl.replace(/\/+$/, "")}/auth/apple`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new AppleAuthRequestError(
      response.status,
      await errorText(response),
      retryAfter(response),
    );
  }
  return appleAuthResponseSchema.parse(await response.json());
}
