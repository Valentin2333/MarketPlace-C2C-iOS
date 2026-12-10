import {
  type FeedFilters,
  listingsFeedOptions,
  selectFeed,
  useApiClient,
  userListingsOptions,
} from "@marketplace/api-client/query";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";
import { usePaginationOptions } from "@/data";

export function useFeed(filters: FeedFilters) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const pagination = usePaginationOptions();
  const options = listingsFeedOptions(api, filters, pagination);
  const query = useInfiniteQuery({
    ...options,
    select: selectFeed,
    placeholderData: keepPreviousData,
  });
  const { queryKey } = options;
  const reset = useCallback(
    () => queryClient.resetQueries({ queryKey }),
    [queryClient, queryKey],
  );
  return { query, reset };
}

export function useUserFeed(userId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const pagination = usePaginationOptions();
  const options = userListingsOptions(api, userId, pagination);
  const query = useInfiniteQuery({ ...options, select: selectFeed });
  const { queryKey } = options;
  const reset = useCallback(
    () => queryClient.resetQueries({ queryKey }),
    [queryClient, queryKey],
  );
  return { query, reset };
}
