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
import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  combineThread,
  mergeLiveThread,
  THREAD_PAGE_SIZE,
} from "../model/threadPages";

type Cursor = string | null;

interface ThreadHead {
  nextCursor: Cursor;
}

export function threadHeadKey(listingId: string, otherId: string) {
  return [...queryKeys.messages.thread(listingId, otherId), "head"] as const;
}

export function olderMessagesKey(listingId: string, otherId: string) {
  return [...queryKeys.messages.all(), "older", listingId, otherId] as const;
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
  const headKey = threadHeadKey(listingId, otherId);
  const valid = isUuid(listingId) && isUuid(otherId);

  const live = useQuery<ThreadMessage[]>({
    queryKey: liveKey,
    queryFn: skipToken,
  });

  const head = useQuery<ThreadHead>({
    queryKey: headKey,
    enabled: enabled && valid,
    refetchInterval,
    queryFn: async ({ signal }) => {
      if (client.getQueryData(liveKey) === undefined) {
        client.setQueryData<ThreadMessage[]>(liveKey, []);
      }
      const response = await api.messages.thread(
        listingId,
        otherId,
        { signal },
        { limit: THREAD_PAGE_SIZE },
      );
      client.setQueryData<ThreadMessage[]>(liveKey, (cached) =>
        mergeLiveThread(response.messages, cached),
      );
      return { nextCursor: response.nextCursor ?? null };
    },
  });

  const older = useInfiniteQuery<
    MessagesResponse,
    Error,
    InfiniteData<MessagesResponse, Cursor>,
    readonly unknown[],
    Cursor
  >({
    queryKey: olderMessagesKey(listingId, otherId),
    initialPageParam: null,
    enabled: head.isSuccess,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async ({ pageParam, signal }) => {
      if (pageParam === null) {
        const cursor = client.getQueryData<ThreadHead>(headKey)?.nextCursor;
        return { messages: [], nextCursor: cursor ?? null };
      }
      return api.messages.thread(
        listingId,
        otherId,
        { signal },
        { limit: THREAD_PAGE_SIZE, before: pageParam },
      );
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const data = useMemo(
    () =>
      head.data
        ? combineThread(
            older.data?.pages.map((page) => page.messages) ?? [],
            live.data,
          )
        : undefined,
    [head.data, older.data, live.data],
  );

  const { fetchNextPage, hasNextPage, isFetchingNextPage } = older;
  const olderReady = older.data !== undefined;
  const pendingOlder = useRef(false);
  const loadOlder = useCallback(() => {
    if (!olderReady) {
      pendingOlder.current = true;
      return;
    }
    if (!hasNextPage || isFetchingNextPage) return;
    void fetchNextPage();
  }, [olderReady, fetchNextPage, hasNextPage, isFetchingNextPage]);

  useEffect(() => {
    if (!olderReady || !pendingOlder.current) return;
    pendingOlder.current = false;
    if (hasNextPage) void fetchNextPage();
  }, [olderReady, hasNextPage, fetchNextPage]);

  return {
    status: head.status,
    data,
    error: head.error,
    fetchStatus: head.fetchStatus,
    refetch: head.refetch,
    hasOlder: hasNextPage,
    loadingOlder: isFetchingNextPage,
    olderFailed: older.isFetchNextPageError,
    loadOlder,
  };
}
