import { useLocalSearchParams, useRouter } from "expo-router";
import { ReportSheetScreen, routeId } from "@/features/moderation";

export default function ReportListingRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  return (
    <ReportSheetScreen
      kind="listing"
      id={routeId(id)}
      onDismiss={() => router.back()}
    />
  );
}
