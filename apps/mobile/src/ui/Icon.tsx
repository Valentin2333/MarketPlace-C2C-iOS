import { SymbolView } from "expo-symbols";
import { useColorTokens } from "@/theme";
import { type IconProps, icons } from "./icons";

export type { IconProps } from "./icons";

export function Icon({
  name,
  size = 22,
  color = "label",
  accessibilityLabel,
  testID,
}: IconProps) {
  const tokens = useColorTokens();
  const labelled = accessibilityLabel !== undefined;
  return (
    <SymbolView
      testID={testID}
      name={icons[name]}
      size={size}
      tintColor={tokens[color]}
      accessible={labelled}
      accessibilityRole={labelled ? "image" : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!labelled}
      importantForAccessibility={labelled ? "yes" : "no-hide-descendants"}
    />
  );
}
