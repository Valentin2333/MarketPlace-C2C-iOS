import type { FontSource } from "expo-font";
import materialSymbols from "expo-symbols/androidWeights/regular";

export const appFonts: Record<string, FontSource> = {
  [materialSymbols.name]: materialSymbols.font,
};
