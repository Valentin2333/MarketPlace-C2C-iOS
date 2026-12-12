import { Stack } from "expo-router";
import { brandedHeaderOptions, tabStackScreenOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "sell",
};

export default function SellLayout() {
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen
        name="sell"
        options={{ title: "Sell", ...brandedHeaderOptions }}
      />
    </Stack>
  );
}
