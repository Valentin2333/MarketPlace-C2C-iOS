import { View } from "react-native";
import type { ToastFrameProps } from "./ToastFrame.types";

export function ToastFrame({ children, className }: ToastFrameProps) {
  return (
    <View
      accessibilityLiveRegion="polite"
      className={`${className} transition duration-[220ms] ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0`}
    >
      {children}
    </View>
  );
}
