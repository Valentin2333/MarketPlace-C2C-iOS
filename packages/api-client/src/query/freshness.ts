import type { DefaultOptions } from "@tanstack/react-query";
import { queryRetry, queryRetryDelay } from "../retry.ts";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

export const STALE_TIMES = {
  default: 30 * SECOND,
  config: 5 * MINUTE,
  me: 60 * SECOND,
  categories: 24 * HOUR,
  cities: HOUR,
  feed: 30 * SECOND,
  listingDetail: 60 * SECOND,
  userListings: 30 * SECOND,
  listingsByIds: 60 * SECOND,
  favorites: 5 * MINUTE,
  publicUser: 5 * MINUTE,
  conversations: 0,
  unread: 30 * SECOND,
  thread: 30 * SECOND,
  blocks: 5 * MINUTE,
  admin: 30 * SECOND,
} as const;

export const GC_TIMES = {
  default: 10 * MINUTE,
  persisted: 24 * HOUR,
  thread: 5 * MINUTE,
  admin: 5 * MINUTE,
} as const;

export interface QueryMetaShape {
  persist?: boolean;
}

export function createQueryClientDefaults(): DefaultOptions {
  return {
    queries: {
      staleTime: STALE_TIMES.default,
      gcTime: GC_TIMES.default,
      retry: queryRetry,
      retryDelay: queryRetryDelay,
      networkMode: "online",
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      throwOnError: false,
    },
    mutations: {
      retry: 0,
      networkMode: "always",
    },
  };
}
