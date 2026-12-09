import { SymbolView } from "expo-symbols";
import { View } from "react-native";
import { useColorTokens } from "@/theme";
import { type IconName, type IconProps, icons } from "./icons";

export type { IconProps } from "./icons";

const filledPaths: Partial<Record<IconName, string>> = {
  "heart.fill":
    "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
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
  const path = filledPaths[name];
  if (path) {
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
          viewBox="0 0 24 24"
          fill={tokens[color]}
          aria-hidden="true"
        >
          <path d={path} />
        </svg>
      </View>
    );
  }
  return (
    <SymbolView
      testID={testID}
      name={icons[name]}
      size={size}
      tintColor={tokens[color]}
      role={labelled ? "img" : undefined}
      aria-label={accessibilityLabel}
      aria-hidden={!labelled}
    />
  );
}
