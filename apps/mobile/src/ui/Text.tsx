import {
  Platform,
  Text as RNText,
  type TextProps as RNTextProps,
  type TextStyle,
} from "react-native";
import {
  type DisplayWeight,
  fontFamily,
  type TextFamily,
  type TextStyleName,
  textStyles,
} from "@/theme";
import { cx } from "./cx";

export type TextVariant = TextStyleName;

export type TextTone =
  | "primary"
  | "secondary"
  | "tertiary"
  | "tint"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "onTint"
  | "onDanger"
  | "onSuccess"
  | "onWarning"
  | "onInfo"
  | "inherit";

export type TextWeight = "regular" | "medium" | "semibold" | "bold";

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  weight?: TextWeight;
  family?: TextFamily;
  align?: "auto" | "left" | "center" | "right";
  className?: string;
};

const variantClass: Record<TextVariant, string> = {
  largeTitle: "text-large-title",
  title1: "text-title1",
  title2: "text-title2",
  title3: "text-title3",
  headline: "text-headline",
  body: "text-body",
  callout: "text-callout",
  subheadline: "text-subheadline",
  footnote: "text-footnote",
  caption1: "text-caption1",
  caption2: "text-caption2",
};

const toneClass: Record<TextTone, string> = {
  primary: "text-label",
  secondary: "text-label-secondary",
  tertiary: "text-label-tertiary",
  tint: "text-tint",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
  onTint: "text-on-tint",
  onDanger: "text-on-danger",
  onSuccess: "text-on-success",
  onWarning: "text-on-warning",
  onInfo: "text-on-info",
  inherit: "",
};

const weightClass: Record<TextWeight, string> = {
  regular: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
};

const defaultWeight: Record<TextStyleName, TextWeight> = {
  largeTitle: "bold",
  title1: "bold",
  title2: "semibold",
  title3: "semibold",
  headline: "semibold",
  body: "regular",
  callout: "regular",
  subheadline: "regular",
  footnote: "regular",
  caption1: "regular",
  caption2: "regular",
};

const displayWeight: Record<TextWeight, DisplayWeight> = {
  regular: "700",
  medium: "700",
  semibold: "700",
  bold: "800",
};

export function displayFontStyle(weight: TextWeight, tracking = 0): TextStyle {
  const face = fontFamily.display[displayWeight[weight]];
  return {
    fontFamily: Platform.OS === "web" ? `${face}, ${fontFamily.web}` : face,
    fontWeight: "normal",
    ...(tracking === 0 ? {} : { letterSpacing: tracking }),
  };
}

const alignClass = {
  auto: "",
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

const headingVariants = new Set<TextVariant>([
  "largeTitle",
  "title1",
  "title2",
]);

export function Text({
  variant = "body",
  tone = "primary",
  weight,
  family,
  align = "auto",
  className,
  accessibilityRole,
  style,
  ...props
}: TextProps) {
  const resolvedWeight = weight ?? defaultWeight[variant];
  const display = (family ?? textStyles[variant].family) === "display";
  return (
    <RNText
      dynamicTypeRamp={variant}
      accessibilityRole={
        accessibilityRole ??
        (headingVariants.has(variant) ? "header" : undefined)
      }
      {...props}
      style={
        display
          ? [
              displayFontStyle(resolvedWeight, textStyles[variant].tracking),
              style,
            ]
          : style
      }
      className={cx(
        variantClass[variant],
        toneClass[tone],
        !display && weightClass[resolvedWeight],
        alignClass[align],
        className,
      )}
    />
  );
}

export function lineHeightOf(variant: TextVariant): number {
  return textStyles[variant].lineHeight;
}
