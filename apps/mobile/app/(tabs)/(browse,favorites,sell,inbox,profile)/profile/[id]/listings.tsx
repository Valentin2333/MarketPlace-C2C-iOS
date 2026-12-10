import { useLocalSearchParams } from "expo-router";
import { idParam, UserListingsScreen } from "@/features/listings";

export default function UserListingsRoute() {
  const params = useLocalSearchParams<{ id: string }>();
  return <UserListingsScreen id={idParam(params.id)} />;
}
