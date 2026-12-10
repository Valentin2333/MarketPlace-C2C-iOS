import { Stack } from "expo-router";
import { ModerationScreen, moderationCopy } from "@/features/moderation";

export default function ModerationRoute() {
  return (
    <>
      <Stack.Screen options={{ title: moderationCopy.admin.title }} />
      <ModerationScreen />
    </>
  );
}
