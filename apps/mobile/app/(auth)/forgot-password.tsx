import { useLocalSearchParams } from "expo-router";
import { ForgotPasswordScreen, parseEmailParam } from "@/features/auth";

export default function ForgotPasswordRoute() {
  const params = useLocalSearchParams();
  return <ForgotPasswordScreen email={parseEmailParam(params.email)} />;
}
