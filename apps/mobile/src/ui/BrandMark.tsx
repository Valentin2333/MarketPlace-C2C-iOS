import { View } from "react-native";
import { fontScaleCaps } from "@/theme";
import { continuousCorners, cx } from "./cx";
import { Icon } from "./Icon";
import { Text } from "./Text";

export type BrandMarkProps = { size?: number };

export function BrandMark({ size = 28 }: BrandMarkProps) {
  return (
    <View
      className="items-center justify-center bg-brand"
      style={[
        continuousCorners,
        { width: size, height: size, borderRadius: size * 0.28 },
      ]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name="cart" size={Math.round(size * 0.6)} color="onBrand" />
    </View>
  );
}

export const BRAND_NAME = "MarketPlace";

const wordmarkTracking = { letterSpacing: -0.2 } as const;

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
      <View
        className={cx("flex-row items-center", subtitle ? "gap-1.5" : "gap-2")}
      >
        <BrandMark size={subtitle ? 20 : 28} />
        <Text
          variant={subtitle ? "subheadline" : "headline"}
          family="display"
          weight="bold"
          maxFontSizeMultiplier={fontScaleCaps.badge}
          style={wordmarkTracking}
        >
          {BRAND_NAME}
        </Text>
      </View>
      {subtitle ? (
        <Text
          variant="caption1"
          weight="semibold"
          tone="secondary"
          maxFontSizeMultiplier={fontScaleCaps.badge}
          className="mt-px"
        >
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
