import {
  queryKeys,
  type ThreadMessage,
  useApiClient,
} from "@marketplace/api-client/query";
import { isUuid, type MessagesResponse } from "@marketplace/shared";
import {
  type InfiniteData,
  skipToken,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  combineThread,
  mergeLiveThread,
  THREAD_PAGE_SIZE,
} from "../model/threadPages";

type Cursor = string | null;

export function threadPagesKey(listingId: string, otherId: string) {
  return [...queryKeys.messages.thread(listingId, otherId), "pages"] as const;
}

export interface ThreadMessagesOptions {
  enabled: boolean;
  refetchInterval: number | false;
}

export interface ThreadMessagesView {
  status: "pending" | "error" | "success";
  data: ThreadMessage[] | undefined;
  error: unknown;
  fetchStatus: "fetching" | "paused" | "idle";
  refetch: () => unknown;
  hasOlder: boolean;
  loadingOlder: boolean;
  olderFailed: boolean;
  loadOlder: () => void;
}

export function useThreadMessages(
  listingId: string,
  otherId: string,
  { enabled, refetchInterval }: ThreadMessagesOptions,
): ThreadMessagesView {
  const api = useApiClient();
  const client = useQueryClient();
  const liveKey = queryKeys.messages.thread(listingId, otherId);
  const valid = isUuid(listingId) && isUuid(otherId);

  const live = useQuery<ThreadMessage[]>({
    queryKey: liveKey,
    queryFn: skipToken,
  });

  const pages = useInfiniteQuery<
    MessagesResponse,
    Error,
    InfiniteData<MessagesResponse, Cursor>,
    readonly unknown[],
    Cursor
  >({
    queryKey: threadPagesKey(listingId, otherId),
    initialPageParam: null,
    enabled: enabled && valid,
    refetchInterval,
    queryFn: async ({ pageParam, signal }) => {
      const response = await api.messages.thread(
        listingId,
        otherId,
        { signal },
        {
          limit: THREAD_PAGE_SIZE,
          ...(pageParam ? { before: pageParam } : {}),
        },
      );
      if (pageParam === null) {
        client.setQueryData<ThreadMessage[]>(liveKey, (cached) =>
          mergeLiveThread(response.messages, cached),
        );
      }
      return response;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const data = useMemo(
    () =>
      pages.data
        ? combineThread(
            pages.data.pages.map((page) => page.messages),
            live.data,
          )
        : undefined,
    [pages.data, live.data],
  );

  const { fetchNextPage, hasNextPage, isFetchingNextPage } = pages;
  const olderFailed = pages.isFetchNextPageError;
  const loadOlder = useCallback(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return {
    status: pages.status,
    data,
    error: pages.error,
    fetchStatus: pages.fetchStatus,
    refetch: pages.refetch,
    hasOlder: hasNextPage,
    loadingOlder: isFetchingNextPage,
    olderFailed,
    loadOlder,
  };
}
