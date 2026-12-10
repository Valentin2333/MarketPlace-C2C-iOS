import {
  type AdminUser,
  type AdminUserFilter,
  isAdminSearchQuery,
  isUuid,
  type ListingSummary,
  type ListingsPage,
  PAGE_SIZE,
} from "@marketplace/shared";
import {
  type InfiniteData,
  infiniteQueryOptions,
  queryOptions,
} from "@tanstack/react-query";
import type { ApiClient, ListingsQuery } from "../client.ts";
import {
  type FeedData,
  type FeedPageParam,
  flattenListings,
  mergeServerThread,
  type ThreadMessage,
} from "./cache.ts";
import { GC_TIMES, STALE_TIMES } from "./freshness.ts";
import {
  type FeedFilters,
  isDefaultFeed,
  type NormalizedFeedFilters,
  normalizeFilters,
  queryKeys,
} from "./keys.ts";

export interface PaginationOptions {
  cursorPagination?: boolean;
}

export function initialFeedPageParam(
  options: PaginationOptions = {},
): FeedPageParam {
  return options.cursorPagination
    ? { mode: "cursor", cursor: null }
    : { mode: "offset", offset: 0 };
}

export function feedPageQuery(param: FeedPageParam): ListingsQuery {
  if (param.mode === "offset") {
    return { limit: PAGE_SIZE, offset: param.offset };
  }
  return {
    limit: PAGE_SIZE,
    pagination: "cursor",
    ...(param.cursor !== null ? { cursor: param.cursor } : {}),
  };
}

export function getNextFeedPageParam(
  lastPage: ListingsPage,
  pages: readonly ListingsPage[],
  lastPageParam: FeedPageParam,
): FeedPageParam | undefined {
  if (lastPageParam.mode === "cursor") {
    return lastPage.nextCursor
      ? { mode: "cursor", cursor: lastPage.nextCursor }
      : undefined;
  }
  if (lastPage.listings.length < PAGE_SIZE) return undefined;
  const nextOffset = lastPageParam.offset + PAGE_SIZE;
  const total = pages[0]?.total;
  if (typeof total === "number" && nextOffset >= total) return undefined;
  return { mode: "offset", offset: nextOffset };
}

export interface FeedSelection extends FeedData {
  listings: ListingSummary[];
}

export function selectFeed(data: FeedData): FeedSelection {
  return { ...data, listings: flattenListings(data.pages) };
}

function filtersToQuery(filters: NormalizedFeedFilters): ListingsQuery {
  return { ...filters };
}

export function listingsFeedOptions(
  api: ApiClient,
  filters: FeedFilters = {},
  options: PaginationOptions = {},
) {
  const normalized = normalizeFilters(filters);
  const persisted = isDefaultFeed(normalized);
  return infiniteQueryOptions({
    queryKey: queryKeys.listings.feed(
      normalized,
      options.cursorPagination ? "cursor" : "offset",
    ),
    queryFn: ({ pageParam, signal }) =>
      api.listings.list(
        { ...filtersToQuery(normalized), ...feedPageQuery(pageParam) },
        { signal },
      ),
    initialPageParam: initialFeedPageParam(options),
    getNextPageParam: getNextFeedPageParam,
    staleTime: STALE_TIMES.feed,
    gcTime: persisted ? GC_TIMES.persisted : GC_TIMES.default,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    meta: { persist: persisted },
  });
}

export function userListingsOptions(
  api: ApiClient,
  userId: string,
  options: PaginationOptions = {},
) {
  return infiniteQueryOptions({
    queryKey: queryKeys.listings.byUser(userId),
    queryFn: ({ pageParam, signal }) =>
      api.listings.list(
        { userId, sort: "newest", ...feedPageQuery(pageParam) },
        { signal },
      ),
    initialPageParam: initialFeedPageParam(options),
    getNextPageParam: getNextFeedPageParam,
    staleTime: STALE_TIMES.userListings,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: isUuid(userId),
  });
}

export function orderByIds(
  listings: readonly ListingSummary[],
  ids: readonly string[],
): ListingSummary[] {
  const byId = new Map(listings.map((listing) => [listing.id, listing]));
  return ids.flatMap((id) => {
    const listing = byId.get(id);
    return listing ? [listing] : [];
  });
}

export function chunkIds(
  ids: readonly string[],
  size: number = PAGE_SIZE,
): string[][] {
  const chunks: string[][] = [];
  for (let start = 0; start < ids.length; start += size) {
    chunks.push(ids.slice(start, start + size));
  }
  return chunks;
}

export function listingsByIdsOptions(api: ApiClient, ids: readonly string[]) {
  return queryOptions({
    queryKey: queryKeys.listings.byIds(ids),
    queryFn: async ({ signal }) => {
      const page = await api.listings.list(
        { ids, limit: Math.max(PAGE_SIZE, ids.length) },
        { signal },
      );
      return orderByIds(page.listings, ids);
    },
    staleTime: STALE_TIMES.listingsByIds,
    enabled: ids.length > 0,
  });
}

export function listingDetailOptions(api: ApiClient, id: string) {
  return queryOptions({
    queryKey: queryKeys.listings.detail(id),
    queryFn: async ({ signal }) =>
      (await api.listings.get(id, { signal })).listing,
    staleTime: STALE_TIMES.listingDetail,
    enabled: isUuid(id),
  });
}

