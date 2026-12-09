import { Stack } from "expo-router";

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
      <Stack.Screen name="listings/index" options={{ title: "Browse" }} />
    </Stack>
  );
}
