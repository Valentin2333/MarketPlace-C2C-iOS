const light = {
  bg: "#f6f3ee",
  surface: "#ffffff",
  elevated: "#ffffff",
  glass: "rgba(255, 253, 250, 0.76)",
  fill: "#ece6de",
  skeleton: "#e8e1d8",
  overlay: "rgba(28, 22, 16, 0.42)",
  label: "#1c1814",
  labelSecondary: "#5a5047",
  labelTertiary: "#685d53",
  separator: "rgba(28, 24, 20, 0.12)",
  border: "#8c8074",
  brand: "#cf5427",
  onBrand: "#ffffff",
  tint: "#0b6b61",
  onTint: "#ffffff",
  tintMuted: "#dcefeb",
  success: "#2c7322",
  onSuccess: "#ffffff",
  successMuted: "#e5f2df",
  warning: "#9a5a06",
  onWarning: "#ffffff",
  warningMuted: "#fbefd9",
  danger: "#bb242c",
  onDanger: "#ffffff",
  dangerMuted: "#fbe6e4",
  info: "#4a44c6",
  onInfo: "#ffffff",
  infoMuted: "#ecebfa",
} as const;

const dark = {
  bg: "#100e0c",
  surface: "#1b1916",
  elevated: "#24211d",
  glass: "rgba(27, 25, 22, 0.76)",
  fill: "#2c2824",
  skeleton: "#2a2622",
  overlay: "rgba(0, 0, 0, 0.6)",
  label: "#f5f0ea",
  labelSecondary: "#bdb3a8",
  labelTertiary: "#a69c91",
  separator: "rgba(245, 240, 234, 0.13)",
  border: "#7d7268",
  brand: "#cf5427",
  onBrand: "#ffffff",
  tint: "#4fd1c0",
  onTint: "#06201d",
  tintMuted: "#0f302c",
  success: "#86d672",
  onSuccess: "#0c1f08",
  successMuted: "#16291a",
  warning: "#f4b84a",
  onWarning: "#241703",
  warningMuted: "#2e2311",
  danger: "#ff7b70",
  onDanger: "#2a0806",
  dangerMuted: "#3a1715",
  info: "#a9b1ff",
  onInfo: "#11143a",
  infoMuted: "#1f2042",
} as const satisfies Record<keyof typeof light, string>;

export const colors = { light, dark } as const;

export type ColorScheme = keyof typeof colors;
export type ColorToken = keyof typeof light;

export type ContrastPair = {
  foreground: ColorToken;
  background: ColorToken;
  min: 4.5 | 3;
};

const textRoles = [
  "label",
  "labelSecondary",
  "labelTertiary",
  "tint",
  "success",
  "warning",
  "danger",
  "info",
] as const satisfies readonly ColorToken[];

const opaqueBackgrounds = [
  "bg",
  "surface",
  "elevated",
] as const satisfies readonly ColorToken[];

const tones = [
  ["tint", "onTint", "tintMuted"],
  ["success", "onSuccess", "successMuted"],
  ["warning", "onWarning", "warningMuted"],
  ["danger", "onDanger", "dangerMuted"],
  ["info", "onInfo", "infoMuted"],
] as const satisfies readonly (readonly [ColorToken, ColorToken, ColorToken])[];

export const contrastPairs: readonly ContrastPair[] = [
  ...textRoles.flatMap((foreground) =>
    opaqueBackgrounds.map(
      (background): ContrastPair => ({ foreground, background, min: 4.5 }),
    ),
  ),
  ...(
    ["label", "labelSecondary", "labelTertiary", "tint", "danger"] as const
  ).flatMap((foreground) =>
    (["fill", "glass", "skeleton"] as const).map(
      (background): ContrastPair => ({ foreground, background, min: 4.5 }),
    ),
  ),
  ...tones.flatMap(([tone, onTone, muted]): ContrastPair[] => [
    { foreground: onTone, background: tone, min: 4.5 },
    { foreground: tone, background: muted, min: 4.5 },
    { foreground: "label", background: muted, min: 4.5 },
    { foreground: "labelSecondary", background: muted, min: 4.5 },
  ]),
  ...(["bg", "surface", "elevated", "fill"] as const).map(
    (background): ContrastPair => ({
      foreground: "border",
      background,
      min: 3,
    }),
  ),
  ...(["bg", "surface", "elevated"] as const).map(
    (background): ContrastPair => ({ foreground: "brand", background, min: 3 }),
  ),
  { foreground: "onBrand", background: "brand", min: 3 },
];

