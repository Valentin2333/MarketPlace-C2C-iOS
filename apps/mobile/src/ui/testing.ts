import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import { MIN_TARGET } from "@/theme";

type Element = { props: { style?: unknown; hitSlop?: unknown } };

type Insets = { top?: number; bottom?: number; left?: number; right?: number };

function dimension(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

export function targetSize(element: Element): {
  width: number;
  height: number;
} {
  const style =
    StyleSheet.flatten(element.props.style as StyleProp<ViewStyle>) ?? {};
  const slop: Insets =
    typeof element.props.hitSlop === "number"
      ? {
          top: element.props.hitSlop,
          bottom: element.props.hitSlop,
          left: element.props.hitSlop,
          right: element.props.hitSlop,
        }
      : ((element.props.hitSlop as Insets | undefined) ?? {});
  const width = Math.max(dimension(style.width), dimension(style.minWidth));
  const height = Math.max(dimension(style.height), dimension(style.minHeight));
  return {
    width: width + (slop.left ?? 0) + (slop.right ?? 0),
    height: height + (slop.top ?? 0) + (slop.bottom ?? 0),
  };
}

export function expectMinTarget(
  element: Element,
  axes: "both" | "height" = "both",
): void {
  const { width, height } = targetSize(element);
  expect(height).toBeGreaterThanOrEqual(MIN_TARGET);
  if (axes === "both") expect(width).toBeGreaterThanOrEqual(MIN_TARGET);
}
