import { useCategories, useCities } from "@marketplace/api-client/query";
import { LISTING_SORT_OPTIONS } from "@marketplace/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ReactNode, useCallback, useState } from "react";
import { View } from "react-native";
import {
  Button,
  FilterChip,
  SheetScreen,
  Skeleton,
  Text,
  TextField,
} from "@/ui";
import { listingsCopy } from "../model/copy";
import {
  emptyPanel,
  isMinAboveMax,
  type PanelFilters,
  panelOf,
  parsePrice,
  readBrowseParams,
} from "../model/filters";
import { submitFilters } from "../model/filtersHandoff";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function ChipSkeletons() {
  return (
    <View className="flex-row flex-wrap gap-2">
      <Skeleton width={56} height={32} className="rounded-full" />
      <Skeleton width={96} height={32} className="rounded-full" />
      <Skeleton width={72} height={32} className="rounded-full" />
    </View>
  );
}

function FacetError({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="flex-row items-center gap-2">
      <Text variant="subheadline" tone="secondary">
        {listingsCopy.filtersFailed}
      </Text>
      <Button
        label={listingsCopy.retry}
        variant="plain"
        size="small"
        onPress={onRetry}
      />
    </View>
  );
}

function priceInput(value: number | null): string {
  return value === null ? "" : String(value);
}

export function FiltersScreen() {
  const router = useRouter();
  const initial = panelOf(readBrowseParams(useLocalSearchParams()));
  const [draft, setDraft] = useState<PanelFilters>(initial);
  const [minText, setMinText] = useState(priceInput(initial.min));
  const [maxText, setMaxText] = useState(priceInput(initial.max));
  const categories = useCategories();
  const cities = useCities();

  const dismiss = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/listings");
  }, [router]);

  const priced = {
    ...draft,
    min: parsePrice(minText),
    max: parsePrice(maxText),
  };
  const invalid = isMinAboveMax(priced);

  const apply = () => {
    if (invalid) return;
    submitFilters(priced);
    dismiss();
  };

  const reset = () => {
    setDraft(emptyPanel);
    setMinText("");
    setMaxText("");
  };

  const update = (patch: Partial<PanelFilters>) =>
    setDraft((current) => ({ ...current, ...patch }));

  return (
    <SheetScreen
      title={listingsCopy.filters}
      onDismiss={dismiss}
      trailing={
        <Button
          testID="filters-apply"
          label={listingsCopy.apply}
          size="small"
          disabled={invalid}
          onPress={apply}
        />
      }
    >
      <Section title={listingsCopy.category}>
        {categories.isPending ? (
          <ChipSkeletons />
        ) : categories.isError && !categories.data ? (
          <FacetError onRetry={() => categories.refetch()} />
        ) : (
          <View className="flex-row flex-wrap gap-2">
            <FilterChip
              label={listingsCopy.allCategories}
              accessibilityLabel="All categories"
              selected={draft.category === null}
              onToggle={() => update({ category: null })}
            />
            {(categories.data ?? []).map((category) => (
              <FilterChip
                key={category.id}
                label={category.name}
                selected={draft.category === category.id}
                onToggle={(selected) =>
                  update({ category: selected ? category.id : null })
                }
              />
            ))}
          </View>
        )}
      </Section>
      {cities.isPending ? (
        <Section title={listingsCopy.city}>
          <ChipSkeletons />
        </Section>
      ) : cities.isError && !cities.data ? (
        <Section title={listingsCopy.city}>
          <FacetError onRetry={() => cities.refetch()} />
        </Section>
      ) : (cities.data ?? []).length > 0 ? (
        <Section title={listingsCopy.city}>
          <View className="flex-row flex-wrap gap-2">
            <FilterChip
              label={listingsCopy.allCities}
              accessibilityLabel="All cities"
              selected={draft.city === null}
              onToggle={() => update({ city: null })}
            />
            {(cities.data ?? []).map((city) => (
              <FilterChip
                key={city}
                label={city}
                selected={draft.city === city}
                onToggle={(selected) =>
                  update({ city: selected ? city : null })
                }
              />
            ))}
          </View>
        </Section>
      ) : null}
      <Section title={listingsCopy.price}>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <TextField
              testID="filters-min"
              label={listingsCopy.minLabel}
              value={minText}
              onChangeText={setMinText}
              keyboardType="decimal-pad"
              inputMode="decimal"
            />
          </View>
          <View className="flex-1">
            <TextField
              testID="filters-max"
              label={listingsCopy.maxLabel}
              value={maxText}
              onChangeText={setMaxText}
              keyboardType="decimal-pad"
              inputMode="decimal"
            />
          </View>
        </View>
        {invalid ? (
          <Text
            variant="footnote"
            tone="danger"
            accessibilityLiveRegion="polite"
          >
            {listingsCopy.minMax}
          </Text>
        ) : null}
      </Section>
      <Section title={listingsCopy.sort}>
        <View className="flex-row flex-wrap gap-2">
          {LISTING_SORT_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.defaultLabel}
              selected={draft.sort === option.value}
              onToggle={() => update({ sort: option.value })}
            />
          ))}
        </View>
      </Section>
      <Button
        testID="filters-reset"
        label={listingsCopy.reset}
        variant="tinted"
        fullWidth
        onPress={reset}
        className="mt-2"
      />
    </SheetScreen>
  );
}
