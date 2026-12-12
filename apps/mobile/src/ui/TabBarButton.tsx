import { Pressable, type PressableProps, View } from "react-native";
import { fontScaleCaps } from "@/theme";
import { Badge } from "./Badge";
import { cx, focusRingInset } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { Text } from "./Text";

export type TabBarButtonProps = Omit<PressableProps, "children"> & {
  label: string;
  icon: IconName;
  selectedIcon?: IconName;
  badge?: number;
  isFocused?: boolean;
};

const columnReverse = { flexDirection: "column-reverse" } as const;

export function TabBarButton({
  label,
  icon,
  selectedIcon,
  badge,
  isFocused = false,
  ...pressableProps
}: TabBarButtonProps) {
  return (
    <Pressable
      {...pressableProps}
      role="tab"
      aria-selected={isFocused}
      style={columnReverse}
      aria-label={badge ? `${label}, ${badge} unread` : label}
      className={cx(
        "min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-0.5 rounded-full px-1 py-1.5 transition-colors hover:bg-fill",
        focusRingInset,
        isFocused && "bg-tint-muted hover:bg-tint-muted",
      )}
    >
      <Text
        variant="caption2"
        weight={isFocused ? "semibold" : "medium"}
        tone={isFocused ? "tint" : "secondary"}
        maxFontSizeMultiplier={fontScaleCaps.badge}
        numberOfLines={1}
      >
        {badge ? `${label} ` : label}
      </Text>
      <View className="relative">
        <Icon
          name={isFocused ? (selectedIcon ?? icon) : icon}
          size={22}
          color={isFocused ? "tint" : "labelSecondary"}
        />
        {badge ? (
          <View
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            className="absolute -top-2 left-3.5"
          >
            <Badge count={badge} className="border-2 border-surface" />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
