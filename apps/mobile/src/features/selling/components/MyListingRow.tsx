import {
  formatAbsoluteDate,
  formatPrice,
  type ListingSummary,
} from "@marketplace/shared";
import { Image } from "expo-image";
import { memo, useMemo } from "react";
import { ActivityIndicator, View } from "react-native";
import { useColorTokens } from "@/theme";
import {
  contextMenuProps,
  continuousCorners,
  deviceLocale,
  Icon,
  type MenuAction,
  MoreButton,
  PressableScale,
  Text,
} from "@/ui";
import { sellCopy } from "../model/copy";

export type MyListingRowProps = {
  listing: ListingSummary;
  actions: readonly MenuAction[];
  deleting: boolean;
  onOpen: (id: string) => void;
};

export function coverUrl(listing: ListingSummary): string | null {
  const sorted = [...listing.images].sort((a, b) => a.position - b.position);
  return sorted[0]?.url ?? null;
}

export const MyListingRow = memo(function MyListingRow({
  listing,
  actions,
  deleting,
  onOpen,
}: MyListingRowProps) {
  const tokens = useColorTokens();
  const locale = deviceLocale();
  const price = formatPrice(listing.price, locale);
  const date = formatAbsoluteDate(listing.created_at, locale);
  const cover = useMemo(() => coverUrl(listing), [listing]);
  return (
    <View
      className="flex-row items-center gap-2 bg-surface pr-1"
      testID={`my-listing-${listing.id}`}
    >
      <PressableScale
        {...contextMenuProps(actions, listing.title)}
        onPress={() => onOpen(listing.id)}
        disabled={deleting}
        haptic="none"
        scaleTo={0.99}
        accessibilityRole="button"
        className="min-h-20 flex-1 flex-row items-center gap-3 py-2.5 pl-3 hover:bg-fill active:bg-fill"
      >
        <View
          className="h-16 w-16 overflow-hidden rounded-md bg-skeleton"
          style={continuousCorners}
          aria-hidden
        >
          {cover ? (
            <Image
              source={{ uri: cover }}
              contentFit="cover"
              style={{ width: "100%", height: "100%" }}
              accessible={false}
              alt=""
            />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Icon name="photo" size={22} color="labelTertiary" />
            </View>
          )}
        </View>
        <View className="flex-1 gap-0.5">
          <Text numberOfLines={2}>{listing.title}</Text>
          <Text
            variant="headline"
            family="display"
            weight="bold"
            numberOfLines={1}
          >
            {price}
          </Text>
          <Text variant="footnote" tone="secondary">
            {sellCopy.listedOn(date)}
          </Text>
        </View>
      </PressableScale>
      {deleting ? (
        <View className="h-11 w-11 items-center justify-center">
          <ActivityIndicator color={tokens.labelSecondary} />
        </View>
      ) : (
        <MoreButton
          actions={actions}
          title={listing.title}
          size={44}
          accessibilityLabel={`More actions for ${listing.title}`}
        />
      )}
    </View>
  );
});
