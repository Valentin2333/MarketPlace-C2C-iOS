import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { durations, hitSlopFor, springs } from "@/theme";
import { cx } from "./cx";
import { type HeartButtonProps, heartClass } from "./HeartButton.types";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";

export type { HeartButtonProps } from "./HeartButton.types";

export function HeartButton({
  favorited,
  onToggle,
  addLabel = "Add to favorites",
  removeLabel = "Remove from favorites",
  disabled = false,
  variant = "glass",
}: HeartButtonProps) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: pulse.value }
      : { transform: [{ scale: pulse.value }] },
  );

  const toggle = () => {
    const next = !favorited;
    if (reduceMotion) {
      pulse.value = withSequence(
        withTiming(0.5, { duration: durations.fast / 2 }),
        withTiming(1, { duration: durations.fast / 2 }),
      );
    } else if (next) {
      pulse.value = withSequence(
        withTiming(1.25, { duration: durations.fast / 2 }),
        withSpring(1, springs.bouncy),
      );
    }
    onToggle(next);
  };

  return (
    <PressableScale
      haptic={favorited ? "light" : "medium"}
      disabled={disabled}
      onPress={toggle}
      hitSlop={hitSlopFor(32)}
      accessibilityRole="button"
      accessibilityLabel={favorited ? removeLabel : addLabel}
      accessibilityState={{ selected: favorited, disabled }}
      className={cx(heartClass.base, variant === "glass" && heartClass.glass)}
    >
      <Animated.View style={animatedStyle}>
        <Icon
          name={favorited ? "heart.fill" : "heart"}
          size={18}
          color={favorited ? "danger" : "label"}
        />
      </Animated.View>
    </PressableScale>
  );
}
