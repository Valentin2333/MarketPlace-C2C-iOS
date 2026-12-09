import { View } from "react-native";
import type { ToastFrameProps } from "./ToastFrame.types";

export function ToastFrame({ children, className }: ToastFrameProps) {
  return (
    <View
      accessibilityLiveRegion="polite"
      className={`${className} transition duration-200 ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none`}
    >
      {children}
    </View>
  );
}
