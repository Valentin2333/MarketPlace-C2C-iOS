import { View } from "react-native";
import { Text } from "@/ui";

export type AuthHeaderProps = {
  title: string;
  subtitle?: string;
};

export function AuthHeader({ title, subtitle }: AuthHeaderProps) {
  return (
    <View className="gap-1 pt-2">
      <Text variant="title1" weight="bold" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text tone="secondary">{subtitle}</Text> : null}
    </View>
  );
}
