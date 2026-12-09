import {
  type ApiErrorCategory,
  displayableServerMessage,
  errorCategory,
  isApiError,
} from "@marketplace/api-client";

export type ApiErrorDescription = {
  kind: ApiErrorCategory;
  serverMessage?: string;
};

const serverMessageKinds = new Set<ApiErrorCategory>([
  "validation",
  "conflict",
  "forbidden",
  "rate_limited",
]);

export function describeApiError(error: unknown): ApiErrorDescription {
  const kind = errorCategory(error);
  if (!serverMessageKinds.has(kind) || !isApiError(error)) return { kind };
  const serverMessage = displayableServerMessage(error.message);
  return serverMessage ? { kind, serverMessage } : { kind };
}
