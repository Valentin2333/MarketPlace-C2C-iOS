import { Image } from "expo-image";
import { memo, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { durations } from "@/theme";
import { type BadgeTone, PhotoBadge } from "./Badge";
import { contextMenuProps, type MenuAction } from "./ContextMenu";
import { continuousCorners, cx, placeholderKeys } from "./cx";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";
import { Skeleton, SkeletonGroup } from "./Skeleton";
import { Text } from "./Text";

export type ListingCardProps = {
  title: string;
  priceText: string;
  city?: string | null;
  imageUrl?: string | null;
  onPress?: () => void;
  accessory?: ReactNode;
  menuActions?: readonly MenuAction[];
  accessibilityHint?: string;
  badgeLabel?: string;
  badgeTone?: BadgeTone;
  className?: string;
  testID?: string;
};

export function listingCardLabel(
  title: string,
  priceText: string,
  city?: string | null,
  badgeLabel?: string,
): string {
  return [title, priceText, city, badgeLabel].filter(Boolean).join(", ");
}

function ListingCardView({
  title,
  priceText,
  city,
  imageUrl,
  onPress,
  accessory,
  menuActions,
  accessibilityHint = "Opens the listing",
  badgeLabel,
  badgeTone = "tint",
  className,
  testID,
}: ListingCardProps) {
  return (
    <View className={cx("flex-1", className)}>
      <PressableScale
        testID={testID}
        haptic="none"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={
          Platform.OS === "web"
            ? undefined
            : listingCardLabel(title, priceText, city, badgeLabel)
        }
        accessibilityHint={accessibilityHint}
        {...contextMenuProps(menuActions, title)}
        className="group gap-2 rounded-lg"
      >
        <View
          className="aspect-square w-full overflow-hidden rounded-lg bg-skeleton transition-opacity group-hover:opacity-[0.92]"
          style={continuousCorners}
          accessibilityIgnoresInvertColors
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={imageUrl}
              transition={Platform.OS === "web" ? 0 : durations.fast}
              alt=""
              accessibilityLabel=""
              accessible={false}
            />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Icon name="photo" size={32} color="labelTertiary" />
            </View>
          )}
          <View
            pointerEvents="none"
            className="absolute inset-0 rounded-lg border border-separator"
            style={continuousCorners}
          />
          {badgeLabel ? (
            <View className="absolute top-2 left-2">
              <PhotoBadge label={badgeLabel} tone={badgeTone} />
            </View>
          ) : null}
        </View>
        <View className="gap-0.5">
          <Text variant="title3" weight="bold" numberOfLines={1}>
            {priceText}
          </Text>
          <Text variant="subheadline" numberOfLines={2}>
            {title}
          </Text>
          {city ? (
            <View className="flex-row items-center gap-1">
              <Icon name="location" size={12} color="labelSecondary" />
              <Text
                variant="footnote"
                tone="secondary"
                numberOfLines={1}
                className="shrink"
              >
                {city}
              </Text>
            </View>
          ) : null}
        </View>
      </PressableScale>
      {accessory ? (
        <View className="absolute top-2 right-2">{accessory}</View>
      ) : null}
    </View>
  );
}

export const ListingCard = memo(ListingCardView);

export function ListingCardSkeleton() {
  return (
    <View className="flex-1 gap-2">
      <Skeleton
        height={undefined}
        className="aspect-square w-full rounded-lg"
      />
      <View className="gap-1.5">
        <Skeleton height={20} width="50%" />
        <Skeleton height={14} width="85%" />
        <Skeleton height={12} width="40%" />
      </View>
    </View>
  );
}

export type ListingGridSkeletonProps = { count?: number; columns?: number };

export function ListingGridSkeleton({
  count = 6,
  columns = 2,
}: ListingGridSkeletonProps) {
  const rows = Math.ceil(count / columns);
  return (
    <SkeletonGroup className="gap-5 p-4">
      {placeholderKeys(rows, "row").map((rowKey) => (
        <View key={rowKey} className="flex-row gap-3">
          {placeholderKeys(columns, rowKey).map((key) => (
            <ListingCardSkeleton key={key} />
          ))}
        </View>
      ))}
    </SkeletonGroup>
  );
}
