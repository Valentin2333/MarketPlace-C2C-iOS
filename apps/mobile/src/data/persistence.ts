import {
  isDefaultFeed,
  isQueueableMutationKey,
  type NormalizedFeedFilters,
} from "@marketplace/api-client/query";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type {
  DehydrateOptions,
  Mutation,
  Query,
  QueryKey,
} from "@tanstack/react-query";
import type {
  PersistedClient,
  Persister,
  PersistQueryClientOptions,
} from "@tanstack/react-query-persist-client";
import type { KeyValueStorage } from "@/platform/storage";

export const CACHE_SCHEMA_VERSION = 1;
export const PERSIST_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const PERSIST_STORAGE_KEY = "mp-query-cache";
export const PERSIST_THROTTLE_MS = 1_000;

export function cacheBuster(
  appVersion: string,
  runtimeVersion: string,
): string {
  return `${appVersion}:${runtimeVersion}:${CACHE_SCHEMA_VERSION}`;
}

export function isUserScopedKey(key: QueryKey): boolean {
  return key[0] === "favorites" || key[0] === "auth";
}

export function withoutUserScopedQueries(
  client: PersistedClient,
): PersistedClient {
  return {
    ...client,
    clientState: {
      ...client.clientState,
      queries: client.clientState.queries.filter(
        (query) => !isUserScopedKey(query.queryKey),
      ),
      mutations: [],
    },
  };
}

function isFeedKey(key: QueryKey): boolean {
  return key[0] === "listings" && key[1] === "feed";
}

function isDefaultFeedKey(key: QueryKey): boolean {
  const filters = key[2];
  return (
    isFeedKey(key) &&
    typeof filters === "object" &&
    filters !== null &&
    isDefaultFeed(filters as NormalizedFeedFilters)
  );
}

export function isPersistableKey(key: QueryKey): boolean {
  const [root, second] = key;
  if (root === "config" || root === "categories") return key.length === 1;
  if (root === "favorites") return second === "ids" && key.length === 2;
  if (root === "listings") {
    if (second === "cities") return key.length === 2;
    return isDefaultFeedKey(key);
  }
  return false;
}

export function shouldPersistQuery(query: Query): boolean {
  return (
    query.state.status === "success" &&
    query.meta?.persist === true &&
    isPersistableKey(query.queryKey)
  );
}

export function shouldPersistMutation(mutation: Mutation): boolean {
  return (
    mutation.state.isPaused &&
    isQueueableMutationKey(mutation.options.mutationKey)
  );
}

export const dehydrateOptions: DehydrateOptions = {
  shouldDehydrateQuery: shouldPersistQuery,
  shouldDehydrateMutation: shouldPersistMutation,
};

type InfiniteShape = { pages: unknown[]; pageParams: unknown[] };

function isInfinite(data: unknown): data is InfiniteShape {
  return (
    typeof data === "object" &&
    data !== null &&
    Array.isArray((data as InfiniteShape).pages) &&
    Array.isArray((data as InfiniteShape).pageParams)
  );
}

export function trimPersistedClient(client: PersistedClient): PersistedClient {
  const queries = client.clientState.queries.map((query) => {
    const data = query.state.data;
    if (!isFeedKey(query.queryKey) || !isInfinite(data)) return query;
    return {
      ...query,
      state: {
        ...query.state,
        data: {
          pages: data.pages.slice(0, 1),
          pageParams: data.pageParams.slice(0, 1),
        },
      },
    };
  });
  return { ...client, clientState: { ...client.clientState, queries } };
}

export interface QueryPersisterOptions {
  hasSession?: () => Promise<boolean>;
}

export function createQueryPersister(
  storage: KeyValueStorage,
  options: QueryPersisterOptions = {},
): Persister {
  const persister = createAsyncStoragePersister({
    storage,
    key: PERSIST_STORAGE_KEY,
    throttleTime: PERSIST_THROTTLE_MS,
    serialize: (client) => JSON.stringify(trimPersistedClient(client)),
  });
  const hasSession = options.hasSession;
  if (!hasSession) return persister;
  return {
    ...persister,
    async restoreClient() {
      const restored = await persister.restoreClient();
      if (!restored) return restored;
      const signedIn = await hasSession().catch(() => false);
      return signedIn ? restored : withoutUserScopedQueries(restored);
    },
  };
}

export function createPersistOptions(
  persister: Persister,
  appVersion: string,
  runtimeVersion: string,
): Omit<PersistQueryClientOptions, "queryClient"> {
  return {
    persister,
    maxAge: PERSIST_MAX_AGE_MS,
    buster: cacheBuster(appVersion, runtimeVersion),
    dehydrateOptions,
  };
}
