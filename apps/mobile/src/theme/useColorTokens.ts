import { useColorScheme } from "react-native";
import { type ColorScheme, colors } from "./tokens";

export function useColorSchemeName(): ColorScheme {
  return useColorScheme() === "dark" ? "dark" : "light";
}

export function useColorTokens() {
  return colors[useColorSchemeName()];
}
