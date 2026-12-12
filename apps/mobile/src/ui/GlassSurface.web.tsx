import { View } from "react-native";
import { cx } from "./cx";
import {
  type GlassSurfaceProps,
  glassBaseClass,
  shapeClass,
} from "./GlassSurface.types";

export type { GlassSurfaceProps } from "./GlassSurface.types";

export function GlassSurface({
  children,
  className,
  interactive: _interactive,
  intensity = "regular",
  shape = "rounded",
  ...viewProps
}: GlassSurfaceProps) {
  return (
    <View
      {...viewProps}
      className={cx(
        glassBaseClass,
        shapeClass[shape],
        "bg-surface motion-safe:transition-colors",
        intensity === "clear"
          ? "supports-[backdrop-filter]:bg-glass supports-[backdrop-filter]:backdrop-blur-md"
          : "supports-[backdrop-filter]:bg-surface/90 supports-[backdrop-filter]:backdrop-blur-2xl supports-[backdrop-filter]:backdrop-saturate-150",
        className,
      )}
    >
      {children}
    </View>
  );
}
