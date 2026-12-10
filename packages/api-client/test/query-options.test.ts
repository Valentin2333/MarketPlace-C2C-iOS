import { PAGE_SIZE } from "@marketplace/shared";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import {
  adminListingReportOptions,
  adminListingReportsOptions,
  adminMessageReportOptions,
  adminMessageReportsOptions,
  adminUserReportOptions,
  adminUserReportsOptions,
  adminUserSearchOptions,
  adminUsersOptions,
  blockedUsersOptions,
  categoriesOptions,
  chunkIds,
  citiesOptions,
  configOptions,
  conversationsOptions,
  favoriteIdsOptions,
  getNextAdminUsersOffset,
  getNextFeedPageParam,
  listingDetailOptions,
  listingsByIdsOptions,
  listingsFeedOptions,
  meOptions,
  publicUserOptions,
  queryKeys,
  STALE_TIMES,
  selectFeed,
  summarizeUnread,
  type ThreadMessage,
  threadOptions,
  unreadOptions,
  userListingsOptions,
} from "../src/query/index.ts";
import {
  conversation,
  IDS,
  json,
  listingDetail,
  listingSummary,
  me,
  message,
  setupClient,
  signIn,
} from "./helpers.ts";

const clients: QueryClient[] = [];

function createQueryClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  return client;
}

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

function page(ids: number, offset = 0, total: number | null = 45) {
  return {
    listings: Array.from({ length: ids }, (_, index) =>
      listingSummary(
        `00000000-0000-4000-8000-${String(offset + index).padStart(12, "0")}`,
      ),
    ),
    total,
  };
}

describe("feed paging", () => {
  it("requests limit=20 with offsets and stops at the total", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    setup.fake.on("GET", "/listings", (request) => {
      const offset = Number(request.url.searchParams.get("offset"));
      if (offset === 0) return json(200, page(20, 0, 45));
      if (offset === 20) return json(200, page(20, 20, null));
      return json(200, page(5, 40, null));
    });

    const options = listingsFeedOptions(setup.api, {
      q: "bike",
      city: "Sofia",
    });
    await client.fetchInfiniteQuery({ ...options, pages: 3 });
    const data = client.getQueryData(options.queryKey);

    const searches = setup.fake.calls.map((call) => call.url.search);
    expect(searches).toEqual([
      "?q=bike&city=Sofia&sort=newest&limit=20&offset=0",
      "?q=bike&city=Sofia&sort=newest&limit=20&offset=20",
      "?q=bike&city=Sofia&sort=newest&limit=20&offset=40",
    ]);
    expect(data?.pages).toHaveLength(3);
    const lastPage = data?.pages[2];
    expect(
      lastPage &&
        getNextFeedPageParam(lastPage, data.pages, {
          mode: "offset",
          offset: 40,
        }),
    ).toBeUndefined();
    expect(options.staleTime).toBe(STALE_TIMES.feed);
    expect(options.refetchOnWindowFocus).toBe(false);
    expect(options.meta).toEqual({ persist: false });
  });

  it("computes the next page parameter for offset and cursor modes", () => {
    const full = page(PAGE_SIZE, 0, 40);
    expect(
      getNextFeedPageParam(full, [full], { mode: "offset", offset: 0 }),
    ).toEqual({ mode: "offset", offset: 20 });
    expect(
      getNextFeedPageParam(full, [full, full], { mode: "offset", offset: 20 }),
    ).toBeUndefined();
    const unknownTotal = page(PAGE_SIZE, 0, null);
    expect(
      getNextFeedPageParam(unknownTotal, [unknownTotal], {
        mode: "offset",
        offset: 0,
      }),
    ).toEqual({ mode: "offset", offset: 20 });
    expect(
      getNextFeedPageParam({ ...full, nextCursor: "c2" }, [full], {
        mode: "cursor",
        cursor: null,
      }),
    ).toEqual({ mode: "cursor", cursor: "c2" });
    expect(
      getNextFeedPageParam({ ...full, nextCursor: null }, [full], {
        mode: "cursor",
        cursor: "c2",
      }),
    ).toBeUndefined();
  });

  it("is cursor-ready and persists only the default feed", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    setup.fake.once(
      "GET",
      "/listings",
      json(200, { ...page(20, 0, null), nextCursor: "cursor-2" }),
    );
    setup.fake.on(
      "GET",
      "/listings",
      json(200, { ...page(3, 20, null), nextCursor: null }),
    );

    const options = listingsFeedOptions(
      setup.api,
      {},
      { cursorPagination: true },
    );
    await client.fetchInfiniteQuery({ ...options, pages: 2 });

    expect(setup.fake.calls.map((call) => call.url.search)).toEqual([
      "?sort=newest&limit=20&pagination=cursor",
      "?sort=newest&limit=20&pagination=cursor&cursor=cursor-2",
    ]);
    expect(options.meta).toEqual({ persist: true });
    expect(options.gcTime).toBe(24 * 60 * 60 * 1000);
  });

  it("de-duplicates listings across shifted offset pages", () => {
    const first = page(3, 0);
    const second = {
      listings: [first.listings[2], ...page(2, 3).listings],
      total: null,
    };
    const selected = selectFeed({
      pages: [first, second as typeof first],
      pageParams: [
        { mode: "offset", offset: 0 },
        { mode: "offset", offset: 20 },
      ],
    });
    expect(selected.listings.map((listing) => listing.id)).toHaveLength(5);
    expect(selected.pages).toHaveLength(2);
  });

  it("loads a seller's listings newest first with the same paging", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    setup.fake.on("GET", "/listings", json(200, page(2, 0, 2)));

    const options = userListingsOptions(setup.api, IDS.other);
    await client.fetchInfiniteQuery(options);

    expect(setup.fake.calls[0]?.url.search).toBe(
      `?userId=${IDS.other}&sort=newest&limit=20&offset=0`,
    );
    expect(userListingsOptions(setup.api, "nope").enabled).toBe(false);
  });
});

