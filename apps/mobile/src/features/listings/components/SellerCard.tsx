import { View } from "react-native";
import { Avatar, continuousCorners, Icon, PressableScale, Text } from "@/ui";
import { listingsCopy } from "../model/copy";

export type SellerCardProps = {
  name: string;
  avatarUrl: string | null;
  onPress: () => void;
};

export function SellerCard({ name, avatarUrl, onPress }: SellerCardProps) {
  return (
    <PressableScale
      testID="listing-seller"
      haptic="none"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${listingsCopy.seller}, ${name}`}
      accessibilityHint="Opens the seller's profile"
      style={continuousCorners}
      className="min-h-16 flex-row items-center gap-3 rounded-lg border border-separator bg-surface px-4 py-3 hover:opacity-95"
    >
      <Avatar name={name} uri={avatarUrl} size="medium" decorative />
      <View className="flex-1 gap-0.5">
        <Text variant="footnote" tone="secondary">
          {listingsCopy.seller}
        </Text>
        <Text variant="headline" numberOfLines={1}>
          {name}
        </Text>
      </View>
      <Icon name="chevron.right" size={13} color="labelTertiary" />
    </PressableScale>
  );
}
