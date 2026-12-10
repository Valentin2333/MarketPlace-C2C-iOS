import { Stack } from "expo-router";
import { brandedHeaderOptions, sheetOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "listings/index",
};

export default function BrowseLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="listings/index"
        options={{ title: "Browse", ...brandedHeaderOptions }}
      />
      <Stack.Screen
        name="listings/filters"
        options={sheetOptions({ detents: [0.6, 1] })}
      />
    </Stack>
  );
}
