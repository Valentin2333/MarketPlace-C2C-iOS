import { ActivityIndicator, View } from "react-native";
import { type ColorToken, hitSlopFor, useColorTokens } from "@/theme";
import { continuousCorners, cx, webHitArea } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import {
  type HapticFeedback,
  PressableScale,
  type PressableScaleProps,
} from "./PressableScale";
import { Text, type TextTone, type TextVariant } from "./Text";

export type ButtonVariant = "filled" | "tinted" | "plain" | "destructive";
export type ButtonSize = "small" | "medium" | "large";

export type ButtonProps = Omit<
  PressableScaleProps,
  "children" | "accessibilityLabel"
> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
};

const containerClass: Record<ButtonVariant, string> = {
  filled: "bg-tint hover:opacity-90",
  tinted: "bg-tint-muted hover:opacity-90",
  plain: "bg-transparent hover:bg-fill active:opacity-[0.55]",
  destructive: "bg-danger hover:opacity-90",
};

const sizeClass: Record<ButtonSize, string> = {
  small: `min-h-8 ${webHitArea}`,
  medium: "min-h-11",
  large: "min-h-[52px]",
};

const paddingClass: Record<ButtonSize, string> = {
  small: "px-3.5",
  medium: "px-[18px]",
  large: "px-6",
};

const plainPaddingClass: Record<ButtonSize, string> = {
  small: "px-2",
  medium: "px-3",
  large: "px-3",
};

const iconSize: Record<ButtonSize, number> = {
  small: 15,
  medium: 18,
  large: 20,
};

const labelVariant: Record<ButtonSize, TextVariant> = {
  small: "subheadline",
  medium: "headline",
  large: "headline",
};

const ink: Record<ButtonVariant, { tone: TextTone; color: ColorToken }> = {
  filled: { tone: "onTint", color: "onTint" },
  tinted: { tone: "tint", color: "tint" },
  plain: { tone: "tint", color: "tint" },
  destructive: { tone: "onDanger", color: "onDanger" },
};

const defaultHaptic: Record<ButtonVariant, HapticFeedback> = {
  filled: "light",
  tinted: "light",
  plain: "none",
  destructive: "medium",
};

export function Button({
  label,
  variant = "filled",
  size = "medium",
  icon,
  loading = false,
  fullWidth = false,
  disabled,
  haptic,
  className,
  accessibilityLabel,
  accessibilityState,
  style,
  ...props
}: ButtonProps) {
  const tokens = useColorTokens();
  const inactive = Boolean(disabled) || loading;
  const { tone, color } = ink[variant];
  return (
    <PressableScale
      {...props}
      haptic={haptic ?? defaultHaptic[variant]}
      scaleTo={variant === "plain" ? 1 : props.scaleTo}
      style={size === "small" ? style : [continuousCorners, style]}
      disabled={inactive}
      hitSlop={size === "small" ? hitSlopFor(32) : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{
        ...accessibilityState,
        disabled: inactive,
        busy: loading,
      }}
      className={cx(
        "flex-row items-center justify-center gap-2 rounded-full",
        containerClass[variant],
        sizeClass[size],
        variant === "plain" ? plainPaddingClass[size] : paddingClass[size],
        fullWidth
          ? "self-stretch"
          : !/(^|\s)self-/.test(className ?? "") && "self-start",
        inactive && "opacity-50",
        className,
      )}
    >
      {loading ? (
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <ActivityIndicator color={tokens[color]} testID="button-spinner" />
        </View>
      ) : icon ? (
        <Icon name={icon} size={iconSize[size]} color={color} />
      ) : null}
      <View className="shrink">
        <Text
          variant={labelVariant[size]}
          tone={tone}
          weight="semibold"
          align="center"
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}
