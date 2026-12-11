import type { Category } from "@marketplace/shared";
import { ScrollView, View } from "react-native";
import {
  Button,
  Chip,
  EmptyState,
  FilterChip,
  SearchField,
  Skeleton,
  Text,
} from "@/ui";
import { listingsCopy } from "../model/copy";
import type { ActiveFilter, ActiveFilterKey } from "../model/filters";

export type BrowseHeaderProps = {
  search: string;
  onSearchChange: (text: string) => void;
  categories: readonly Category[] | undefined;
  categoriesLoading: boolean;
  selectedCategory: number | null;
  onSelectCategory: (id: number | null) => void;
  active: readonly ActiveFilter[];
  onRemoveFilter: (key: ActiveFilterKey) => void;
  onClearAll: () => void;
  total: number | null;
  empty: "none" | "empty" | "noResults";
};

export function BrowseHeader({
  search,
  onSearchChange,
  categories,
  categoriesLoading,
  selectedCategory,
  onSelectCategory,
  active,
  onRemoveFilter,
  onClearAll,
  total,
  empty,
}: BrowseHeaderProps) {
  const hasQuery = search.trim().length > 0 || active.length > 0;
  return (
    <View className="gap-3 px-1.5 pb-4">
      <SearchField
        value={search}
        onChangeText={onSearchChange}
        placeholder={listingsCopy.searchPlaceholder}
        accessibilityLabel={listingsCopy.searchLabel}
        testID="browse-search"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={listingsCopy.categoryChips}
        style={{ flexGrow: 0, flexShrink: 0 }}
        className="-mx-4"
        contentContainerClassName="items-center gap-2 px-4 py-1"
      >
        {categoriesLoading && !categories ? (
          <>
            <Skeleton width={64} height={32} className="rounded-full" />
            <Skeleton width={96} height={32} className="rounded-full" />
            <Skeleton width={80} height={32} className="rounded-full" />
          </>
        ) : (
          <>
            <FilterChip
              label={listingsCopy.allCategories}
              selected={selectedCategory === null}
              onToggle={() => onSelectCategory(null)}
              accessibilityLabel="All categories"
            />
            {(categories ?? []).map((category) => (
              <FilterChip
                key={category.id}
                label={category.name}
                selected={selectedCategory === category.id}
                onToggle={(selected) =>
                  onSelectCategory(selected ? category.id : null)
                }
              />
            ))}
          </>
        )}
      </ScrollView>
      {active.length > 0 ? (
        <View className="flex-row flex-wrap items-center gap-2">
          {active.map((filter) => (
            <Chip
              key={filter.key}
              label={filter.label}
              removeLabel={listingsCopy.removeFilter(filter.label)}
              onRemove={() => onRemoveFilter(filter.key)}
            />
          ))}
          <Button
            label={listingsCopy.clearAll}
            variant="plain"
            size="small"
            onPress={onClearAll}
          />
        </View>
      ) : null}
      {total !== null && empty === "none" ? (
        <Text
          variant="subheadline"
          tone="secondary"
          testID="browse-count"
          accessibilityLiveRegion="polite"
        >
          {listingsCopy.count(total)}
        </Text>
      ) : null}
      {empty === "empty" ? (
        <EmptyState
          testID="browse-empty"
          icon="box"
          title={listingsCopy.empty}
          body={listingsCopy.emptyBody}
        />
      ) : null}
      {empty === "noResults" ? (
        <EmptyState
          testID="browse-no-results"
          icon="search"
          title={listingsCopy.noResults}
          body={listingsCopy.noResultsBody}
          action={
            hasQuery
              ? {
                  label: listingsCopy.clearFilters,
                  variant: "tinted",
                  onPress: onClearAll,
                }
              : undefined
          }
        />
      ) : null}
    </View>
  );
}
