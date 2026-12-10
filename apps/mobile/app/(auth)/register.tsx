import { useLocalSearchParams } from "expo-router";
import { RegisterScreen } from "@/features/auth";
import { parseReturnTo } from "@/features/session";

export default function RegisterRoute() {
  const params = useLocalSearchParams();
  return <RegisterScreen returnTo={parseReturnTo(params.returnTo)} />;
}
