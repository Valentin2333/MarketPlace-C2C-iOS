import { queryKeys } from "@marketplace/api-client/query";
import { dehydrate, QueryClient } from "@tanstack/react-query";
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import {
  CACHE_SCHEMA_VERSION,
  cacheBuster,
  createPersistOptions,
  createQueryPersister,
  dehydrateOptions,
  PERSIST_MAX_AGE_MS,
  PERSIST_STORAGE_KEY,
  trimPersistedClient,
} from "./persistence";
import { createMemoryStorage } from "./testing";

async function seed(
  client: QueryClient,
  queryKey: readonly unknown[],
  persist: boolean,
) {
  await client.fetchQuery({
    queryKey,
    queryFn: async () => ({ key: queryKey }),
    meta: { persist },
  });
}

describe("query persistence", () => {
  it("persists only the allowlisted public keys", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
    });
    await seed(client, queryKeys.config(), true);
    await seed(client, queryKeys.categories(), true);
    await seed(client, queryKeys.listings.cities(), true);
    await seed(client, queryKeys.favorites.ids(), true);
    await seed(client, queryKeys.listings.feed({}, "offset"), true);
    await seed(client, queryKeys.listings.feed({ q: "bike" }, "offset"), true);
    await seed(client, queryKeys.auth.me(), true);
    await seed(client, queryKeys.messages.conversations(), true);
    await seed(client, queryKeys.users.detail("u1"), true);
    await seed(client, queryKeys.listings.detail("l1"), false);

    const persisted = dehydrate(client, dehydrateOptions).queries.map(
      (query) => query.queryKey,
    );

    expect(persisted).toEqual([
      queryKeys.config(),
      queryKeys.categories(),
      queryKeys.listings.cities(),
      queryKeys.favorites.ids(),
      queryKeys.listings.feed({}, "offset"),
    ]);
  });

  it("skips allowlisted keys that are not marked for persistence", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
    });
    await seed(client, queryKeys.categories(), false);

    expect(dehydrate(client, dehydrateOptions).queries).toHaveLength(0);
  });

  it("keeps only the first page of the default feed", () => {
    const client: PersistedClient = {
      timestamp: 1,
      buster: "b",
      clientState: {
        mutations: [],
        queries: [
          {
            queryKey: queryKeys.listings.feed({}, "offset"),
            queryHash: "feed",
            state: {
              data: { pages: [1, 2, 3], pageParams: [0, 20, 40] },
            },
          },
          {
            queryKey: queryKeys.categories(),
            queryHash: "categories",
            state: { data: [{ id: 1 }] },
          },
        ],
      },
    } as unknown as PersistedClient;

    const [feed, categories] = trimPersistedClient(client).clientState.queries;

    expect(feed?.state.data).toEqual({ pages: [1], pageParams: [0] });
    expect(categories?.state.data).toEqual([{ id: 1 }]);
  });

  it("busts the cache by app version and schema and keeps it for 24 h", () => {
    const persister = createQueryPersister(createMemoryStorage());
    const options = createPersistOptions(persister, "1.2.3");

    expect(cacheBuster("1.2.3")).toBe(`1.2.3:${CACHE_SCHEMA_VERSION}`);
    expect(options.buster).toBe(`1.2.3:${CACHE_SCHEMA_VERSION}`);
    expect(options.maxAge).toBe(PERSIST_MAX_AGE_MS);
    expect(PERSIST_MAX_AGE_MS).toBe(24 * 60 * 60 * 1000);
  });

  it("removes the stored client", async () => {
    const storage = createMemoryStorage({ [PERSIST_STORAGE_KEY]: "{}" });
    await createQueryPersister(storage).removeClient();

    expect(storage.values.has(PERSIST_STORAGE_KEY)).toBe(false);
  });
});
