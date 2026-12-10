import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { springs } from "@/theme";
import type { ToastFrameProps } from "./ToastFrame.types";

export function ToastFrame({ children, className }: ToastFrameProps) {
  return (
    <Animated.View
      entering={FadeInDown.springify()
        .damping(springs.gentle.damping)
        .stiffness(springs.gentle.stiffness)}
      exiting={FadeOutDown}
      accessibilityLiveRegion="polite"
      className={className}
    >
      {children}
    </Animated.View>
  );
}
