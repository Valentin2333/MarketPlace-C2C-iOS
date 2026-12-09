import type { ReactNode } from "react";
import { ScrollView, Text } from "react-native";

export type PlaceholderScreenProps = {
  description: string;
  children?: ReactNode;
};

export function PlaceholderScreen({
  description,
  children,
}: PlaceholderScreenProps) {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-bg"
      contentContainerClassName="gap-4 p-4 pb-32"
    >
      <Text className="text-base text-text-muted">{description}</Text>
      {children}
    </ScrollView>
  );
}
