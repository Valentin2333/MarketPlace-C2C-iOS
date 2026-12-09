import { type ReactNode, useEffect } from "react";
import { type DimensionValue, View } from "react-native";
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
import { cx, placeholderKeys } from "./cx";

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
      className={cx("rounded-md bg-skeleton", className)}
      style={[{ width, height }, reduceMotion ? null : shimmer]}
    />
  );
}

export type SkeletonGroupProps = {
  children: ReactNode;
  label?: string;
  className?: string;
};

export function SkeletonGroup({
  children,
  label = "Loading",
  className,
}: SkeletonGroupProps) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      className={className}
    >
      {children}
    </View>
  );
}

export type SkeletonTextProps = {
  lines?: number;
  className?: string;
};

export function SkeletonText({ lines = 3, className }: SkeletonTextProps) {
  return (
    <View className={cx("gap-2", className)}>
      {placeholderKeys(lines, "line").map((key, index) => (
        <Skeleton
          key={key}
          height={14}
          width={index === lines - 1 && lines > 1 ? "60%" : "100%"}
        />
      ))}
    </View>
  );
}

export type SkeletonListProps = {
  rows?: number;
  avatar?: boolean;
  label?: string;
};

export function SkeletonList({
  rows = 6,
  avatar = false,
  label,
}: SkeletonListProps) {
  return (
    <SkeletonGroup label={label} className="mx-4 my-4 rounded-lg bg-surface">
      {placeholderKeys(rows, "row").map((key) => (
        <View key={key} className="min-h-14 flex-row items-center gap-3 px-4">
          {avatar ? (
            <Skeleton width={44} height={44} className="rounded-full" />
          ) : null}
          <View className="flex-1 gap-2 py-3">
            <Skeleton height={14} width="70%" />
            <Skeleton height={12} width="40%" />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}
