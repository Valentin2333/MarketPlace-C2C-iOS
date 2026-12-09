import {
  type ApiErrorCategory,
  displayableServerMessage,
  errorCategory,
  isApiError,
} from "@marketplace/api-client";
import { EmptyState, type StateAction } from "./EmptyState";
import type { IconName } from "./icons";

export type ErrorKind = ApiErrorCategory | "offline";

export type ErrorCopy = { title: string; body: string; icon: IconName };

export const errorCopy: Record<ErrorKind, ErrorCopy> = {
  offline: {
    title: "You're offline",
    body: "Connect to the internet and try again.",
    icon: "offline",
  },
  network: {
    title: "Can't connect",
    body: "Check your connection and try again.",
    icon: "offline",
  },
  timeout: {
    title: "Taking too long",
    body: "The server is taking too long to respond. Please try again.",
    icon: "clock",
  },
  unauthorized: {
    title: "Session expired",
    body: "Your session expired. Log in again to continue.",
    icon: "lock",
  },
  forbidden: {
    title: "No access",
    body: "You don't have access to that page.",
    icon: "lock",
  },
  not_found: {
    title: "Not available",
    body: "This is no longer available. It may have been removed.",
    icon: "box",
  },
  rate_limited: {
    title: "Slow down",
    body: "Too many requests. Please wait a moment and try again.",
    icon: "clock",
  },
  validation: {
    title: "Something went wrong",
    body: "Something went wrong. Please try again.",
    icon: "warning",
  },
  conflict: {
    title: "Something went wrong",
    body: "Something went wrong. Please try again.",
    icon: "warning",
  },
  payload_too_large: {
    title: "Too large",
    body: "That file is too large. Pick a smaller one and try again.",
    icon: "photo",
  },
  storage_full: {
    title: "Storage is full",
    body: "Photo storage is full right now. Try again later.",
    icon: "photo",
  },
  server: {
    title: "Something went wrong",
    body: "Something went wrong. Please try again.",
    icon: "warning",
  },
  contract: {
    title: "Something went wrong",
    body: "Something went wrong. Please try again.",
    icon: "warning",
  },
  unknown: {
    title: "Something went wrong",
    body: "Something went wrong. Please try again.",
    icon: "warning",
  },
};

const serverMessageKinds = new Set<ErrorKind>([
  "validation",
  "conflict",
  "forbidden",
  "rate_limited",
]);

export function describeError(
  error: unknown,
  overrides?: Partial<Record<ErrorKind, Partial<ErrorCopy>>>,
): ErrorCopy & { kind: ErrorKind } {
  const kind = errorCategory(error);
  const base = { ...errorCopy[kind], ...overrides?.[kind] };
  const serverMessage =
    serverMessageKinds.has(kind) && isApiError(error)
      ? displayableServerMessage(error.message)
      : "";
  return { ...base, body: serverMessage || base.body, kind };
}

export type ErrorStateProps = {
  error?: unknown;
  kind?: ErrorKind;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  action?: StateAction;
  copy?: Partial<Record<ErrorKind, Partial<ErrorCopy>>>;
  className?: string;
};

export function ErrorState({
  error,
  kind,
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  retrying = false,
  action,
  copy,
  className,
}: ErrorStateProps) {
  const described =
    kind !== undefined
      ? { ...errorCopy[kind], ...copy?.[kind], kind }
      : describeError(error, copy);
  const showRetry =
    onRetry !== undefined &&
    described.kind !== "not_found" &&
    described.kind !== "forbidden" &&
    described.kind !== "unauthorized";
  return (
    <EmptyState
      testID="error-state"
      icon={described.icon}
      iconColor={described.kind === "offline" ? "warning" : "labelSecondary"}
      title={title ?? described.title}
      body={message ?? described.body}
      action={
        showRetry
          ? { label: retryLabel, onPress: onRetry, loading: retrying }
          : action
      }
      secondaryAction={showRetry ? action : undefined}
      className={className}
    />
  );
}
