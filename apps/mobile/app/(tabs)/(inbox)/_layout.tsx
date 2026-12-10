import { Stack } from "expo-router";
import { brandedHeaderOptions } from "@/ui";

export const unstable_settings = {
  initialRouteName: "messages/index",
};

export default function InboxLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="messages/index"
        options={{ title: "Inbox", ...brandedHeaderOptions }}
      />
    </Stack>
  );
}
