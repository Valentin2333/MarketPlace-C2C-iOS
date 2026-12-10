import {
  chunkIds,
  listingsByIdsOptions,
  queryKeys,
  useApiClient,
} from "@marketplace/api-client/query";
import type { ListingSummary } from "@marketplace/shared";
import {
  type QueryClient,
  useQueries,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import type { QueryLike } from "@/ui";
import { useFavoriteIds } from "./useFavorite";

export interface FavoriteListingsData {
  listings: ListingSummary[];
  total: number;
  unavailable: number;
  unavailableIds: string[];
}

export interface FavoriteListings {
  query: QueryLike<FavoriteListingsData>;
  hasMore: boolean;
  loadMore: () => void;
  loadingMore: boolean;
  loadMoreError: boolean;
  retryLoadMore: () => void;
  refresh: () => Promise<void>;
}

function cachedListings(
  queryClient: QueryClient,
  ids: readonly string[],
): ListingSummary[] | undefined {
  const known = new Map<string, ListingSummary>();
  for (const [, data] of queryClient.getQueriesData<ListingSummary[]>({
    queryKey: queryKeys.listings.byIdsAll(),
  })) {
    for (const listing of data ?? []) known.set(listing.id, listing);
  }
  const found = ids.flatMap((id) => {
    const listing = known.get(id);
    return listing ? [listing] : [];
  });
  return found.length === ids.length ? found : undefined;
}

export function useFavoriteListings(): FavoriteListings {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const ids = useFavoriteIds();
  const [visibleChunks, setVisibleChunks] = useState(1);

  const idList = useMemo(() => (ids.data ? [...ids.data] : []), [ids.data]);
  const chunks = useMemo(() => chunkIds(idList), [idList]);
  const loadedChunks = chunks.slice(0, visibleChunks);

  const chunkQueries = useQueries({
    queries: loadedChunks.map((chunk) => ({
      ...listingsByIdsOptions(api, chunk),
      placeholderData: (previous: ListingSummary[] | undefined) =>
        cachedListings(queryClient, chunk) ?? previous,
    })),
  });

  const byId = useMemo(() => {
    const map = new Map<string, ListingSummary>();
    for (const result of chunkQueries) {
      for (const listing of result.data ?? []) map.set(listing.id, listing);
    }
    return map;
  }, [chunkQueries]);

  const visibleIds = idList.slice(0, loadedChunks.flat().length);
  const settled = chunkQueries.every(
    (result) => result.status === "success" && !result.isPlaceholderData,
  );
  const listings = visibleIds.flatMap((id) => {
    const listing = byId.get(id);
    return listing ? [listing] : [];
  });
  const unavailableIds = settled
    ? visibleIds.filter((id) => !byId.has(id))
    : [];
  const unavailable = unavailableIds.length;

  const first = chunkQueries[0];
  const refetchAll = useCallback(() => {
    ids.refetch();
    for (const result of chunkQueries) result.refetch();
  }, [ids, chunkQueries]);

  const data: FavoriteListingsData | undefined =
    ids.data === undefined
      ? undefined
      : idList.length === 0
        ? { listings: [], total: 0, unavailable: 0, unavailableIds: [] }
        : first?.data !== undefined
          ? { listings, total: idList.length, unavailable, unavailableIds }
          : undefined;

  const status: QueryLike<FavoriteListingsData>["status"] =
    data !== undefined
      ? "success"
      : ids.status === "error" || first?.status === "error"
        ? "error"
        : "pending";
  const fetching =
    ids.fetchStatus === "fetching" ||
    chunkQueries.some((result) => result.fetchStatus === "fetching");
  const paused =
    ids.fetchStatus === "paused" ||
    chunkQueries.some((result) => result.fetchStatus === "paused");

  const query: QueryLike<FavoriteListingsData> = {
    status,
    data,
    error: ids.error ?? first?.error ?? null,
    fetchStatus: fetching ? "fetching" : paused ? "paused" : "idle",
    refetch: refetchAll,
  };

  const later = chunkQueries.slice(1);
  const failedLater = later.filter(
    (result) => result.status === "error" && result.data === undefined,
  );
  const hasMore = visibleChunks < chunks.length;

  const chunkInFlight = chunkQueries.some(
    (result) => result.isPending || result.isPlaceholderData,
  );
  const loadMore = useCallback(() => {
    if (chunkInFlight) return;
    setVisibleChunks(Math.min(visibleChunks + 1, chunks.length));
  }, [chunkInFlight, visibleChunks, chunks.length]);

  const retryLoadMore = useCallback(() => {
    for (const result of failedLater) result.refetch();
  }, [failedLater]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: queryKeys.favorites.ids(),
    });
    await queryClient.invalidateQueries({
      queryKey: queryKeys.listings.byIdsAll(),
    });
  }, [queryClient]);

  return {
    query,
    hasMore,
    loadMore,
    loadingMore: later.some((result) => result.isPending),
    loadMoreError: failedLater.length > 0,
    retryLoadMore,
    refresh,
  };
}
