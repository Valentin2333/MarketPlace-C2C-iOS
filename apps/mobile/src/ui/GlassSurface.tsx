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
  intensity: _intensity,
  shape = "rounded",
  ...viewProps
}: GlassSurfaceProps) {
  return (
    <View
      {...viewProps}
      className={cx(glassBaseClass, shapeClass[shape], "bg-surface", className)}
    >
      {children}
    </View>
  );
}
