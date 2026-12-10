import { Stack } from "expo-router";
import { brandedHeaderOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "favorites",
};

export default function FavoritesLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="favorites"
        options={{ title: "Favorites", ...brandedHeaderOptions }}
      />
    </Stack>
  );
}
