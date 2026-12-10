import { useLocalSearchParams, useRouter } from "expo-router";
import { ReportSheetScreen, routeId } from "@/features/moderation";

export default function ReportUserRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  return (
    <ReportSheetScreen
      kind="user"
      id={routeId(id)}
      onDismiss={() => router.back()}
    />
  );
}
