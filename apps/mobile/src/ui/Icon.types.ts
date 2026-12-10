import type { ColorToken } from "@/theme";
import type { IconName } from "./icons";

export type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorToken;
  accessibilityLabel?: string;
  testID?: string;
};