describe("feed pagination mode", () => {
  it("keys offset and cursor feeds apart so a persisted feed keeps its mode", () => {
    const { api } = setupClient();
    const offset = listingsFeedOptions(api, {});
    const cursor = listingsFeedOptions(api, {}, { cursorPagination: true });

    expect(offset.queryKey).toEqual(queryKeys.listings.feed({}, "offset"));
    expect(cursor.queryKey).toEqual(queryKeys.listings.feed({}, "cursor"));
    expect(offset.queryKey).not.toEqual(cursor.queryKey);
    expect(cursor.queryKey.slice(0, 2)).toEqual(queryKeys.listings.feeds());
  });
});

describe("query options", () => {
  it("loads favourites by id chunks in favourites order", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    setup.fake.on(
      "GET",
      "/listings",
      json(200, {
        listings: [listingSummary(IDS.listing2), listingSummary(IDS.listing)],
        total: 2,
      }),
    );

    const ids = [IDS.listing, IDS.listing3, IDS.listing2];
    const result = await client.fetchQuery(
      listingsByIdsOptions(setup.api, ids),
    );

    expect(result.map((listing) => listing.id)).toEqual([
      IDS.listing,
      IDS.listing2,
    ]);
    expect(setup.fake.calls[0]?.url.searchParams.get("limit")).toBe("20");
    expect(setup.fake.calls[0]?.url.searchParams.get("ids")).toBe(
      ids.join(","),
    );
    expect(listingsByIdsOptions(setup.api, []).enabled).toBe(false);
    expect(
      chunkIds(Array.from({ length: 45 }, (_, i) => `${i}`)).map(
        (c) => c.length,
      ),
    ).toEqual([20, 20, 5]);
  });

  it("unwraps single resources and skips non-UUID ids", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    await signIn(setup);
    setup.fake.on(
      "GET",
      `/listings/${IDS.listing}`,
      json(200, { listing: listingDetail() }),
    );
    setup.fake.on(
      "GET",
      "/categories",
      json(200, { categories: [{ id: 1, name: "Home", slug: "home" }] }),
    );
    setup.fake.on("GET", "/listings/cities", json(200, { cities: ["Sofia"] }));
    setup.fake.on(
      "GET",
      "/favorites",
      json(200, { listingIds: [IDS.listing] }),
    );
    setup.fake.on("GET", "/auth/me", json(200, { user: me }));
    setup.fake.on(
      "GET",
      `/users/${IDS.other}`,
      json(200, {
        user: {
          id: IDS.other,
          name: "Ivan",
          city: null,
          avatarUrl: null,
          role: "user",
        },
      }),
    );
    setup.fake.on(
      "GET",
      "/messages/conversations",
      json(200, { conversations: [conversation()] }),
    );
    setup.fake.on(
      "GET",
      "/messages/unread",
      json(200, {
        unread: [{ listing_id: IDS.listing, sender_id: IDS.other }],
      }),
    );
    setup.fake.on("GET", "/config", json(404, { error: "Not found" }));

    expect(
      (await client.fetchQuery(listingDetailOptions(setup.api, IDS.listing)))
        .title,
    ).toBe("Road bike");
    expect(await client.fetchQuery(categoriesOptions(setup.api))).toHaveLength(
      1,
    );
    expect(await client.fetchQuery(citiesOptions(setup.api))).toEqual([
      "Sofia",
    ]);
    expect(await client.fetchQuery(favoriteIdsOptions(setup.api))).toEqual([
      IDS.listing,
    ]);
    expect((await client.fetchQuery(meOptions(setup.api))).id).toBe(IDS.me);
    expect(
      (await client.fetchQuery(publicUserOptions(setup.api, IDS.other))).name,
    ).toBe("Ivan");
    expect(
      await client.fetchQuery(conversationsOptions(setup.api)),
    ).toHaveLength(1);
    expect(
      summarizeUnread(await client.fetchQuery(unreadOptions(setup.api))),
    ).toEqual({
      byThread: { [`${IDS.listing}::${IDS.other}`]: 1 },
      threads: 1,
      total: 1,
    });
    expect(
      (await client.fetchQuery(configOptions(setup.api))).features.wsStrictAuth,
    ).toBe(false);

    expect(listingDetailOptions(setup.api, "123").enabled).toBe(false);
    expect(publicUserOptions(setup.api, "me").enabled).toBe(false);
    expect(categoriesOptions(setup.api).meta).toEqual({ persist: true });
    expect(favoriteIdsOptions(setup.api).staleTime).toBe(5 * 60 * 1000);
    expect(conversationsOptions(setup.api).staleTime).toBe(0);
  });

  it("keeps local pending and failed bubbles when the thread refetches", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    await signIn(setup);
    const key = queryKeys.messages.thread(IDS.listing, IDS.other);
    const failed: ThreadMessage = {
      ...message({ id: "local-1", sender_id: IDS.me, receiver_id: IDS.other }),
      clientId: "local-1",
      status: "failed",
    };
    client.setQueryData<ThreadMessage[]>(key, [message(), failed]);
    setup.fake.on(
      "GET",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(200, { messages: [message(), message({ id: IDS.message2 })] }),
    );

    await client.fetchQuery({
      ...threadOptions(setup.api, IDS.listing, IDS.other),
      staleTime: 0,
    });

    expect(client.getQueryData<ThreadMessage[]>(key)?.map((m) => m.id)).toEqual(
      [IDS.message, IDS.message2, "local-1"],
    );
    expect(threadOptions(setup.api, "x", IDS.other).enabled).toBe(false);
  });

  it("loads admin queues, details and paged users", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    await signIn(setup);
    setup.fake.on("GET", "/admin/reports", json(200, { reports: [] }));
    setup.fake.on(
      "GET",
      `/admin/reports/${IDS.listing}`,
      json(200, {
        listing: { id: IDS.listing, title: "Road bike" },
        reports: [],
      }),
    );
    setup.fake.on("GET", "/admin/user-reports", json(200, { reports: [] }));
    setup.fake.on(
      "GET",
      `/admin/user-reports/${IDS.other}`,
      json(200, { user: null, reports: [] }),
    );
    setup.fake.on("GET", "/admin/users", (request) =>
      json(200, {
        users: Array.from(
          { length: request.url.searchParams.get("offset") === "0" ? 20 : 3 },
          (_, index) => ({
            id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
            email: `user${index}@example.com`,
            role: "user",
            reported: false,
          }),
        ),
      }),
    );
    setup.fake.on("GET", "/admin/users/search", json(200, { users: [] }));

    await client.fetchQuery(adminListingReportsOptions(setup.api));
    await client.fetchQuery(adminListingReportOptions(setup.api, IDS.listing));
    await client.fetchQuery(adminUserReportsOptions(setup.api));
    await client.fetchQuery(adminUserReportOptions(setup.api, IDS.other));
    await client.fetchInfiniteQuery({
      ...adminUsersOptions(setup.api, "banned"),
      pages: 2,
    });
    await client.fetchQuery(
      adminUserSearchOptions(setup.api, " iv ", "banned"),
    );

    expect(
      setup.fake.callsTo("GET", "/admin/users").map((call) => call.url.search),
    ).toEqual([
      "?filter=banned&limit=20&offset=0",
      "?filter=banned&limit=20&offset=20",
    ]);
    expect(
      setup.fake.callsTo("GET", "/admin/users/search")[0]?.url.search,
    ).toBe("?q=iv&filter=banned");
    expect(getNextAdminUsersOffset([], [], 0)).toBeUndefined();
    expect(adminUserSearchOptions(setup.api, "i").enabled).toBe(false);
    expect(adminListingReportOptions(setup.api, "x").enabled).toBe(false);
    expect(adminUserReportOptions(setup.api, "x").enabled).toBe(false);
  });

  it("unwraps blocked users and message reports and guards bad report ids", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    await signIn(setup);
    setup.fake.on(
      "GET",
      "/users/me/blocks",
      json(200, {
        users: [
          {
            id: IDS.other,
            name: "Ivan",
            avatarUrl: null,
            blockedAt: "2026-12-03T12:00:00.000Z",
          },
        ],
      }),
    );
    setup.fake.on("GET", "/admin/message-reports", json(200, { reports: [] }));
    setup.fake.on(
      "GET",
      `/admin/message-reports/${IDS.message}`,
      json(200, {
        message: { id: null, body: "Hi", sentAt: null },
        sender: null,
        listing: null,
        reports: [],
      }),
    );

    const blocked = await client.fetchQuery(blockedUsersOptions(setup.api));
    const reports = await client.fetchQuery(
      adminMessageReportsOptions(setup.api),
    );
    const detail = await client.fetchQuery(
      adminMessageReportOptions(setup.api, IDS.message),
    );

    expect(blocked.map((user) => user.id)).toEqual([IDS.other]);
    expect(blockedUsersOptions(setup.api).queryKey).toEqual(queryKeys.blocks());
    expect(blockedUsersOptions(setup.api).staleTime).toBe(STALE_TIMES.blocks);
    expect(reports).toEqual([]);
    expect(detail.message.body).toBe("Hi");
    expect(adminMessageReportOptions(setup.api, "x").enabled).toBe(false);
  });
});
