import { useLocalSearchParams } from "expo-router";
import { ThreadScreen } from "@/features/messages";

export default function ThreadRoute() {
  const params = useLocalSearchParams();
  return <ThreadScreen params={params} />;
}
