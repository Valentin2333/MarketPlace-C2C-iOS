import { ActivityIndicator, View } from "react-native";
import { useColorTokens } from "@/theme";
import { cx } from "./cx";
import { Text } from "./Text";

export type LoadingStateProps = {
  label?: string;
  className?: string;
  testID?: string;
};

export function LoadingState({
  label = "Loading…",
  className,
  testID = "loading-state",
}: LoadingStateProps) {
  const tokens = useColorTokens();
  return (
    <View
      testID={testID}
      className={cx("flex-1 items-center justify-center gap-3 p-8", className)}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
    >
      <ActivityIndicator size="large" color={tokens.tint} />
      <Text variant="subheadline" tone="secondary">
        {label}
      </Text>
    </View>
  );
}
