import { Uniwind, useUniwind } from "uniwind";
import { type ColorScheme, colors } from "./tokens";

export type Appearance = "system" | ColorScheme;

export function useColorSchemeName(): ColorScheme {
  return useUniwind().theme === "dark" ? "dark" : "light";
}

export function useColorTokens() {
  return colors[useColorSchemeName()];
}

export function setAppearance(appearance: Appearance): void {
  Uniwind.setTheme(appearance);
}
