import { type GestureResponderEvent, Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { durations, pressedScale, springs } from "@/theme";
import {
  type PressableScaleProps,
  triggerHaptic,
} from "./PressableScale.types";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export {
  type HapticFeedback,
  type PressableScaleProps,
  triggerHaptic,
} from "./PressableScale.types";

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
