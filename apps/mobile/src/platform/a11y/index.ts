import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, useWindowDimensions } from "react-native";

function useAccessibilityFlag(
  read: () => Promise<boolean>,
  event:
    | "reduceMotionChanged"
    | "reduceTransparencyChanged"
    | "screenReaderChanged",
): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    read()
      .then((value) => {
        if (active) setEnabled(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener(event, (value) =>
      setEnabled(Boolean(value)),
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, [read, event]);
  return enabled;
}

const readReduceTransparency = () =>
  AccessibilityInfo.isReduceTransparencyEnabled();
const readScreenReader = () =>
  Platform.OS === "web"
    ? Promise.resolve(false)
    : AccessibilityInfo.isScreenReaderEnabled();
const readReduceMotion = () => AccessibilityInfo.isReduceMotionEnabled();

export function useReduceMotion(): boolean {
  return useAccessibilityFlag(readReduceMotion, "reduceMotionChanged");
}

export function useReduceTransparency(): boolean {
  return useAccessibilityFlag(
    readReduceTransparency,
    "reduceTransparencyChanged",
  );
}

export function useScreenReaderEnabled(): boolean {
  return useAccessibilityFlag(readScreenReader, "screenReaderChanged");
}

export function useFontScale(): number {
  return useWindowDimensions().fontScale;
}

export const ACCESSIBILITY_FONT_SCALE = 1.8;

export function useIsAccessibilitySize(): boolean {
  return useFontScale() >= ACCESSIBILITY_FONT_SCALE;
}

export function announce(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}
