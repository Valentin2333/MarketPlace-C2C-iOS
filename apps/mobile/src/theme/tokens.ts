const light = {
  bg: "#f4f8fb",
  surface: "rgba(15, 25, 35, 0.03)",
  surfaceSolid: "#ffffff",
  border: "rgba(2, 132, 199, 0.18)",
  primary: "#0284c7",
  primaryText: "#0369a1",
  onPrimary: "#ffffff",
  text: "#0f1923",
  textMuted: "#4a5b6b",
  textFaint: "#93a3b1",
  success: "#047857",
  warning: "#b45309",
  error: "#dc2626",
  onError: "#ffffff",
} as const;

const dark = {
  bg: "#080c12",
  surface: "rgba(255, 255, 255, 0.04)",
  surfaceSolid: "#0f1923",
  border: "rgba(56, 189, 248, 0.12)",
  primary: "#38bdf8",
  primaryText: "#38bdf8",
  onPrimary: "#040d18",
  text: "#f0f6fc",
  textMuted: "#7a92a8",
  textFaint: "#374a5a",
  success: "#34d399",
  warning: "#fbbf24",
  error: "#f87171",
  onError: "#ffffff",
} as const satisfies Record<keyof typeof light, string>;

export const colors = { light, dark } as const;

export const radii = {
  sm: 4,
  md: 10,
  lg: 16,
  xl: 20,
  "2xl": 28,
  full: 9999,
} as const;

export type ColorScheme = keyof typeof colors;
export type ColorToken = keyof typeof light;
