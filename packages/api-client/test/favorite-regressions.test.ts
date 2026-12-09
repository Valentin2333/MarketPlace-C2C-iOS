import {
  MutationObserver,
  QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type FeedData,
  favoriteIdsOptions,
  queryKeys,
  toggleFavoriteMutationOptions,
} from "../src/query/index.ts";
import {
  empty,
  IDS,
  json,
  listingDetail,
  listingSummary,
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

async function toggle(
  client: QueryClient,
  options: ReturnType<typeof toggleFavoriteMutationOptions>,
  favorite: boolean,
) {
  const observer = new MutationObserver(client, options);
  return observer
    .mutate({ listingId: IDS.listing, favorite })
    .catch((error: unknown) => error);
}

describe("favourite toggle regressions", () => {
  it("loads the ids after a toggle on a cold start", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    let listingIds: string[] = [];
    setup.fake.on("GET", "/favorites", async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return json(200, { listingIds });
    });
    setup.fake.on("POST", `/favorites/${IDS.listing}`, () => {
      listingIds = [IDS.listing];
      return empty();
    });
    const observer = new QueryObserver(client, favoriteIdsOptions(setup.api));
    const unsubscribe = observer.subscribe(() => undefined);

    await toggle(client, toggleFavoriteMutationOptions(setup.api), true);

    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data).toEqual([IDS.listing]),
    );
    expect(observer.getCurrentResult().status).toBe("success");
    unsubscribe();
  });

  it("refetches the ids after the last toggle settles", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.favorites.ids(), []);
    setup.fake.on("POST", `/favorites/${IDS.listing}`, empty());

    await toggle(client, toggleFavoriteMutationOptions(setup.api), true);

    expect(client.getQueryState(queryKeys.favorites.ids())?.isInvalidated).toBe(
      true,
    );
  });

  it("treats a 500 on add as gone when the listing no longer exists", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    const feed: FeedData = {
      pages: [{ listings: [listingSummary(IDS.listing)], total: 1 }],
      pageParams: [{ mode: "offset", offset: 0 }],
    };
    client.setQueryData(queryKeys.listings.feed({}), feed);
    client.setQueryData(
      queryKeys.listings.detail(IDS.listing),
      listingDetail(),
    );
    client.setQueryData(queryKeys.favorites.ids(), []);
    setup.fake.on(
      "POST",
      `/favorites/${IDS.listing}`,
      json(500, { error: "Internal server error" }),
    );
    setup.fake.on(
      "GET",
      `/listings/${IDS.listing}`,
      json(404, { error: "Listing not found" }),
    );

    await toggle(client, toggleFavoriteMutationOptions(setup.api), true);

    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([]);
    expect(
      client.getQueryData(queryKeys.listings.detail(IDS.listing)),
    ).toBeUndefined();
    expect(
      client.getQueryData<FeedData>(queryKeys.listings.feed({}))?.pages[0]
        ?.listings,
    ).toEqual([]);
  });

  it("only rolls back a 500 on add when the listing still exists", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(
      queryKeys.listings.detail(IDS.listing),
      listingDetail(),
    );
    client.setQueryData(queryKeys.favorites.ids(), []);
    setup.fake.on(
      "POST",
      `/favorites/${IDS.listing}`,
      json(500, { error: "Internal server error" }),
    );
    setup.fake.on(
      "GET",
      `/listings/${IDS.listing}`,
      json(200, { listing: listingDetail() }),
    );

    await toggle(client, toggleFavoriteMutationOptions(setup.api), true);

    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([]);
    expect(
      client.getQueryData(queryKeys.listings.detail(IDS.listing)),
    ).toBeDefined();
  });

  it("does not look the listing up for a failed remove or a coded 500", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.favorites.ids(), [IDS.listing]);
    setup.fake.on(
      "DELETE",
      `/favorites/${IDS.listing}`,
      json(500, { error: "Internal server error" }),
    );
    setup.fake.on(
      "POST",
      `/favorites/${IDS.listing}`,
      json(500, { error: "Banned", code: "ACCOUNT_BANNED" }),
    );

    await toggle(client, toggleFavoriteMutationOptions(setup.api), false);
    await toggle(client, toggleFavoriteMutationOptions(setup.api), true);

    expect(setup.fake.callsTo("GET", `/listings/${IDS.listing}`)).toHaveLength(
      0,
    );
    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([
      IDS.listing,
    ]);
  });
});
