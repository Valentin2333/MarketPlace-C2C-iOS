import { Stack, useLocalSearchParams } from "expo-router";
import {
  MessageReportScreen,
  moderationCopy,
  routeId,
} from "@/features/moderation";

export default function MessageReportRoute() {
  const { reportId } = useLocalSearchParams();
  return (
    <>
      <Stack.Screen
        options={{
          title: moderationCopy.admin.reportedMessage,
          headerLargeTitleEnabled: false,
        }}
      />
      <MessageReportScreen reportId={routeId(reportId)} />
    </>
  );
}
