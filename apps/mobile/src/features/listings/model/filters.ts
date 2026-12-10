import type { FeedFilters } from "@marketplace/api-client/query";
import {
  type Category,
  DEFAULT_LISTING_SORT,
  formatPrice,
  LISTING_SORT_OPTIONS,
  LISTING_SORTS,
  type ListingSort,
} from "@marketplace/shared";
import { listingsCopy } from "./copy";

export type BrowseParams = {
  q?: string;
  category?: string;
  city?: string;
  min?: string;
  max?: string;
  sort?: string;
};

export type PanelFilters = {
  category: number | null;
  city: string | null;
  min: number | null;
  max: number | null;
  sort: ListingSort;
};

type RawParam = string | string[] | undefined;

function single(value: RawParam): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

export function parsePrice(text: string | undefined | null): number | null {
  if (!text) return null;
  const normalized = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function parseCategory(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  return Number(value);
}

function parseSort(value: string | undefined): ListingSort {
  return LISTING_SORTS.find((sort) => sort === value) ?? DEFAULT_LISTING_SORT;
}

export function readBrowseParams(
  params: Record<string, RawParam>,
): { q: string } & PanelFilters {
  return {
    q: single(params.q) ?? "",
    category: parseCategory(single(params.category)),
    city: single(params.city) ?? null,
    min: parsePrice(single(params.min)),
    max: parsePrice(single(params.max)),
    sort: parseSort(single(params.sort)),
  };
}

export function toFeedFilters(
  state: { q: string } & PanelFilters,
): FeedFilters {
  return {
    q: state.q,
    category: state.category,
    city: state.city,
    min: state.min,
    max: state.max,
    sort: state.sort,
  };
}

export function toBrowseParams(
  state: { q: string } & PanelFilters,
): BrowseParams {
  return {
    q: state.q.trim() || undefined,
    category: state.category === null ? undefined : String(state.category),
    city: state.city ?? undefined,
    min: state.min === null ? undefined : String(state.min),
    max: state.max === null ? undefined : String(state.max),
    sort: state.sort === DEFAULT_LISTING_SORT ? undefined : state.sort,
  };
}

export const emptyPanel: PanelFilters = {
  category: null,
  city: null,
  min: null,
  max: null,
  sort: DEFAULT_LISTING_SORT,
};

export function isMinAboveMax(panel: Pick<PanelFilters, "min" | "max">) {
  return panel.min !== null && panel.max !== null && panel.min > panel.max;
}

export function sortLabel(sort: ListingSort): string {
  return (
    LISTING_SORT_OPTIONS.find((option) => option.value === sort)
      ?.defaultLabel ?? sort
  );
}

export type ActiveFilterKey = "category" | "city" | "price" | "sort";

export type ActiveFilter = { key: ActiveFilterKey; label: string };

export function activeFilters(
  panel: PanelFilters,
  categories: readonly Category[] | undefined,
  locale: string,
): ActiveFilter[] {
  const result: ActiveFilter[] = [];
  if (panel.category !== null) {
    const name = categories?.find((item) => item.id === panel.category)?.name;
    result.push({
      key: "category",
      label: name ?? listingsCopy.category,
    });
  }
  if (panel.city) result.push({ key: "city", label: panel.city });
  if (panel.min !== null || panel.max !== null) {
    const min = panel.min === null ? null : formatPrice(panel.min, locale);
    const max = panel.max === null ? null : formatPrice(panel.max, locale);
    result.push({
      key: "price",
      label:
        min && max
          ? listingsCopy.priceRange(min, max)
          : min
            ? listingsCopy.priceFrom(min)
            : listingsCopy.priceUpTo(max ?? ""),
    });
  }
  if (panel.sort !== DEFAULT_LISTING_SORT) {
    result.push({ key: "sort", label: sortLabel(panel.sort) });
  }
  return result;
}

export function withoutFilter(
  panel: PanelFilters,
  key: ActiveFilterKey,
): PanelFilters {
  switch (key) {
    case "category":
      return { ...panel, category: null };
    case "city":
      return { ...panel, city: null };
    case "price":
      return { ...panel, min: null, max: null };
    case "sort":
      return { ...panel, sort: DEFAULT_LISTING_SORT };
  }
}

export function panelOf(state: PanelFilters): PanelFilters {
  return {
    category: state.category,
    city: state.city,
    min: state.min,
    max: state.max,
    sort: state.sort,
  };
}
