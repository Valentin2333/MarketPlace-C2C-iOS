import { type GestureResponderEvent, Pressable } from "react-native";
import { cx } from "./cx";
import {
  type PressableScaleProps,
  triggerHaptic,
} from "./PressableScale.types";

export {
  type HapticFeedback,
  type PressableScaleProps,
  triggerHaptic,
} from "./PressableScale.types";

export function PressableScale({
  haptic = "none",
  scaleTo,
  onPress,
  className,
  children,
  ...props
}: PressableScaleProps) {
  const handlePress = (event: GestureResponderEvent) => {
    triggerHaptic(haptic);
    onPress?.(event);
  };
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={onPress ? handlePress : undefined}
      className={cx(
        "outline-none focus-visible:ring-2 focus-visible:ring-tint focus-visible:ring-offset-2",
        scaleTo === 1
          ? "transition-colors"
          : "transition-transform duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:active:opacity-70",
        className,
      )}
    >
      {children}
    </Pressable>
  );
}
