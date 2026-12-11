import { Image } from "expo-image";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useColorTokens } from "@/theme";
import { Button, continuousCorners, Icon, Text } from "@/ui";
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

const THUMB = 44;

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
      style={continuousCorners}
      className="mx-4 mt-3 mb-2 min-h-16 flex-row items-center gap-3 rounded-xl border border-separator bg-surface px-3 py-2.5 active:bg-fill web:hover:bg-fill web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-tint"
    >
      <View
        aria-hidden
        className="items-center justify-center overflow-hidden rounded-md bg-skeleton"
        style={[continuousCorners, { width: THUMB, height: THUMB }]}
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
        <Text variant="headline" numberOfLines={1}>
          {title}
        </Text>
        {priceText ? (
          <Text
            variant="headline"
            family="display"
            weight="bold"
            numberOfLines={1}
          >
            {priceText}
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <Icon name="chevron.right" size={13} color="labelTertiary" />
      ) : null}
    </Pressable>
  );
}

export function OlderMessagesFooter({
  loading,
  failed,
  onRetry,
}: {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  const tokens = useColorTokens();
  if (failed) {
    return (
      <View testID="older-messages-error" className="items-center gap-1 py-3">
        <Text variant="footnote" tone="secondary">
          {copy.olderFailed}
        </Text>
        <Button
          label={copy.retry}
          variant="plain"
          size="small"
          onPress={onRetry}
        />
      </View>
    );
  }
  if (!loading) return null;
  return (
    <View testID="older-messages-loading" className="items-center py-3">
      <ActivityIndicator
        color={tokens.labelSecondary}
        accessibilityLabel={copy.loadingOlder}
        aria-label={copy.loadingOlder}
      />
    </View>
  );
}
