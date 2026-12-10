import { useLocalSearchParams } from "expo-router";
import { EditListingScreen, editListingRouteParams } from "@/features/selling";

export default function EditListingRoute() {
  const params = editListingRouteParams.safeParse(useLocalSearchParams());
  return <EditListingScreen id={params.success ? params.data.id : null} />;
}
