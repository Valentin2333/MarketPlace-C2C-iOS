import { Text, View } from "react-native";

export type SpikeCardProps = {
  title: string;
  body: string;
};

export function SpikeCard({ title, body }: SpikeCardProps) {
  return (
    <View
      testID="spike-card"
      className="gap-2 rounded-xl border border-border bg-surface-solid p-4"
    >
      <Text
        testID="spike-card-title"
        className="font-semibold text-primary text-xl"
      >
        {title}
      </Text>
      <Text testID="spike-card-body" className="text-base text-text-muted">
        {body}
      </Text>
    </View>
  );
}
