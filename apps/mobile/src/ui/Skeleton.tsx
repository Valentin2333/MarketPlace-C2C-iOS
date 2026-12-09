import type { ReactNode } from "react";
import { View } from "react-native";
import { cx, placeholderKeys } from "./cx";
import { Skeleton } from "./SkeletonBlock";

export { Skeleton, type SkeletonProps } from "./SkeletonBlock";

export type SkeletonGroupProps = {
  children: ReactNode;
  label?: string;
  className?: string;
};

export function SkeletonGroup({
  children,
  label = "Loading",
  className,
}: SkeletonGroupProps) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      className={className}
    >
      {children}
    </View>
  );
}

export type SkeletonTextProps = {
  lines?: number;
  className?: string;
};

export function SkeletonText({ lines = 3, className }: SkeletonTextProps) {
  return (
    <View className={cx("gap-2", className)}>
      {placeholderKeys(lines, "line").map((key, index) => (
        <Skeleton
          key={key}
          height={14}
          width={index === lines - 1 && lines > 1 ? "60%" : "100%"}
        />
      ))}
    </View>
  );
}

export type SkeletonListProps = {
  rows?: number;
  avatar?: boolean;
  label?: string;
};

export function SkeletonList({
  rows = 6,
  avatar = false,
  label,
}: SkeletonListProps) {
  return (
    <SkeletonGroup label={label} className="mx-4 my-4 rounded-lg bg-surface">
      {placeholderKeys(rows, "row").map((key) => (
        <View key={key} className="min-h-14 flex-row items-center gap-3 px-4">
          {avatar ? (
            <Skeleton width={44} height={44} className="rounded-full" />
          ) : null}
          <View className="flex-1 gap-2 py-3">
            <Skeleton height={14} width="70%" />
            <Skeleton height={12} width="40%" />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}
