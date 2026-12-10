import { Stack } from "expo-router";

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
      <Stack.Screen name="favorites" options={{ title: "Favorites" }} />
    </Stack>
  );
}
