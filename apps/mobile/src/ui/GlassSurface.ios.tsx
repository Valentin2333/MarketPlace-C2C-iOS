import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { StyleSheet, View } from "react-native";
import { useReduceTransparency } from "@/platform/a11y";
import { useColorSchemeName } from "@/theme";
import { cx } from "./cx";
import {
  type GlassSurfaceProps,
  glassBaseClass,
  shapeClass,
} from "./GlassSurface.types";

export type { GlassSurfaceProps } from "./GlassSurface.types";

const liquidGlass = isLiquidGlassAvailable();

export function GlassSurface({
  children,
  className,
  interactive = false,
  intensity = "regular",
  shape = "rounded",
  ...viewProps
}: GlassSurfaceProps) {
  const reduceTransparency = useReduceTransparency();
  const scheme = useColorSchemeName();

  if (reduceTransparency) {
    return (
      <View
        {...viewProps}
        className={cx(
          glassBaseClass,
          shapeClass[shape],
          "bg-surface",
          className,
        )}
      >
        {children}
      </View>
    );
  }

  if (liquidGlass) {
    return (
      <View
        {...viewProps}
        className={cx("overflow-hidden", shapeClass[shape], className)}
      >
        <GlassView
          glassEffectStyle={intensity}
          isInteractive={interactive}
          colorScheme="auto"
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    );
  }

  return (
    <View
      {...viewProps}
      className={cx(glassBaseClass, shapeClass[shape], className)}
    >
      <BlurView
        tint={
          scheme === "dark"
            ? "systemChromeMaterialDark"
            : "systemChromeMaterialLight"
        }
        intensity={intensity === "clear" ? 40 : 80}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}
