import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Text";

export type MessageScreenProps = {
  title: string;
  body: string;
  action?: ReactNode;
};

export function MessageScreen({ title, body, action }: MessageScreenProps) {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-bg p-6">
      <Text variant="title2" align="center">
        {title}
      </Text>
      <Text tone="secondary" align="center">
        {body}
      </Text>
      {action}
    </View>
  );
}
