import { Stack } from "expo-router";
import { brandedHeaderOptions, tabStackScreenOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "favorites",
};

export default function FavoritesLayout() {
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen
        name="favorites"
        options={{ title: "Favorites", ...brandedHeaderOptions }}
      />
    </Stack>
  );
}
