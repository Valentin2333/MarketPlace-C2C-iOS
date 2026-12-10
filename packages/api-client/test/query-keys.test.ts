import { describe, expect, it } from "vitest";
import {
  ApiError,
  fullJitterDelay,
  isTransientError,
  queryRetry,
  queryRetryDelay,
  retryOnceOnTimeout,
} from "../src/index.ts";
import {
  createQueryClientDefaults,
  isDefaultFeed,
  isQueueableMutationKey,
  mutationKeys,
  normalizeFilters,
  QUEUEABLE_MUTATION_KEYS,
  queryKeys,
  STALE_TIMES,
} from "../src/query/index.ts";
import { IDS } from "./helpers.ts";

function startsWith(key: readonly unknown[], prefix: readonly unknown[]) {
  return prefix.every((part, index) => part === key[index]);
}

describe("query keys", () => {
  it("matches the keys of the data-flow document", () => {
    expect(queryKeys.config()).toEqual(["config"]);
    expect(queryKeys.auth.me()).toEqual(["auth", "me"]);
    expect(queryKeys.categories()).toEqual(["categories"]);
    expect(queryKeys.listings.cities()).toEqual(["listings", "cities"]);
    expect(queryKeys.listings.feed({ q: "bike" })).toEqual([
      "listings",
      "feed",
      { q: "bike", sort: "newest" },
      "offset",
    ]);
    expect(queryKeys.listings.detail(IDS.listing)).toEqual([
      "listings",
      "detail",
      IDS.listing,
    ]);
    expect(queryKeys.listings.byUser(IDS.me)).toEqual([
      "listings",
      "byUser",
      IDS.me,
    ]);
    expect(queryKeys.listings.byIds([IDS.listing, IDS.listing2])).toEqual([
      "listings",
      "byIds",
      [IDS.listing, IDS.listing2],
    ]);
    expect(queryKeys.favorites.ids()).toEqual(["favorites", "ids"]);
    expect(queryKeys.users.detail(IDS.other)).toEqual([
      "users",
      "detail",
      IDS.other,
    ]);
    expect(queryKeys.messages.conversations()).toEqual([
      "messages",
      "conversations",
    ]);
    expect(queryKeys.messages.unread()).toEqual(["messages", "unread"]);
    expect(queryKeys.messages.thread(IDS.listing, IDS.other)).toEqual([
      "messages",
      "thread",
      IDS.listing,
      IDS.other,
    ]);
    expect(queryKeys.blocks()).toEqual(["blocks"]);
    expect(queryKeys.admin.reports()).toEqual(["admin", "reports"]);
    expect(queryKeys.admin.report(IDS.listing)).toEqual([
      "admin",
      "reports",
      IDS.listing,
    ]);
    expect(queryKeys.admin.userReports()).toEqual(["admin", "userReports"]);
    expect(queryKeys.admin.userReport(IDS.other)).toEqual([
      "admin",
      "userReports",
      IDS.other,
    ]);
    expect(queryKeys.admin.messageReports()).toEqual([
      "admin",
      "messageReports",
    ]);
    expect(queryKeys.admin.messageReport("r1")).toEqual([
      "admin",
      "messageReports",
      "r1",
    ]);
    expect(queryKeys.admin.users()).toEqual(["admin", "users", "all"]);
    expect(queryKeys.admin.users("banned")).toEqual([
      "admin",
      "users",
      "banned",
    ]);
    expect(queryKeys.admin.userSearch(" iv ", "banned")).toEqual([
      "admin",
      "users",
      "search",
      "iv",
      "banned",
    ]);
  });

  it("nests every key under its invalidation prefix", () => {
    expect(
      startsWith(
        queryKeys.listings.feed({ city: "Sofia" }),
        queryKeys.listings.feeds(),
      ),
    ).toBe(true);
    expect(
      startsWith(
        queryKeys.listings.detail(IDS.listing),
        queryKeys.listings.details(),
      ),
    ).toBe(true);
    expect(
      startsWith(
        queryKeys.listings.byUser(IDS.me),
        queryKeys.listings.byUsers(),
      ),
    ).toBe(true);
    expect(
      startsWith(
        queryKeys.listings.byIds([IDS.listing]),
        queryKeys.listings.byIdsAll(),
      ),
    ).toBe(true);
    expect(
      startsWith(queryKeys.listings.cities(), queryKeys.listings.all()),
    ).toBe(true);
    expect(
      startsWith(
        queryKeys.messages.thread(IDS.listing, IDS.other),
        queryKeys.messages.threads(),
      ),
    ).toBe(true);
    expect(
      startsWith(queryKeys.admin.userSearch("iv"), queryKeys.admin.usersAll()),
    ).toBe(true);
    expect(startsWith(queryKeys.admin.users(), queryKeys.admin.all())).toBe(
      true,
    );
    expect(startsWith(queryKeys.auth.me(), queryKeys.auth.all())).toBe(true);
    expect(
      startsWith(queryKeys.favorites.ids(), queryKeys.favorites.all()),
    ).toBe(true);
    expect(
      startsWith(queryKeys.users.detail(IDS.me), queryKeys.users.all()),
    ).toBe(true);
    expect(
      startsWith(queryKeys.messages.unread(), queryKeys.messages.all()),
    ).toBe(true);
  });

  it("normalises equal filters to equal keys", () => {
    const a = queryKeys.listings.feed({
      sort: "newest",
      city: " Sofia ",
      q: "  road  bike ",
      category: 3,
      min: Number.NaN,
      max: null,
    });
    const b = queryKeys.listings.feed({
      category: 3,
      q: "road  bike",
      city: "Sofia",
    });
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(normalizeFilters({ q: "50% (off), now", min: 0, max: 100 })).toEqual(
      { q: "50   off   now", min: 0, max: 100, sort: "newest" },
    );
    expect(
      Object.keys(normalizeFilters({ max: 5, q: "x", sort: "oldest" })),
    ).toEqual(["q", "max", "sort"]);
    expect(normalizeFilters()).toEqual({ sort: "newest" });
  });

  it("recognises the default feed", () => {
    expect(isDefaultFeed(normalizeFilters({}))).toBe(true);
    expect(isDefaultFeed(normalizeFilters({ q: " " }))).toBe(true);
    expect(isDefaultFeed(normalizeFilters({ sort: "oldest" }))).toBe(false);
    expect(isDefaultFeed(normalizeFilters({ city: "Sofia" }))).toBe(false);
  });

  it("lists exactly the queueable mutation keys", () => {
    expect(QUEUEABLE_MUTATION_KEYS).toEqual([
      ["favorites", "toggle"],
      ["messages", "markRead"],
      ["admin", "markSeen"],
    ]);
    expect(isQueueableMutationKey(mutationKeys.favorites.toggle())).toBe(true);
    expect(isQueueableMutationKey(mutationKeys.messages.send())).toBe(false);
    expect(isQueueableMutationKey(["favorites"])).toBe(false);
    expect(isQueueableMutationKey(undefined)).toBe(false);
  });
});

