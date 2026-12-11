import { useEffect } from "react";
import type { DimensionValue } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { durations } from "@/theme";
import { cx } from "./cx";

export type SkeletonProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  className?: string;
  testID?: string;
};

export function Skeleton({
  width = "100%",
  height = 16,
  className,
  testID,
}: SkeletonProps) {
  const reduceMotion = useReducedMotion();
  const phase = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    phase.value = withRepeat(
      withTiming(1, {
        duration: durations.shimmer / 2,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true,
    );
    return () => cancelAnimation(phase);
  }, [reduceMotion, phase]);

  const shimmer = useAnimatedStyle(() => ({
    opacity: 1 - phase.value * 0.45,
  }));

  return (
    <Animated.View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cx(
        "bg-skeleton",
        !/(^|\s)rounded-/.test(className ?? "") && "rounded-sm",
        className,
      )}
      style={[{ width, height }, reduceMotion ? null : shimmer]}
    />
  );
}
