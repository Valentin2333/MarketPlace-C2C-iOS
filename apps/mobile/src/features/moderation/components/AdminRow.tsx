import type { ReactNode } from "react";
import { View } from "react-native";
import { Badge, cx, Icon, PressableScale, Text } from "@/ui";

export type AdminRowProps = {
  title: string;
  subtitle?: string;
  meta?: string;
  unseen?: boolean;
  badges?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

export function AdminRow({
  title,
  subtitle,
  meta,
  unseen = false,
  badges,
  trailing,
  onPress,
  accessibilityLabel,
  testID,
}: AdminRowProps) {
  return (
    <View className="min-h-14 flex-row items-center" testID={testID}>
      <PressableScale
        scaleTo={1}
        haptic="none"
        disabled={!onPress}
        onPress={onPress}
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={accessibilityLabel}
        className="min-h-14 flex-1 flex-row items-center gap-3 py-2.5 pl-4 hover:bg-fill active:bg-fill"
      >
        <View
          className={cx(
            "h-2.5 w-2.5 rounded-full",
            unseen ? "bg-tint" : "bg-transparent",
          )}
          importantForAccessibility="no"
          accessibilityElementsHidden
        />
        <View className="flex-1 gap-0.5">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text variant={unseen ? "headline" : "body"} numberOfLines={2}>
              {title}
            </Text>
            {unseen ? <Badge label="New" tone="tint" /> : null}
            {badges}
          </View>
          {subtitle ? (
            <Text variant="subheadline" tone="secondary" numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
          {meta ? (
            <Text variant="footnote" tone="secondary">
              {meta}
            </Text>
          ) : null}
        </View>
        {onPress ? (
          <Icon name="chevron.right" size={13} color="labelTertiary" />
        ) : null}
      </PressableScale>
      {trailing ? <View className="pr-3 pl-1">{trailing}</View> : null}
    </View>
  );
}
