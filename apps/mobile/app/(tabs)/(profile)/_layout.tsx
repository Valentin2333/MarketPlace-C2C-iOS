import { Stack } from "expo-router";
import { brandedHeaderOptions, tabStackScreenOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "profile/index",
};

export default function ProfileLayout() {
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen
        name="profile/index"
        options={{ title: "Profile", ...brandedHeaderOptions }}
      />
      <Stack.Screen
        name="profile/edit"
        options={{
          title: "Edit profile",
          presentation: "modal",
          headerLargeTitleEnabled: false,
        }}
      />
      <Stack.Screen name="settings/index" options={{ title: "Settings" }} />
      <Stack.Screen
        name="settings/delete-account"
        options={{ title: "Delete account", headerLargeTitleEnabled: false }}
      />
    </Stack>
  );
}
