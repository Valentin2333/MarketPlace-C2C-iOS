import { useFonts } from "expo-font";
import { appFonts } from "./fonts";

export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(appFonts);
  return loaded || error !== null;
}
