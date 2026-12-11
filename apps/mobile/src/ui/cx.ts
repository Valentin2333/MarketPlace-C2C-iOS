import { Platform, type ViewStyle } from "react-native";

export function cx(
  ...parts: readonly (string | false | null | undefined)[]
): string {
  return parts.filter(Boolean).join(" ");
}

export function placeholderKeys(count: number, prefix: string): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}-${index}`);
}

export const webHitArea =
  "web:before:absolute web:before:-inset-1.5 web:before:content-['']";

export const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-tint focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

export const focusRingInset =
  "outline-none focus-visible:ring-2 focus-visible:ring-tint focus-visible:ring-inset";

export const continuousCorners: ViewStyle | undefined =
  Platform.OS === "ios" ? { borderCurve: "continuous" } : undefined;
