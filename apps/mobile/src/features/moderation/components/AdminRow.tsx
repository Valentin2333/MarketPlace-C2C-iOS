import type { ReactNode } from "react";
import { View } from "react-native";
import { cx, Icon, PressableScale, Text } from "@/ui";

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
  const label =
    accessibilityLabel ??
    [unseen ? "New" : null, title, subtitle, meta].filter(Boolean).join(", ");
  return (
    <View className="min-h-14 flex-row items-center" testID={testID}>
      <PressableScale
        scaleTo={1}
        haptic="none"
        disabled={!onPress}
        onPress={onPress}
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={label}
        className="min-h-14 flex-1 flex-row items-center gap-3 py-2 pl-4 active:bg-fill"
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
            <Text weight={unseen ? "semibold" : "regular"} numberOfLines={2}>
              {title}
            </Text>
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
          <Icon name="chevron.right" size={14} color="labelTertiary" />
        ) : null}
      </PressableScale>
      {trailing ? <View className="pr-3 pl-1">{trailing}</View> : null}
    </View>
  );
}
