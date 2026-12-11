import { View } from "react-native";
import { fontScaleCaps } from "@/theme";
import { cx } from "./cx";
import { Text, type TextTone } from "./Text";

export type BadgeTone = "danger" | "tint" | "success" | "warning" | "neutral";

export type BadgeProps = {
  count?: number;
  label?: string;
  dot?: boolean;
  tone?: BadgeTone;
  max?: number;
  accessibilityLabel?: string;
  className?: string;
};

const solidClass: Record<BadgeTone, string> = {
  danger: "bg-danger",
  tint: "bg-tint",
  success: "bg-success",
  warning: "bg-warning",
  neutral: "bg-fill",
};

const inkTone: Record<BadgeTone, TextTone> = {
  danger: "onDanger",
  tint: "onTint",
  success: "onSuccess",
  warning: "onWarning",
  neutral: "primary",
};

const softClass: Record<BadgeTone, string> = {
  danger: "bg-danger-muted",
  tint: "bg-tint-muted",
  success: "bg-success-muted",
  warning: "bg-warning-muted",
  neutral: "bg-fill",
};

const softTone: Record<BadgeTone, TextTone> = {
  danger: "danger",
  tint: "tint",
  success: "success",
  warning: "warning",
  neutral: "secondary",
};

export type PhotoBadgeProps = {
  label: string;
  tone?: BadgeTone;
  className?: string;
};

export function PhotoBadge({
  label,
  tone = "tint",
  className,
}: PhotoBadgeProps) {
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cx(
        "self-start rounded-sm px-1.5 py-0.5",
        solidClass[tone],
        className,
      )}
    >
      <Text
        variant="caption1"
        weight="semibold"
        tone={inkTone[tone]}
        maxFontSizeMultiplier={fontScaleCaps.badge}
      >
        {label}
      </Text>
    </View>
  );
}

export function formatCount(count: number, max = 99): string {
  return count > max ? `${max}+` : String(count);
}

export function Badge({
  count,
  label,
  dot = false,
  tone = "danger",
  max = 99,
  accessibilityLabel,
  className,
}: BadgeProps) {
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityLabel }
    : {
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants" as const,
      };

  if (dot) {
    return (
      <View
        {...a11y}
        className={cx("h-2.5 w-2.5 rounded-full", solidClass[tone], className)}
      />
    );
  }
  if (count !== undefined) {
    if (count <= 0) return null;
    return (
      <View
        {...a11y}
        className={cx(
          "min-h-5 min-w-5 items-center justify-center rounded-full px-1.5",
          solidClass[tone],
          className,
        )}
      >
        <Text
          variant="caption1"
          weight="semibold"
          tone={inkTone[tone]}
          maxFontSizeMultiplier={fontScaleCaps.badge}
        >
          {formatCount(count, max)}
        </Text>
      </View>
    );
  }
  return (
    <View
      {...a11y}
      className={cx(
        "self-start rounded-sm px-1.5 py-0.5",
        softClass[tone],
        className,
      )}
    >
      <Text
        variant="caption1"
        weight="semibold"
        tone={softTone[tone]}
        maxFontSizeMultiplier={fontScaleCaps.badge}
      >
        {label}
      </Text>
    </View>
  );
}
