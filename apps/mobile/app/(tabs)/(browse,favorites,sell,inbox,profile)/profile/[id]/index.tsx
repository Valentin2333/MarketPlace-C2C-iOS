import { useLocalSearchParams } from "expo-router";
import { idParam, PublicProfileScreen } from "@/features/listings";

export default function PublicProfileRoute() {
  const params = useLocalSearchParams<{ id: string }>();
  return <PublicProfileScreen id={idParam(params.id)} />;
}
