import { type ReactElement, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  type ListRenderItem,
  useWindowDimensions,
  View,
} from "react-native";
import { useIsAccessibilitySize } from "@/platform/a11y";
import { useColorTokens, WEB_PHONE_COLUMN } from "@/theme";
import { Button } from "./Button";
import { ListingGridSkeleton } from "./ListingCard";
import { PullToRefresh } from "./PullToRefresh";
import { useBottomBarClearance } from "./Screen";
import { Text } from "./Text";

export function gridColumns(width: number, accessibilitySize: boolean): number {
  if (accessibilitySize) return 1;
  if (width >= 1200) return 5;
  if (width >= 900) return 4;
  if (width >= 600) return 3;
  return 2;
}

function initialWidth(windowWidth: number): number {
  return Math.min(windowWidth, WEB_PHONE_COLUMN);
}

export type ListingGridProps<T> = {
  data: readonly T[];
  keyExtractor: (item: T) => string;
  renderItem: (item: T) => ReactElement;
  onEndReached?: () => void;
  loadingMore?: boolean;
  loadMoreError?: boolean;
  onRetryLoadMore?: () => void;
  loadMoreErrorLabel?: string;
  loadingMoreLabel?: string;
  retryLabel?: string;
  onRefresh?: () => unknown;
  header?: ReactElement;
  columns?: number;
  testID?: string;
};

export function ListingGrid<T>({
  data,
  keyExtractor,
  renderItem,
  onEndReached,
  loadingMore = false,
  loadMoreError = false,
  onRetryLoadMore,
  loadMoreErrorLabel = "Couldn't load more.",
  loadingMoreLabel = "Loading more",
  retryLabel = "Retry",
  onRefresh,
  header,
  columns,
  testID,
}: ListingGridProps<T>) {
  const bottomBarClearance = useBottomBarClearance();
  const tokens = useColorTokens();
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const accessibilitySize = useIsAccessibilitySize();
  const effectiveWidth = measured ?? initialWidth(window.width);
  const numColumns = columns ?? gridColumns(effectiveWidth, accessibilitySize);
  const cellWidth = `${100 / numColumns}%` as const;

  const renderCell: ListRenderItem<T> = ({ item }) => (
    <View className="px-1.5 pb-5" style={{ width: cellWidth }}>
      {renderItem(item)}
    </View>
  );

  const footer = loadMoreError ? (
    <View className="flex-row items-center justify-center gap-2 py-4">
      <Text variant="subheadline" tone="secondary">
        {loadMoreErrorLabel}
      </Text>
      {onRetryLoadMore ? (
        <Button
          label={retryLabel}
          variant="plain"
          size="small"
          onPress={onRetryLoadMore}
        />
      ) : null}
    </View>
  ) : loadingMore ? (
    <View className="items-center py-4">
      <ActivityIndicator
        color={tokens.labelSecondary}
        accessibilityLabel={loadingMoreLabel}
        aria-label={loadingMoreLabel}
      />
    </View>
  ) : null;

  return (
    <View
      className="flex-1"
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
    >
      <FlatList
        testID={testID}
        key={numColumns}
        data={data}
        numColumns={numColumns}
        keyExtractor={keyExtractor}
        renderItem={renderCell}
        onEndReached={loadMoreError ? undefined : onEndReached}
        onEndReachedThreshold={0.6}
        initialNumToRender={12}
        windowSize={7}
        ListHeaderComponent={header}
        ListFooterComponent={footer ?? undefined}
        contentContainerStyle={{
          paddingHorizontal: 10,
          paddingTop: 16,
          paddingBottom: bottomBarClearance,
        }}
        refreshControl={
          onRefresh ? <PullToRefresh onRefresh={onRefresh} /> : undefined
        }
      />
    </View>
  );
}

export type ListingGridLoadingProps = { count?: number };

export function ListingGridLoading({ count = 6 }: ListingGridLoadingProps) {
  const { width } = useWindowDimensions();
  const accessibilitySize = useIsAccessibilitySize();
  return (
    <ListingGridSkeleton
      count={count}
      columns={gridColumns(initialWidth(width), accessibilitySize)}
    />
  );
}