export const fontFamily = {
  ios: "System",
  web: 'system-ui, -apple-system, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  display: {
    "700": "Manrope_700Bold",
    "800": "Manrope_800ExtraBold",
  },
} as const;

export type DisplayWeight = keyof typeof fontFamily.display;

export type TextStyleName =
  | "largeTitle"
  | "title1"
  | "title2"
  | "title3"
  | "headline"
  | "body"
  | "callout"
  | "subheadline"
  | "footnote"
  | "caption1"
  | "caption2";

export type TextFamily = "display" | "text";

export type TextStyleToken = {
  family: TextFamily;
  size: number;
  lineHeight: number;
  weight: "400" | "600" | "700" | "800";
  tracking: number;
};

export const textStyles = {
  largeTitle: {
    family: "display",
    size: 32,
    lineHeight: 38,
    weight: "800",
    tracking: -0.5,
  },
  title1: {
    family: "display",
    size: 26,
    lineHeight: 32,
    weight: "800",
    tracking: -0.4,
  },
  title2: {
    family: "display",
    size: 21,
    lineHeight: 26,
    weight: "700",
    tracking: -0.2,
  },
  title3: {
    family: "display",
    size: 19,
    lineHeight: 24,
    weight: "700",
    tracking: -0.1,
  },
  headline: {
    family: "text",
    size: 17,
    lineHeight: 22,
    weight: "600",
    tracking: 0,
  },
  body: {
    family: "text",
    size: 17,
    lineHeight: 22,
    weight: "400",
    tracking: 0,
  },
  callout: {
    family: "text",
    size: 16,
    lineHeight: 21,
    weight: "400",
    tracking: 0,
  },
  subheadline: {
    family: "text",
    size: 15,
    lineHeight: 20,
    weight: "400",
    tracking: 0,
  },
  footnote: {
    family: "text",
    size: 13,
    lineHeight: 18,
    weight: "400",
    tracking: 0,
  },
  caption1: {
    family: "text",
    size: 12,
    lineHeight: 16,
    weight: "400",
    tracking: 0,
  },
  caption2: {
    family: "text",
    size: 11,
    lineHeight: 13,
    weight: "400",
    tracking: 0,
  },
} as const satisfies Record<TextStyleName, TextStyleToken>;

export const fontScaleCaps = {
  badge: 1.5,
  control: 2,
  title: 2.5,
} as const;

export const SPACING_UNIT = 4;

export const spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const radii = {
  sm: 6,
  md: 12,
  lg: 18,
  xl: 24,
  "2xl": 32,
  full: 9999,
} as const;

export const shadows = {
  sm: "0px 1px 2px 0px rgba(28, 22, 16, 0.08)",
  md: "0px 6px 16px -4px rgba(28, 22, 16, 0.16)",
  lg: "0px 16px 40px -8px rgba(28, 22, 16, 0.24)",
} as const;

export type ShadowToken = keyof typeof shadows;

export const durations = {
  instant: 0,
  fast: 150,
  base: 220,
  slow: 400,
  shimmer: 1200,
} as const;

export type SpringConfig = {
  damping: number;
  stiffness: number;
  mass: number;
};

export const springs = {
  snappy: { damping: 20, stiffness: 300, mass: 1 },
  gentle: { damping: 18, stiffness: 180, mass: 1 },
  bouncy: { damping: 12, stiffness: 220, mass: 0.9 },
} as const satisfies Record<string, SpringConfig>;

export const pressedScale = 0.97;

export const zIndex = {
  base: 0,
  raised: 10,
  sticky: 20,
  banner: 30,
  overlay: 40,
  sheet: 50,
  toast: 60,
} as const;

export const MIN_TARGET = 44;

export function hitSlopFor(visualSize: number): {
  top: number;
  bottom: number;
  left: number;
  right: number;
} {
  const pad = Math.max(0, Math.ceil((MIN_TARGET - visualSize) / 2));
  return { top: pad, bottom: pad, left: pad, right: pad };
}

export const WEB_PHONE_COLUMN = 480;
export const WEB_TAB_BAR_HEIGHT = 64;
