import {
  type AdminUserFilter,
  DEFAULT_LISTING_SORT,
  type ListingSort,
  sanitizeSearchQuery,
} from "@marketplace/shared";

export interface FeedFilters {
  q?: string | null;
  category?: number | null;
  city?: string | null;
  min?: number | null;
  max?: number | null;
  sort?: ListingSort | null;
}

export interface NormalizedFeedFilters {
  q?: string;
  category?: number;
  city?: string;
  min?: number;
  max?: number;
  sort: ListingSort;
}

function finiteOrUndefined(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

export function normalizeFilters(
  filters: FeedFilters = {},
): NormalizedFeedFilters {
  const q = sanitizeSearchQuery(filters.q ?? "");
  const category = finiteOrUndefined(filters.category);
  const city = (filters.city ?? "").trim();
  const min = finiteOrUndefined(filters.min);
  const max = finiteOrUndefined(filters.max);
  return {
    ...(q.length > 0 ? { q } : {}),
    ...(category !== undefined ? { category } : {}),
    ...(city.length > 0 ? { city } : {}),
    ...(min !== undefined ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
    sort: filters.sort ?? DEFAULT_LISTING_SORT,
  };
}

export function isDefaultFeed(filters: NormalizedFeedFilters): boolean {
  return (
    Object.keys(filters).length === 1 && filters.sort === DEFAULT_LISTING_SORT
  );
}

export type FeedPagination = "offset" | "cursor";

export type AdminReportKind = "listing" | "user";

export const queryKeys = {
  config: () => ["config"] as const,
  auth: {
    all: () => ["auth"] as const,
    me: () => ["auth", "me"] as const,
  },
  categories: () => ["categories"] as const,
  listings: {
    all: () => ["listings"] as const,
    cities: () => ["listings", "cities"] as const,
    feeds: () => ["listings", "feed"] as const,
    feed: (filters: FeedFilters = {}, pagination: FeedPagination = "offset") =>
      ["listings", "feed", normalizeFilters(filters), pagination] as const,
    details: () => ["listings", "detail"] as const,
    detail: (id: string) => ["listings", "detail", id] as const,
    byUsers: () => ["listings", "byUser"] as const,
    byUser: (userId: string) => ["listings", "byUser", userId] as const,
    byIdsAll: () => ["listings", "byIds"] as const,
    byIds: (ids: readonly string[]) => ["listings", "byIds", [...ids]] as const,
  },
  favorites: {
    all: () => ["favorites"] as const,
    ids: () => ["favorites", "ids"] as const,
  },
  users: {
    all: () => ["users"] as const,
    detail: (id: string) => ["users", "detail", id] as const,
  },
  messages: {
    all: () => ["messages"] as const,
    conversations: () => ["messages", "conversations"] as const,
    unread: () => ["messages", "unread"] as const,
    threads: () => ["messages", "thread"] as const,
    thread: (listingId: string, otherId: string) =>
      ["messages", "thread", listingId, otherId] as const,
  },
  blocks: () => ["blocks"] as const,
  admin: {
    all: () => ["admin"] as const,
    reports: () => ["admin", "reports"] as const,
    report: (listingId: string) => ["admin", "reports", listingId] as const,
    userReports: () => ["admin", "userReports"] as const,
    userReport: (userId: string) => ["admin", "userReports", userId] as const,
    messageReports: () => ["admin", "messageReports"] as const,
    messageReport: (reportId: string) =>
      ["admin", "messageReports", reportId] as const,
    usersAll: () => ["admin", "users"] as const,
    users: (filter: AdminUserFilter = "all") =>
      ["admin", "users", filter] as const,
    userSearch: (q: string, filter: AdminUserFilter = "all") =>
      ["admin", "users", "search", q.trim(), filter] as const,
  },
} as const;

export const mutationKeys = {
  auth: {
    login: () => ["auth", "login"] as const,
    google: () => ["auth", "google"] as const,
    register: () => ["auth", "register"] as const,
    verifyEmail: () => ["auth", "verifyEmail"] as const,
    logout: () => ["auth", "logout"] as const,
  },
  favorites: { toggle: () => ["favorites", "toggle"] as const },
  listings: {
    create: () => ["listings", "create"] as const,
    update: () => ["listings", "update"] as const,
    delete: () => ["listings", "delete"] as const,
    report: () => ["listings", "report"] as const,
  },
  users: {
    updateProfile: () => ["users", "updateProfile"] as const,
    deleteAccount: () => ["users", "deleteAccount"] as const,
    report: () => ["users", "report"] as const,
  },
  messages: {
    send: () => ["messages", "send"] as const,
    markRead: () => ["messages", "markRead"] as const,
    deleteThread: () => ["messages", "deleteThread"] as const,
  },
  blocks: {
    block: () => ["blocks", "block"] as const,
    unblock: () => ["blocks", "unblock"] as const,
  },
  messageReports: {
    create: () => ["messageReports", "create"] as const,
  },
  admin: {
    markSeen: () => ["admin", "markSeen"] as const,
    dismiss: () => ["admin", "dismiss"] as const,
    markMessageReportSeen: () => ["admin", "markMessageReportSeen"] as const,
    dismissMessageReport: () => ["admin", "dismissMessageReport"] as const,
    setUserRole: () => ["admin", "setUserRole"] as const,
  },
} as const;

export const QUEUEABLE_MUTATION_KEYS = [
  mutationKeys.favorites.toggle(),
  mutationKeys.messages.markRead(),
  mutationKeys.admin.markSeen(),
] as const;

export function isQueueableMutationKey(
  key: readonly unknown[] | undefined,
): boolean {
  if (!key) return false;
  return QUEUEABLE_MUTATION_KEYS.some(
    (queueable) =>
      queueable.length === key.length &&
      queueable.every((part, index) => part === key[index]),
  );
}
