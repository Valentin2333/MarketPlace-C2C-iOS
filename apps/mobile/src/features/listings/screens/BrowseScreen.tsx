import { useCategories } from "@marketplace/api-client/query";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { View } from "react-native";
import { useNewListingsAvailable } from "@/data";
import { useIsOnline } from "@/features/favorites";
import {
  BrandTitle,
  deviceLocale,
  ListingGrid,
  ListingGridLoading,
  QueryState,
} from "@/ui";
import { BrowseHeader } from "../components/BrowseHeader";
import { FiltersButton } from "../components/FiltersButton";
import { NewListingsPill } from "../components/NewListingsPill";
import { listingKey, useBrowseCards } from "../hooks/useBrowseCards";
import {
  SEARCH_DEBOUNCE_MS,
  useDebouncedValue,
} from "../hooks/useDebouncedValue";
import { useFeed } from "../hooks/useFeed";
import { listingsCopy } from "../model/copy";
import {
  type ActiveFilterKey,
  activeFilters,
  emptyPanel,
  type PanelFilters,
  panelOf,
  readBrowseParams,
  toBrowseParams,
  toFeedFilters,
  withoutFilter,
} from "../model/filters";
import { consumeFilters, useSubmittedFilters } from "../model/filtersHandoff";

export function BrowseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const state = readBrowseParams(params);
  const panel = panelOf(state);
  const online = useIsOnline();
  const [search, setSearch] = useState(state.q);
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [gridKey, setGridKey] = useState(0);
  const categories = useCategories();
  const newListings = useNewListingsAvailable();

  const appliedQ = useRef(state.q);
  const applyParams = useCallback(
    (next: { q: string } & PanelFilters) => {
      appliedQ.current = next.q;
      router.setParams(toBrowseParams(next));
    },
    [router],
  );

  const syncSearch = useEffectEvent((q: string) => {
    if (q.trim() === appliedQ.current.trim()) return;
    appliedQ.current = q;
    setSearch(q);
  });
  useEffect(() => {
    syncSearch(state.q);
  }, [state.q]);

  const applySearch = useEffectEvent((q: string) => {
    if (q.trim() === state.q.trim()) return;
    applyParams({ ...panelOf(state), q });
  });
  useEffect(() => {
    applySearch(debouncedSearch);
  }, [debouncedSearch]);

  const submitted = useSubmittedFilters();
  useEffect(() => {
    if (!submitted) return;
    const next = consumeFilters();
    if (next) applyParams({ ...next, q: search });
  }, [submitted, applyParams, search]);

  const { query, refresh } = useFeed(toFeedFilters({ ...panel, q: state.q }));
  const locale = deviceLocale();
  const active = useMemo(
    () => activeFilters(panel, categories.data, locale),
    [panel, categories.data, locale],
  );

  const renderItem = useBrowseCards();
  const clearNewListings = newListings.clear;
  const onRefresh = useCallback(async () => {
    if (await refresh()) clearNewListings();
  }, [refresh, clearNewListings]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const onRemoveFilter = (key: ActiveFilterKey) =>
    applyParams({ ...withoutFilter(panel, key), q: search });
  const onClearAll = () => {
    setSearch("");
    applyParams({ ...emptyPanel, q: "" });
  };
  const onSelectCategory = (category: number | null) =>
    applyParams({ ...panel, category, q: search });
  const openFilters = () =>
    router.push({
      pathname: "/listings/filters",
      params: toBrowseParams(state),
    });
  const onNewListings = () => {
    setGridKey((key) => key + 1);
    onRefresh();
  };

  const filtered = state.q.length > 0 || active.length > 0;

  return (
    <View className="flex-1 bg-bg" testID="browse-screen">
      <Stack.Screen
        options={{
          title: listingsCopy.browseTitle,
          headerTitle: () => <BrandTitle />,
          headerTitleAlign: "center",
          headerLargeTitleEnabled: false,
          headerRight: () => (
            <FiltersButton active={active.length} onPress={openFilters} />
          ),
        }}
      />
      <QueryState
        query={query}
        offline={!online}
        loading={<ListingGridLoading />}
      >
        {(data) => {
          const total = data.pages[0]?.total ?? data.listings.length;
          const empty =
            data.listings.length > 0
              ? "none"
              : filtered
                ? "noResults"
                : "empty";
          return (
            <ListingGrid
              key={gridKey}
              testID="browse-grid"
              data={data.listings}
              keyExtractor={listingKey}
              renderItem={renderItem}
              onEndReached={onEndReached}
              loadingMore={isFetchingNextPage}
              loadMoreError={query.isFetchNextPageError}
              onRetryLoadMore={onEndReached}
              onRefresh={onRefresh}
              header={
                <BrowseHeader
                  search={search}
                  onSearchChange={setSearch}
                  categories={categories.data}
                  categoriesLoading={categories.isPending}
                  selectedCategory={panel.category}
                  onSelectCategory={onSelectCategory}
                  active={active}
                  onRemoveFilter={onRemoveFilter}
                  onClearAll={onClearAll}
                  total={total}
                  empty={empty}
                />
              }
            />
          );
        }}
      </QueryState>
      {newListings.available ? (
        <NewListingsPill onPress={onNewListings} />
      ) : null}
    </View>
  );
}
