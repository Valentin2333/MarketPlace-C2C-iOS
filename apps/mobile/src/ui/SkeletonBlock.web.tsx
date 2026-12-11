import type { DimensionValue } from "react-native";
import { View } from "react-native";
import { cx } from "./cx";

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
  return (
    <View
      testID={testID}
      aria-hidden
      className={cx(
        "animate-pulse bg-skeleton motion-reduce:animate-none",
        !/(^|\s)rounded-/.test(className ?? "") && "rounded-sm",
        className,
      )}
      style={{ width, height }}
    />
  );
}
