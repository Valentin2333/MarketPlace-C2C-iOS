import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import { continuousCorners, cx } from "./cx";
import { PressableScale } from "./PressableScale";

export type CardProps = Omit<ViewProps, "children"> & {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  elevated?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

export function Card({
  children,
  className,
  padded = true,
  elevated = false,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  ...viewProps
}: CardProps) {
  const cardClass = cx(
    "rounded-xl border border-separator",
    elevated ? "bg-elevated shadow-md" : "bg-surface",
    padded && "p-4",
    className,
  );
  if (onPress) {
    return (
      <PressableScale
        testID={viewProps.testID}
        onPress={onPress}
        haptic="none"
        scaleTo={0.98}
        style={continuousCorners}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        className={cx(cardClass, "hover:opacity-95")}
      >
        {children}
      </PressableScale>
    );
  }
  return (
    <View
      {...viewProps}
      accessibilityLabel={accessibilityLabel}
      className={cardClass}
      style={[continuousCorners, viewProps.style]}
    >
      {children}
    </View>
  );
}
