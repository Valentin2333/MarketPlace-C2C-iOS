import { useLocalSearchParams } from "expo-router";
import { parseEmailToken, ResetPasswordScreen } from "@/features/auth";

export default function ResetPasswordRoute() {
  const params = useLocalSearchParams();
  return <ResetPasswordScreen token={parseEmailToken(params.token)} />;
}
