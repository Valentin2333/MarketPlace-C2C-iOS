import type { ReactNode } from "react";
import { View } from "react-native";
import { OfflineBanner } from "./Banner";
import { EmptyState, type EmptyStateProps } from "./EmptyState";
import { type ErrorCopy, type ErrorKind, ErrorState } from "./ErrorState";
import { SkeletonList } from "./Skeleton";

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
  errorCopy?: Partial<Record<ErrorKind, Partial<ErrorCopy>>>;
  renderError?: (error: unknown, retry: () => void) => ReactNode;
  retryLabel?: string;
};

export function resolveQueryView<TData>(
  query: QueryLike<TData>,
  offline: boolean,
  isEmpty?: (data: TData) => boolean,
): QueryStateView {
  const paused = query.fetchStatus === "paused";
  if (query.data !== undefined) {
    return isEmpty?.(query.data) ? "empty" : "success";
  }
  if (query.status === "error") return offline ? "offline" : "error";
  if (paused || offline) return "offline";
  return "loading";
}

export function QueryState<TData>({
  query,
  children,
  isEmpty,
  empty,
  loading,
  offline = false,
  offlineBanner = true,
  errorCopy: copyOverrides,
  renderError,
  retryLabel,
}: QueryStateProps<TData>) {
  const view = resolveQueryView(query, offline, isEmpty);
  const isOffline = offline || query.fetchStatus === "paused";
  const retry = () => {
    query.refetch();
  };

  switch (view) {
    case "loading":
      return <>{loading ?? <SkeletonList />}</>;
    case "offline":
      return (
        <ErrorState
          kind="offline"
          onRetry={retry}
          retryLabel={retryLabel}
          retrying={query.isRefetching}
        />
      );
    case "error":
      if (renderError) return <>{renderError(query.error, retry)}</>;
      return (
        <ErrorState
          error={query.error}
          copy={copyOverrides}
          onRetry={retry}
          retryLabel={retryLabel}
          retrying={query.isRefetching}
        />
      );
    case "empty":
      return (
        <View className="flex-1">
          {isOffline && offlineBanner ? <OfflineBanner /> : null}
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
          {isOffline && offlineBanner ? <OfflineBanner /> : null}
          {children(query.data as TData)}
        </>
      );
  }
}
