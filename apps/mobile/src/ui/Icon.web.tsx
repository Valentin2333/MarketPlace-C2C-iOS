import { View } from "react-native";
import { useColorTokens } from "@/theme";
import type { IconProps } from "./Icon.types";
import { type IconName, icons } from "./icons";
import { WEB_ICON_VIEWBOX, webIconPaths } from "./icons.web.paths";

export type { IconProps } from "./Icon.types";

const filledPaths: Partial<Record<IconName, { d: string; viewBox: string }>> = {
  "heart.fill": {
    viewBox: "0 0 24 24",
    d: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
  },
};

export function Icon({
  name,
  size = 22,
  color = "label",
  accessibilityLabel,
  testID,
}: IconProps) {
  const tokens = useColorTokens();
  const labelled = accessibilityLabel !== undefined;
  const glyph = filledPaths[name] ?? {
    viewBox: WEB_ICON_VIEWBOX,
    d: webIconPaths[icons[name].web] ?? "",
  };
  return (
    <View
      testID={testID}
      role={labelled ? "img" : undefined}
      aria-label={accessibilityLabel}
      aria-hidden={!labelled}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={glyph.viewBox}
        fill={tokens[color]}
        aria-hidden="true"
        focusable="false"
      >
        <path d={glyph.d} />
      </svg>
    </View>
  );
}
