import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { Banner, OfflineBanner } from "./Banner";
import { EmptyState, type EmptyStateProps } from "./EmptyState";
import { type ErrorCopy, ErrorState, errorCopyFor } from "./ErrorState";
import {
  type ErrorDescriber,
  type ErrorDescription,
  type ErrorKind,
  useErrorDescriber,
} from "./errorKinds";
import { LoadingState } from "./LoadingState";

export type QueryLike<TData> = {
  status: "pending" | "error" | "success";
  data: TData | undefined;
  error: unknown;
  fetchStatus?: "fetching" | "paused" | "idle";
  isRefetching?: boolean;
  refetch: () => unknown;
};

export type QueryStateView =
  | "loading"
  | "offline"
  | "error"
  | "retrying"
  | "empty"
  | "success";

export type QueryStateProps<TData> = {
  query: QueryLike<TData>;
  children: (data: TData) => ReactNode;
  isEmpty?: (data: TData) => boolean;
  empty?: EmptyStateProps;
  loading?: ReactNode;
  offline?: boolean;
  offlineBanner?: boolean;
  describeError?: ErrorDescriber;
  errorCopy?: Partial<Record<ErrorKind, Partial<ErrorCopy>>>;
  renderError?: (error: unknown, retry: () => void) => ReactNode;
  retryLabel?: string;
};

export function resolveQueryView<TData>(
  query: QueryLike<TData>,
  offline: boolean,
  isEmpty?: (data: TData) => boolean,
  hadError = false,
): QueryStateView {
  const paused = query.fetchStatus === "paused";
  if (query.data !== undefined) {
    return isEmpty?.(query.data) ? "empty" : "success";
  }
  if (query.status === "error") return offline ? "offline" : "error";
  if (paused || offline) return "offline";
  if (hadError && query.fetchStatus === "fetching") return "retrying";
  return "loading";
}

function useLastError<TData>(query: QueryLike<TData>): unknown {
  const [lastError, setLastError] = useState<unknown>(null);
  if (query.status === "error" && query.error !== lastError) {
    setLastError(query.error);
  }
  if (query.status === "success" && lastError !== null) {
    setLastError(null);
  }
  return query.status === "error" ? query.error : lastError;
}

function errorMessage(
  description: ErrorDescription,
  overrides: QueryStateProps<unknown>["errorCopy"],
): string {
  return (
    description.serverMessage ?? errorCopyFor(description.kind, overrides).body
  );
}

export function QueryState<TData>({
  query,
  children,
  isEmpty,
  empty,
  loading,
  offline = false,
  offlineBanner = true,
  describeError,
  errorCopy: copyOverrides,
  renderError,
  retryLabel = "Try again",
}: QueryStateProps<TData>) {
  const contextDescriber = useErrorDescriber();
  const describe = describeError ?? contextDescriber;
  const lastError = useLastError(query);
  const view = resolveQueryView(query, offline, isEmpty, lastError !== null);
  const isOffline = offline || query.fetchStatus === "paused";
  const retry = () => {
    query.refetch();
  };
  const staleError =
    query.status === "error" && query.data !== undefined && !isOffline
      ? describe(query.error)
      : null;

  const banners = (
    <>
      {isOffline && offlineBanner ? <OfflineBanner /> : null}
      {staleError ? (
        <Banner
          testID="stale-error-banner"
          tone="danger"
          message={errorMessage(staleError, copyOverrides)}
          action={{ label: retryLabel, onPress: retry }}
          className="mx-4 my-2"
        />
      ) : null}
    </>
  );

  switch (view) {
    case "loading":
      return <>{loading ?? <LoadingState />}</>;
    case "offline":
      return (
        <ErrorState
          kind="offline"
          onRetry={retry}
          retryLabel={retryLabel}
          retrying={query.fetchStatus === "fetching"}
        />
      );
    case "error":
    case "retrying": {
      const retrying = view === "retrying" || query.fetchStatus === "fetching";
      if (renderError) return <>{renderError(lastError, retry)}</>;
      const description = describe(lastError);
      return (
        <ErrorState
          kind={description.kind}
          message={description.serverMessage}
          copy={copyOverrides}
          onRetry={retry}
          retryLabel={retryLabel}
          retrying={retrying}
        />
      );
    }
    case "empty":
      return (
        <View className="flex-1">
          {banners}
          <EmptyState
            title="Nothing here yet"
            {...empty}
            testID="empty-state"
          />
        </View>
      );
    case "success":
      return (
        <>
          {banners}
          {children(query.data as TData)}
        </>
      );
  }
}
