import type { ColorToken } from "@/theme";

const mutedTile: Partial<Record<ColorToken, string>> = {
  tint: "bg-tint-muted",
  success: "bg-success-muted",
  warning: "bg-warning-muted",
  danger: "bg-danger-muted",
  info: "bg-info-muted",
};

export function tileBackgroundClass(color: ColorToken): string {
  return mutedTile[color] ?? "bg-fill";
}
