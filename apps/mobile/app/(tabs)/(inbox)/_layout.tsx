import { Stack } from "expo-router";
import { brandedHeaderOptions, tabStackScreenOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "messages/index",
};

export default function InboxLayout() {
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen
        name="messages/index"
        options={{ title: "Inbox", ...brandedHeaderOptions }}
      />
    </Stack>
  );
}
