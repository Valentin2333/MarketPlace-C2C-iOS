import type { ReactNode } from "react";
import { Text, View } from "react-native";

export type MessageScreenProps = {
  title: string;
  body: string;
  action?: ReactNode;
};

export function MessageScreen({ title, body, action }: MessageScreenProps) {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-bg p-6">
      <Text
        accessibilityRole="header"
        className="text-center font-semibold text-2xl text-text"
      >
        {title}
      </Text>
      <Text className="text-center text-base text-text-muted">{body}</Text>
      {action}
    </View>
  );
}
