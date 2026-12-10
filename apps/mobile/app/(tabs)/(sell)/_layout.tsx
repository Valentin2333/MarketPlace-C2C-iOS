import { Stack } from "expo-router";
import { brandedHeaderOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "sell",
};

export default function SellLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="sell"
        options={{ title: "Sell", ...brandedHeaderOptions }}
      />
    </Stack>
  );
}
