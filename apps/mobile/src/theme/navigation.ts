import { type ColorScheme, colors } from "./tokens";

export function navigationColors(scheme: ColorScheme) {
  const palette = colors[scheme];
  return {
    primary: palette.primary,
    background: palette.bg,
    card: palette.surfaceSolid,
    text: palette.text,
    border: palette.border,
    notification: palette.error,
  };
}
