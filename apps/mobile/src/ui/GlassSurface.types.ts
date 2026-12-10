import type { ReactNode } from "react";
import type { ViewProps } from "react-native";

export type GlassSurfaceProps = Omit<ViewProps, "children"> & {
  children?: ReactNode;
  className?: string;
  interactive?: boolean;
  intensity?: "regular" | "clear";
  shape?: "rounded" | "capsule";
};

export const shapeClass = {
  rounded: "rounded-2xl",
  capsule: "rounded-full",
} as const;

export const glassBaseClass = "overflow-hidden border border-separator";