describe("query client defaults and retries", () => {
  it("follows the data-flow defaults", () => {
    const defaults = createQueryClientDefaults();
    expect(defaults.queries?.staleTime).toBe(30_000);
    expect(defaults.queries?.gcTime).toBe(600_000);
    expect(defaults.queries?.networkMode).toBe("online");
    expect(defaults.mutations?.retry).toBe(0);
    expect(defaults.mutations?.networkMode).toBe("always");
    expect(STALE_TIMES.categories).toBe(86_400_000);
    expect(STALE_TIMES.conversations).toBe(0);
  });

  it("retries transient query failures up to three times", () => {
    const network = new ApiError({ kind: "network", route: "GET /x" });
    const badGateway = new ApiError({ kind: "http", route: "x", status: 502 });
    const badRequest = new ApiError({ kind: "http", route: "x", status: 400 });
    const contract = new ApiError({
      kind: "contract",
      route: "x",
      status: 200,
    });
    expect(queryRetry(0, network)).toBe(true);
    expect(queryRetry(2, network)).toBe(true);
    expect(queryRetry(3, network)).toBe(false);
    expect(queryRetry(0, badGateway)).toBe(true);
    expect(queryRetry(0, badRequest)).toBe(false);
    expect(queryRetry(0, contract)).toBe(false);
    expect(queryRetry(0, new Error("x"))).toBe(false);
    expect(isTransientError(new Error("x"))).toBe(false);
  });

  it("retries a 429 once only when the wait is 30 s or less", () => {
    const short = new ApiError({
      kind: "http",
      route: "x",
      status: 429,
      retryAfter: 30,
    });
    const long = new ApiError({
      kind: "http",
      route: "x",
      status: 429,
      retryAfter: 31,
    });
    const unknown = new ApiError({ kind: "http", route: "x", status: 429 });
    expect(queryRetry(0, short)).toBe(true);
    expect(queryRetry(1, short)).toBe(false);
    expect(queryRetry(0, long)).toBe(false);
    expect(queryRetry(0, unknown)).toBe(false);
    expect(queryRetryDelay(0, short)).toBeGreaterThanOrEqual(30_000);
  });

  it("uses full-jitter delays capped at 30 s", () => {
    expect(fullJitterDelay(0, { random: () => 0.999 })).toBe(999);
    expect(fullJitterDelay(10, { random: () => 0.999 })).toBe(29_970);
    expect(fullJitterDelay(-1, { random: () => 0.5 })).toBe(500);
    const delay = queryRetryDelay(2, new Error("x"));
    expect(delay).toBeGreaterThanOrEqual(0);
    expect(delay).toBeLessThan(4000);
  });

  it("retries idempotent writes once on timeout only", () => {
    const timeout = new ApiError({ kind: "timeout", route: "x" });
    const network = new ApiError({ kind: "network", route: "x" });
    expect(retryOnceOnTimeout(0, timeout)).toBe(true);
    expect(retryOnceOnTimeout(1, timeout)).toBe(false);
    expect(retryOnceOnTimeout(0, network)).toBe(false);
  });
});
