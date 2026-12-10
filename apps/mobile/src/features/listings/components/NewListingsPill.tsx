import { View } from "react-native";
import { GlassSurface, Icon, PressableScale, Text } from "@/ui";
import { listingsCopy } from "../model/copy";

export type NewListingsPillProps = {
  onPress: () => void;
};

export function NewListingsPill({ onPress }: NewListingsPillProps) {
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 top-3 items-center"
    >
      <GlassSurface shape="capsule" interactive className="shadow-md">
        <PressableScale
          testID="new-listings-pill"
          haptic="light"
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={listingsCopy.newListings}
          className="min-h-11 flex-row items-center gap-2 px-4"
        >
          <Icon name="refresh" size={15} color="tint" />
          <Text variant="subheadline" weight="semibold" tone="tint">
            {listingsCopy.newListings}
          </Text>
        </PressableScale>
      </GlassSurface>
    </View>
  );
}
