import { Stack } from "expo-router";
import { BlockedUsersScreen, moderationCopy } from "@/features/moderation";

export default function BlockedUsersRoute() {
  return (
    <>
      <Stack.Screen options={{ title: moderationCopy.block.title }} />
      <BlockedUsersScreen />
    </>
  );
}
