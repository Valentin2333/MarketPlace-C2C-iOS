import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { durations } from "@/theme";
import type { ToastFrameProps } from "./ToastFrame.types";

const entering = FadeInDown.duration(durations.base).withInitialValues({
  opacity: 0,
  transform: [{ translateY: 8 }],
});

const exiting = FadeOut.duration(durations.fast);

export function ToastFrame({ children, className }: ToastFrameProps) {
  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      accessibilityLiveRegion="polite"
      className={className}
    >
      {children}
    </Animated.View>
  );
}
