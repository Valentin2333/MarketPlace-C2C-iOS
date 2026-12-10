import {
  type FeedFilters,
  listingsFeedOptions,
  selectFeed,
  useApiClient,
  userListingsOptions,
} from "@marketplace/api-client/query";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { usePaginationOptions } from "@/data";

export function useFeed(filters: FeedFilters) {
  const api = useApiClient();
  const pagination = usePaginationOptions();
  const options = listingsFeedOptions(api, filters, pagination);
  const query = useInfiniteQuery({
    ...options,
    select: selectFeed,
    placeholderData: keepPreviousData,
  });
  const { refetch } = query;
  const refresh = useCallback(async () => {
    const result = await refetch();
    return !result.isError;
  }, [refetch]);
  return { query, refresh };
}

export function useUserFeed(userId: string) {
  const api = useApiClient();
  const pagination = usePaginationOptions();
  const options = userListingsOptions(api, userId, pagination);
  const query = useInfiniteQuery({ ...options, select: selectFeed });
  const { refetch } = query;
  const refresh = useCallback(async () => {
    const result = await refetch();
    return !result.isError;
  }, [refetch]);
  return { query, refresh };
}
