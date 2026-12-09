import { type ColorToken, hitSlopFor } from "@/theme";
import { cx } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { PressableScale, type PressableScaleProps } from "./PressableScale";

export type IconButtonVariant = "plain" | "tinted" | "filled" | "glass";

export type IconButtonProps = Omit<
  PressableScaleProps,
  "children" | "accessibilityLabel"
> & {
  icon: IconName;
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: 28 | 32 | 36 | 44;
  color?: ColorToken;
  selected?: boolean;
};

const variantClass: Record<IconButtonVariant, string> = {
  plain: "bg-transparent",
  tinted: "bg-tint-muted",
  filled: "bg-tint",
  glass: "bg-glass border border-separator",
};

const webInset: Record<NonNullable<IconButtonProps["size"]>, string> = {
  28: "web:before:absolute web:before:-inset-2 web:before:content-['']",
  32: "web:before:absolute web:before:-inset-1.5 web:before:content-['']",
  36: "web:before:absolute web:before:-inset-1 web:before:content-['']",
  44: "",
};

const defaultColor: Record<IconButtonVariant, ColorToken> = {
  plain: "tint",
  tinted: "tint",
  filled: "onTint",
  glass: "label",
};

export function IconButton({
  icon,
  accessibilityLabel,
  variant = "plain",
  size = 44,
  color,
  selected,
  disabled,
  haptic = "light",
  className,
  accessibilityState,
  ...props
}: IconButtonProps) {
  return (
    <PressableScale
      {...props}
      haptic={haptic}
      disabled={disabled}
      hitSlop={hitSlopFor(size)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{
        ...accessibilityState,
        disabled: Boolean(disabled),
        ...(selected === undefined ? {} : { selected }),
      }}
      className={cx(
        "items-center justify-center rounded-full",
        variantClass[variant],
        webInset[size],
        disabled && "opacity-50",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Icon
        name={icon}
        size={Math.round(size * 0.5)}
        color={color ?? defaultColor[variant]}
      />
    </PressableScale>
  );
}
