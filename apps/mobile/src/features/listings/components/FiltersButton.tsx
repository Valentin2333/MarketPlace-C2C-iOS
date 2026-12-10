import { View } from "react-native";
import { Badge, IconButton } from "@/ui";
import { listingsCopy } from "../model/copy";

export type FiltersButtonProps = {
  active: number;
  onPress: () => void;
};

export function FiltersButton({ active, onPress }: FiltersButtonProps) {
  return (
    <View>
      <IconButton
        testID="browse-filters"
        icon="filters"
        accessibilityLabel={listingsCopy.filtersLabel(active)}
        onPress={onPress}
        selected={active > 0}
      />
      {active > 0 ? (
        <View pointerEvents="none" className="absolute top-1 right-1">
          <Badge dot tone="tint" />
        </View>
      ) : null}
    </View>
  );
}
