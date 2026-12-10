import type { ReactNode } from "react";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { haptics, type ImpactStrength } from "@/platform/haptics";

export type HapticFeedback = ImpactStrength | "selection" | "none";

export type PressableScaleProps = Omit<PressableProps, "children" | "style"> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  className?: string;
  haptic?: HapticFeedback;
  scaleTo?: number;
};

export function triggerHaptic(feedback: HapticFeedback): void {
  if (feedback === "none") return;
  if (feedback === "selection") haptics.selection();
  else haptics.impact(feedback);
}
