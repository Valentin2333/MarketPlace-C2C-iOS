import { Stack, useLocalSearchParams } from "expo-router";
import {
  moderationCopy,
  routeId,
  UserReportScreen,
} from "@/features/moderation";

export default function UserReportRoute() {
  const { userId } = useLocalSearchParams();
  return (
    <>
      <Stack.Screen
        options={{
          title: moderationCopy.admin.reportedUser,
          headerLargeTitleEnabled: false,
        }}
      />
      <UserReportScreen userId={routeId(userId)} />
    </>
  );
}
