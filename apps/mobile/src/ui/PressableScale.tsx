import type { ReactNode } from "react";
import {
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { haptics, type ImpactStrength } from "@/platform/haptics";
import { durations, pressedScale, springs } from "@/theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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

export function PressableScale({
  haptic = "none",
  scaleTo = pressedScale,
  onPress,
  onPressIn,
  onPressOut,
  style,
  children,
  ...props
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: 1 - pressed.value * 0.35 }
      : { transform: [{ scale: 1 - pressed.value * (1 - scaleTo) }] },
  );

  const animateTo = (value: number) => {
    pressed.value = reduceMotion
      ? withTiming(value, { duration: durations.fast })
      : withSpring(value, springs.snappy);
  };

  const handlePress = (event: GestureResponderEvent) => {
    triggerHaptic(haptic);
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPress={onPress ? handlePress : undefined}
      onPressIn={(event) => {
        animateTo(1);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animateTo(0);
        onPressOut?.(event);
      }}
      style={[animatedStyle, style]}
    >
      {children}
    </AnimatedPressable>
  );
}
