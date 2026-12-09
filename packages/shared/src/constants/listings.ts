export const PAGE_SIZE = 20;

export const ADMIN_USER_SEARCH_LIMIT = 20;

export const ADMIN_USER_SEARCH_MIN_QUERY_LENGTH = 2;

export const LISTING_SORTS = [
  "newest",
  "oldest",
  "price_asc",
  "price_desc",
] as const;
export type ListingSort = (typeof LISTING_SORTS)[number];

export const DEFAULT_LISTING_SORT: ListingSort = "newest";

export const LISTING_SORT_OPTIONS: readonly {
  value: ListingSort;
  labelKey: string;
  defaultLabel: string;
}[] = [
  { value: "newest", labelKey: "sort.newest", defaultLabel: "Newest" },
  { value: "oldest", labelKey: "sort.oldest", defaultLabel: "Oldest" },
  {
    value: "price_asc",
    labelKey: "sort.priceAsc",
    defaultLabel: "Price: low to high",
  },
  {
    value: "price_desc",
    labelKey: "sort.priceDesc",
    defaultLabel: "Price: high to low",
  },
];

export const ADMIN_USER_FILTERS = ["all", "banned"] as const;
export type AdminUserFilter = (typeof ADMIN_USER_FILTERS)[number];

export function sanitizeSearchQuery(query: string): string {
  return query
    .trim()
    .replace(/[%,()]/g, " ")
    .trim();
}
