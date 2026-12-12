import { View } from "react-native";
import { Button, Text } from "@/ui";

export type InlineLinkProps = {
  prompt: string;
  label: string;
  onPress: () => void;
};

export function InlineLink({ prompt, label, onPress }: InlineLinkProps) {
  return (
    <View className="flex-row flex-wrap items-center justify-center">
      <Text tone="secondary">{prompt}</Text>
      <Button
        label={label}
        variant="plain"
        size="small"
        className="self-center"
        onPress={onPress}
      />
    </View>
  );
}
