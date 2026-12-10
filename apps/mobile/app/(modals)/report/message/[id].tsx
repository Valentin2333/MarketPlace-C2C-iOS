import { useLocalSearchParams, useRouter } from "expo-router";
import { ReportSheetScreen, routeId } from "@/features/moderation";

export default function ReportMessageRoute() {
  const router = useRouter();
  const { id, listingId, otherId } = useLocalSearchParams();
  return (
    <ReportSheetScreen
      kind="message"
      id={routeId(id)}
      listingId={routeId(listingId)}
      otherId={routeId(otherId)}
      onDismiss={() => router.back()}
    />
  );
}
