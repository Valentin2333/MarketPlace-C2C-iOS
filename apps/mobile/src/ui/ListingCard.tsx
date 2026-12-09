import { formatPrice } from "@marketplace/shared";
import { Image } from "expo-image";
import type { ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { durations, hitSlopFor, springs } from "@/theme";
import { contextMenuProps, type MenuAction } from "./ContextMenu";
import { cx, placeholderKeys } from "./cx";
import { Icon } from "./Icon";
import { deviceLocale } from "./locale";
import { PressableScale } from "./PressableScale";
import { Skeleton, SkeletonGroup } from "./Skeleton";
import { Text } from "./Text";

export type ListingCardProps = {
  title: string;
  price: number | null;
  city?: string | null;
  imageUrl?: string | null;
  locale?: string;
  priceOnRequestLabel?: string;
  onPress?: () => void;
  accessory?: ReactNode;
  menuActions?: readonly MenuAction[];
  accessibilityHint?: string;
  badge?: ReactNode;
  className?: string;
  testID?: string;
};

export function listingCardLabel(
  title: string,
  price: string,
  city?: string | null,
): string {
  return [title, price, city].filter(Boolean).join(", ");
}

export function ListingCard({
  title,
  price,
  city,
  imageUrl,
  locale = deviceLocale(),
  priceOnRequestLabel,
  onPress,
  accessory,
  menuActions,
  accessibilityHint = "Opens the listing",
  badge,
  className,
  testID,
}: ListingCardProps) {
  const priceText = formatPrice(price, locale, priceOnRequestLabel);
  return (
    <View className={cx("flex-1", className)}>
      <PressableScale
        testID={testID}
        haptic="none"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={listingCardLabel(title, priceText, city)}
        accessibilityHint={accessibilityHint}
        {...contextMenuProps(menuActions, title)}
        className="gap-2"
      >
        <View
          className="aspect-square w-full overflow-hidden rounded-lg bg-skeleton"
          accessibilityIgnoresInvertColors
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={imageUrl}
              transition={durations.fast}
              accessible={false}
            />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Icon name="photo" size={32} color="labelTertiary" />
            </View>
          )}
          {badge ? (
            <View className="absolute top-2 left-2">{badge}</View>
          ) : null}
        </View>
        <View className="gap-0.5 px-0.5">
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

export type HeartButtonProps = {
  favorited: boolean;
  onToggle: (next: boolean) => void;
  addLabel?: string;
  removeLabel?: string;
  disabled?: boolean;
  variant?: "glass" | "plain";
};

export function HeartButton({
  favorited,
  onToggle,
  addLabel = "Add to favorites",
  removeLabel = "Remove from favorites",
  disabled = false,
  variant = "glass",
}: HeartButtonProps) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: pulse.value }
      : { transform: [{ scale: pulse.value }] },
  );

  const toggle = () => {
    const next = !favorited;
    if (reduceMotion) {
      pulse.value = withSequence(
        withTiming(0.5, { duration: durations.fast / 2 }),
        withTiming(1, { duration: durations.fast / 2 }),
      );
    } else if (next) {
      pulse.value = withSequence(
        withTiming(1.25, { duration: durations.fast / 2 }),
        withSpring(1, springs.bouncy),
      );
    }
    onToggle(next);
  };

  return (
    <PressableScale
      haptic={favorited ? "light" : "medium"}
      disabled={disabled}
      onPress={toggle}
      hitSlop={hitSlopFor(32)}
      accessibilityRole="button"
      accessibilityLabel={favorited ? removeLabel : addLabel}
      accessibilityState={{ selected: favorited, disabled }}
      className={cx(
        "h-8 w-8 items-center justify-center rounded-full",
        variant === "glass" && "border border-separator bg-glass",
      )}
    >
      <Animated.View style={animatedStyle}>
        <Icon
          name={favorited ? "heart.fill" : "heart"}
          size={18}
          color={favorited ? "danger" : "label"}
        />
      </Animated.View>
    </PressableScale>
  );
}

export function ListingCardSkeleton() {
  return (
    <View className="flex-1 gap-2">
      <Skeleton
        height={undefined}
        className="aspect-square w-full rounded-lg"
      />
      <Skeleton height={20} width="50%" />
      <Skeleton height={14} width="85%" />
      <Skeleton height={12} width="40%" />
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
    <SkeletonGroup className="gap-6 p-4">
      {placeholderKeys(rows, "row").map((rowKey) => (
        <View key={rowKey} className="flex-row gap-4">
          {placeholderKeys(columns, rowKey).map((key) => (
            <ListingCardSkeleton key={key} />
          ))}
        </View>
      ))}
    </SkeletonGroup>
  );
}
