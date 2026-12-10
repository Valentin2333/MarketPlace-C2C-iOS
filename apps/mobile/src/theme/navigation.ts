import { type ColorScheme, colors } from "./tokens";

export function navigationColors(scheme: ColorScheme) {
  const palette = colors[scheme];
  return {
    primary: palette.tint,
    background: palette.bg,
    card: palette.surface,
    text: palette.label,
    border: palette.separator,
    notification: palette.danger,
  };
}
