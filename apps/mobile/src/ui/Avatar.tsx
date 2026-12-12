import { Image } from "expo-image";
import { View } from "react-native";
import { cx } from "./cx";
import { Text, type TextVariant } from "./Text";

export type AvatarSize = "small" | "medium" | "large" | "xlarge";

export type AvatarProps = {
  name: string;
  uri?: string | null;
  size?: AvatarSize;
  decorative?: boolean;
  className?: string;
};

const pixels: Record<AvatarSize, number> = {
  small: 32,
  medium: 44,
  large: 64,
  xlarge: 96,
};

const initialsVariant: Record<AvatarSize, TextVariant> = {
  small: "footnote",
  medium: "headline",
  large: "title2",
  xlarge: "title1",
};

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase() || "?";
}

export function Avatar({
  name,
  uri,
  size = "medium",
  decorative = false,
  className,
}: AvatarProps) {
  const dimension = pixels[size];
  return (
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityLabel={decorative ? undefined : name}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? "no-hide-descendants" : "yes"}
      accessibilityIgnoresInvertColors
      className={cx(
        "items-center justify-center overflow-hidden rounded-full bg-tint-muted",
        className,
      )}
      style={{ width: dimension, height: dimension }}
    >
      {uri ? (
        <>
          <Image
            source={{ uri }}
            style={{ width: dimension, height: dimension }}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={uri}
            transition={150}
            accessible={false}
          />
          <View
            pointerEvents="none"
            className="absolute inset-0 rounded-full border border-separator"
          />
        </>
      ) : (
        <Text
          variant={initialsVariant[size]}
          tone="tint"
          weight="semibold"
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {initialsOf(name)}
        </Text>
      )}
    </View>
  );
}