export function categoriesOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.categories(),
    queryFn: async ({ signal }) =>
      (await api.categories.list({ signal })).categories,
    staleTime: STALE_TIMES.categories,
    gcTime: GC_TIMES.persisted,
    meta: { persist: true },
  });
}

export function citiesOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.listings.cities(),
    queryFn: async ({ signal }) =>
      (await api.listings.cities({ signal })).cities,
    staleTime: STALE_TIMES.cities,
    gcTime: GC_TIMES.persisted,
    meta: { persist: true },
  });
}

export function configOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.config(),
    queryFn: ({ signal }) => api.config.get({ signal }),
    staleTime: STALE_TIMES.config,
    gcTime: GC_TIMES.persisted,
    meta: { persist: true },
  });
}

export function meOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.auth.me(),
    queryFn: async ({ signal }) => (await api.auth.me({ signal })).user,
    staleTime: STALE_TIMES.me,
  });
}

export function favoriteIdsOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.favorites.ids(),
    queryFn: async ({ signal }) =>
      (await api.favorites.list({ signal })).listingIds,
    staleTime: STALE_TIMES.favorites,
    gcTime: GC_TIMES.persisted,
    meta: { persist: true },
  });
}

export function publicUserOptions(api: ApiClient, userId: string) {
  return queryOptions({
    queryKey: queryKeys.users.detail(userId),
    queryFn: async ({ signal }) =>
      (await api.users.get(userId, { signal })).user,
    staleTime: STALE_TIMES.publicUser,
    enabled: isUuid(userId),
  });
}

export function conversationsOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.messages.conversations(),
    queryFn: async ({ signal }) =>
      (await api.messages.conversations({ signal })).conversations,
    staleTime: STALE_TIMES.conversations,
  });
}

export function unreadOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.messages.unread(),
    queryFn: async ({ signal }) =>
      (await api.messages.unread({ signal })).unread,
    staleTime: STALE_TIMES.unread,
  });
}

export function threadOptions(
  api: ApiClient,
  listingId: string,
  otherId: string,
) {
  const queryKey = queryKeys.messages.thread(listingId, otherId);
  return queryOptions({
    queryKey,
    queryFn: async ({ signal, client }): Promise<ThreadMessage[]> => {
      const { messages } = await api.messages.thread(listingId, otherId, {
        signal,
      });
      return mergeServerThread(
        messages,
        client.getQueryData<ThreadMessage[]>(queryKey),
      );
    },
    staleTime: STALE_TIMES.thread,
    gcTime: GC_TIMES.thread,
    enabled: isUuid(listingId) && isUuid(otherId),
  });
}

export function adminListingReportsOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.admin.reports(),
    queryFn: async ({ signal }) =>
      (await api.admin.listingReports({ signal })).reports,
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
  });
}

export function adminListingReportOptions(api: ApiClient, listingId: string) {
  return queryOptions({
    queryKey: queryKeys.admin.report(listingId),
    queryFn: ({ signal }) => api.admin.listingReport(listingId, { signal }),
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
    enabled: isUuid(listingId),
  });
}

export function adminUserReportsOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.admin.userReports(),
    queryFn: async ({ signal }) =>
      (await api.admin.userReports({ signal })).reports,
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
  });
}

export function adminUserReportOptions(api: ApiClient, userId: string) {
  return queryOptions({
    queryKey: queryKeys.admin.userReport(userId),
    queryFn: ({ signal }) => api.admin.userReport(userId, { signal }),
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
    enabled: isUuid(userId),
  });
}

export function adminMessageReportsOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.admin.messageReports(),
    queryFn: async ({ signal }) =>
      (await api.admin.messageReports({ signal })).reports,
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
  });
}

export function adminMessageReportOptions(api: ApiClient, reportId: string) {
  return queryOptions({
    queryKey: queryKeys.admin.messageReport(reportId),
    queryFn: ({ signal }) => api.admin.messageReport(reportId, { signal }),
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
    enabled: isUuid(reportId),
  });
}

export function blockedUsersOptions(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.blocks(),
    queryFn: async ({ signal }) => (await api.blocks.list({ signal })).users,
    staleTime: STALE_TIMES.blocks,
  });
}

export type AdminUsersData = InfiniteData<AdminUser[], number>;

export function getNextAdminUsersOffset(
  lastPage: readonly AdminUser[],
  _pages: readonly AdminUser[][],
  lastOffset: number,
): number | undefined {
  return lastPage.length === PAGE_SIZE ? lastOffset + PAGE_SIZE : undefined;
}

export function adminUsersOptions(
  api: ApiClient,
  filter: AdminUserFilter = "all",
) {
  return infiniteQueryOptions({
    queryKey: queryKeys.admin.users(filter),
    queryFn: async ({ pageParam, signal }) =>
      (
        await api.admin.users(
          { filter, limit: PAGE_SIZE, offset: pageParam },
          { signal },
        )
      ).users,
    initialPageParam: 0,
    getNextPageParam: getNextAdminUsersOffset,
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
  });
}

export function adminUserSearchOptions(
  api: ApiClient,
  q: string,
  filter: AdminUserFilter = "all",
) {
  const query = q.trim();
  return queryOptions({
    queryKey: queryKeys.admin.userSearch(query, filter),
    queryFn: async ({ signal }) =>
      (await api.admin.searchUsers({ q: query, filter }, { signal })).users,
    staleTime: STALE_TIMES.admin,
    gcTime: GC_TIMES.admin,
    enabled: isAdminSearchQuery(query),
  });
}
