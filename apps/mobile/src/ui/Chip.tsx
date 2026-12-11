import { View } from "react-native";
import { hitSlopFor } from "@/theme";
import { cx, webHitArea } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";

export type ChipProps = {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  className?: string;
};

export function Chip({
  label,
  icon,
  onPress,
  onRemove,
  removeLabel,
  className,
}: ChipProps) {
  const body = (
    <>
      {icon ? <Icon name={icon} size={14} color="tint" /> : null}
      <Text variant="subheadline" tone="tint" weight="medium">
        {label}
      </Text>
    </>
  );
  const chipClass = cx(
    "min-h-8 flex-row items-center gap-1.5 rounded-full bg-tint-muted px-3",
    webHitArea,
    className,
  );

  if (onRemove) {
    return (
      <PressableScale
        accessibilityLabel={removeLabel ?? `Remove ${label}`}
        haptic="selection"
        hitSlop={hitSlopFor(32)}
        onPress={onRemove}
        className={chipClass}
      >
        {body}
        <Icon name="close" size={12} color="tint" />
      </PressableScale>
    );
  }
  if (onPress) {
    return (
      <PressableScale
        accessibilityLabel={label}
        haptic="selection"
        hitSlop={hitSlopFor(32)}
        onPress={onPress}
        className={chipClass}
      >
        {body}
      </PressableScale>
    );
  }
  return (
    <View accessibilityRole="text" className={chipClass}>
      {body}
    </View>
  );
}

export type FilterChipProps = {
  label: string;
  selected: boolean;
  onToggle: (selected: boolean) => void;
  icon?: IconName;
  accessibilityLabel?: string;
  className?: string;
};

export function FilterChip({
  label,
  selected,
  onToggle,
  icon,
  accessibilityLabel,
  className,
}: FilterChipProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      haptic="selection"
      hitSlop={hitSlopFor(32)}
      onPress={() => onToggle(!selected)}
      className={cx(
        "min-h-8 flex-row items-center gap-1.5 rounded-full px-3",
        webHitArea,
        selected
          ? "border border-tint bg-tint"
          : "border border-separator bg-surface hover:bg-fill",
        className,
      )}
    >
      {selected ? (
        <Icon name="check" size={13} color="onTint" />
      ) : icon ? (
        <Icon name={icon} size={14} color="labelSecondary" />
      ) : null}
      <Text
        variant="subheadline"
        weight={selected ? "semibold" : "medium"}
        tone={selected ? "onTint" : "primary"}
      >
        {label}
      </Text>
    </PressableScale>
  );
}
