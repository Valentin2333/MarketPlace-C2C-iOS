import { useLocalSearchParams } from "expo-router";
import { flagParam, idParam, ListingDetailScreen } from "@/features/listings";

export default function ListingDetailRoute() {
  const params = useLocalSearchParams<{ id: string; favorite?: string }>();
  return (
    <ListingDetailScreen
      id={idParam(params.id)}
      favoriteIntent={flagParam(params.favorite)}
    />
  );
}
