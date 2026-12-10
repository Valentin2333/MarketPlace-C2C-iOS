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

export type BrandTitleProps = { subtitle?: string };

export function BrandTitle({ subtitle }: BrandTitleProps) {
  return (
    <View
      className="items-center"
      accessible
      accessibilityRole="header"
      accessibilityLabel={subtitle ? `${subtitle}, ${BRAND_NAME}` : BRAND_NAME}
      testID="brand-title"
    >
      <View className="flex-row items-center gap-1.5">
        <BrandMark size={subtitle ? 20 : 28} />
        <Text variant={subtitle ? "subheadline" : "headline"} weight="bold">
          {BRAND_NAME}
        </Text>
      </View>
      {subtitle ? (
        <Text variant="caption1" weight="semibold" tone="secondary">
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export const brandedHeaderOptions = {
  headerTitle: ({ children }: { children: string }) => (
    <BrandTitle subtitle={children} />
  ),
  headerTitleAlign: "center",
  headerLargeTitleEnabled: false,
} as const;
