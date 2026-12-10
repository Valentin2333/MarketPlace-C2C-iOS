import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import type { ApiClient } from "../src/index.ts";
import {
  ApiClientProvider,
  type FeedData,
  queryKeys,
  useAdminListingReport,
  useAdminListingReports,
  useAdminUserReport,
  useAdminUserReports,
  useAdminUserSearch,
  useAdminUsers,
  useApiClient,
  useCategories,
  useCities,
  useConfig,
  useConversations,
  useCreateListing,
  useDeleteAccount,
  useDeleteChat,
  useDeleteListing,
  useDismissReports,
  useFavoriteIds,
  useGoogleLogin,
  useInfiniteListings,
  useListing,
  useListingsByIds,
  useLogin,
  useLogout,
  useMarkReportsSeen,
  useMarkThreadRead,
  useMe,
  usePublicUser,
  useRegister,
  useReportListing,
  useReportUser,
  useResendVerification,
  useSendMessage,
  useSetUserRole,
  useThread,
  useToggleFavorite,
  useUnread,
  useUpdateListing,
  useUpdateProfile,
  useUserListings,
  useVerifyEmail,
} from "../src/query/index.ts";
import {
  conversation,
  IDS,
  listingDetail,
  listingSummary,
  me,
  message,
  setupClient,
} from "./helpers.ts";

const clients: QueryClient[] = [];

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

function Probe({ run }: { run: () => void }) {
  run();
  return null;
}

function renderHook<T>(
  hook: () => T,
  options: { api?: ApiClient | null; client?: QueryClient } = {},
): T {
  const client =
    options.client ??
    new QueryClient({
      defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY } },
    });
  clients.push(client);
  const api = options.api === undefined ? setupClient().api : options.api;
  let result: T | undefined;
  const probe = createElement(Probe, {
    run: () => {
      result = hook();
    },
  });
  const tree = api
    ? createElement(ApiClientProvider, { client: api }, probe)
    : probe;
  renderToString(createElement(QueryClientProvider, { client }, tree));
  return result as T;
}

function seededClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY } },
  });
  const feed: FeedData = {
    pages: [
      {
        listings: [listingSummary(IDS.listing), listingSummary(IDS.listing)],
        total: 1,
      },
    ],
    pageParams: [{ mode: "offset", offset: 0 }],
  };
  client.setQueryData(queryKeys.listings.feed({ q: "bike" }), feed);
  client.setQueryData(queryKeys.listings.byUser(IDS.other), feed);
  client.setQueryData(queryKeys.favorites.ids(), [IDS.listing]);
  client.setQueryData(queryKeys.messages.unread(), [
    { listing_id: IDS.listing, sender_id: IDS.other },
    { listing_id: IDS.listing, sender_id: IDS.other },
  ]);
  client.setQueryData(queryKeys.messages.conversations(), [conversation()]);
  client.setQueryData(queryKeys.messages.thread(IDS.listing, IDS.other), [
    message(),
  ]);
  client.setQueryData(queryKeys.listings.detail(IDS.listing), listingDetail());
  client.setQueryData(queryKeys.auth.me(), me);
  client.setQueryData(queryKeys.categories(), []);
  client.setQueryData(queryKeys.listings.cities(), ["Sofia"]);
  return client;
}

describe("hooks", () => {
  it("throws a clear error without an ApiClientProvider", () => {
    expect(() => renderHook(() => useApiClient(), { api: null })).toThrow(
      "useApiClient must be used inside <ApiClientProvider>",
    );
  });

  it("returns the provided client", () => {
    const { api } = setupClient();
    expect(renderHook(() => useApiClient(), { api })).toBe(api);
  });

  it("reads cached data through the query hooks with their selectors", () => {
    const client = seededClient();
    const result = renderHook(
      () => ({
        feed: useInfiniteListings({ q: " bike " }),
        seller: useUserListings(IDS.other),
        favorites: useFavoriteIds(),
        unread: useUnread(),
        conversations: useConversations(),
        thread: useThread(IDS.listing, IDS.other),
        listing: useListing(IDS.listing),
        me: useMe(),
        categories: useCategories(),
        cities: useCities(),
        disabled: useFavoriteIds({ enabled: false }),
      }),
      { client },
    );

    expect(result.feed.data?.listings).toHaveLength(1);
    expect(result.seller.data?.listings).toHaveLength(1);
    expect(result.favorites.data?.has(IDS.listing)).toBe(true);
    expect(result.unread.data).toEqual({
      byThread: { [`${IDS.listing}::${IDS.other}`]: 2 },
      threads: 1,
      total: 2,
    });
    expect(result.conversations.data).toHaveLength(1);
    expect(result.thread.data).toHaveLength(1);
    expect(result.listing.data?.title).toBe("Road bike");
    expect(result.me.data?.id).toBe(IDS.me);
    expect(result.categories.data).toEqual([]);
    expect(result.cities.data).toEqual(["Sofia"]);
    expect(result.disabled.data?.has(IDS.listing)).toBe(true);
  });

  it("creates the remaining queries in a pending state", () => {
    const result = renderHook(() => [
      useConfig(),
      useListingsByIds([IDS.listing]),
      usePublicUser(IDS.other),
      useAdminListingReports({ enabled: false }),
      useAdminListingReport(IDS.listing),
      useAdminUserReports(),
      useAdminUserReport(IDS.other),
      useAdminUsers("banned"),
      useAdminUserSearch("iv"),
    ]);
    for (const query of result) expect(query.status).toBe("pending");
  });

  it("creates every mutation hook idle", () => {
    const result = renderHook(() => [
      useToggleFavorite(IDS.listing),
      useSendMessage(),
      useMarkThreadRead(),
      useDeleteChat(),
      useCreateListing(),
      useUpdateListing(),
      useDeleteListing(),
      useReportListing(),
      useReportUser(),
      useUpdateProfile(),
      useDeleteAccount(),
      useLogin(),
      useGoogleLogin(),
      useVerifyEmail(),
      useRegister(),
      useResendVerification(),
      useLogout(),
      useSetUserRole(),
      useMarkReportsSeen(),
      useDismissReports(),
    ]);
    expect(result).toHaveLength(20);
    for (const mutation of result) expect(mutation.status).toBe("idle");
  });
});
