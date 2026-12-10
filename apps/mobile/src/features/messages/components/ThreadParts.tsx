import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import { Icon, Skeleton, SkeletonGroup, SkeletonList, Text } from "@/ui";
import { copy } from "../copy";

export function DaySeparator({ label }: { label: string }) {
  return (
    <View className="items-center pt-4 pb-1">
      <Text
        variant="caption1"
        tone="secondary"
        weight="semibold"
        accessibilityRole="header"
        className="rounded-full bg-fill px-3 py-1"
      >
        {label}
      </Text>
    </View>
  );
}

export function ReconnectingIndicator() {
  return (
    <View
      testID="reconnecting-indicator"
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={copy.reconnecting}
      className="flex-row items-center justify-center gap-1.5 py-1"
    >
      <Icon name="refresh" size={12} color="labelSecondary" />
      <Text variant="caption1" tone="secondary">
        {copy.reconnecting}
      </Text>
    </View>
  );
}

export type ListingContextCardProps = {
  title: string;
  priceText: string | null;
  imageUrl: string | null;
  onPress?: () => void;
};

const THUMB = 40;

export function ListingContextCard({
  title,
  priceText,
  imageUrl,
  onPress,
}: ListingContextCardProps) {
  const label = priceText ? `${title}, ${priceText}` : title;
  return (
    <Pressable
      testID="listing-context-card"
      accessibilityRole={onPress ? "link" : "text"}
      accessibilityLabel={label}
      accessibilityHint={onPress ? copy.viewListing : undefined}
      disabled={!onPress}
      onPress={onPress}
      className="mx-4 my-2 min-h-14 flex-row items-center gap-3 rounded-lg border border-separator bg-surface px-3 py-2 active:bg-fill web:hover:bg-fill web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-tint"
    >
      <View
        aria-hidden
        className="items-center justify-center overflow-hidden rounded-sm bg-fill"
        style={{ width: THUMB, height: THUMB }}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={{ width: THUMB, height: THUMB }}
            contentFit="cover"
            cachePolicy="memory-disk"
            accessible={false}
            alt=""
          />
        ) : (
          <Icon name="box" size={18} color="labelTertiary" />
        )}
      </View>
      <View className="flex-1">
        <Text variant="subheadline" weight="semibold" numberOfLines={1}>
          {title}
        </Text>
        {priceText ? (
          <Text variant="subheadline" tone="tint" weight="semibold">
            {priceText}
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <Icon name="chevron.right" size={16} color="labelTertiary" />
      ) : null}
    </Pressable>
  );
}

export function ThreadSkeleton() {
  return (
    <SkeletonGroup className="flex-1 justify-end gap-3 px-4 py-4">
      <Skeleton height={40} width="55%" className="rounded-2xl" />
      <Skeleton height={56} width="65%" className="self-end rounded-2xl" />
      <Skeleton height={40} width="45%" className="rounded-2xl" />
      <Skeleton height={40} width="50%" className="self-end rounded-2xl" />
    </SkeletonGroup>
  );
}

export function InboxSkeleton() {
  return <SkeletonList rows={6} avatar />;
}
