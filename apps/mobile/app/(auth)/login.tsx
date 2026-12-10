import { useLocalSearchParams } from "expo-router";
import { LoginScreen, parseEmailParam } from "@/features/auth";
import { parseReturnTo } from "@/features/session";

export default function LoginRoute() {
  const params = useLocalSearchParams();
  return (
    <LoginScreen
      returnTo={parseReturnTo(params.returnTo)}
      email={parseEmailParam(params.email)}
    />
  );
}
