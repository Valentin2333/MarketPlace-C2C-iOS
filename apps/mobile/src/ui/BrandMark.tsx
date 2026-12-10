import { View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";

export type BrandMarkProps = { size?: number };

export function BrandMark({ size = 28 }: BrandMarkProps) {
  return (
    <View
      className="items-center justify-center bg-tint"
      style={{ width: size, height: size, borderRadius: size * 0.22 }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name="cart" size={Math.round(size * 0.62)} color="onTint" />
    </View>
  );
}

export const BRAND_NAME = "MarketPlace";

export function BrandTitle() {
  return (
    <View
      className="flex-row items-center gap-2"
      accessible
      accessibilityRole="header"
      accessibilityLabel={BRAND_NAME}
    >
      <BrandMark />
      <Text variant="headline" weight="bold">
        {BRAND_NAME}
      </Text>
    </View>
  );
}
