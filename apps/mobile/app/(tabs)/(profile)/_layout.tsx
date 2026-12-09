import { Stack } from "expo-router";

export const unstable_settings = {
  initialRouteName: "profile/index",
};

export default function ProfileLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="profile/index" options={{ title: "Profile" }} />
    </Stack>
  );
}
