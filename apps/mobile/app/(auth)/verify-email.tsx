import { useLocalSearchParams } from "expo-router";
import { parseEmailToken, VerifyEmailScreen } from "@/features/auth";

export default function VerifyEmailRoute() {
  const params = useLocalSearchParams();
  const token = parseEmailToken(params.token);
  return <VerifyEmailScreen key={token ?? "none"} token={token} />;
}
