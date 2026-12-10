import { useLocalSearchParams } from "expo-router";
import {
  CheckEmailScreen,
  parseCheckEmailReason,
  parseEmailParam,
} from "@/features/auth";

export default function CheckEmailRoute() {
  const params = useLocalSearchParams();
  return (
    <CheckEmailScreen
      email={parseEmailParam(params.email)}
      reason={parseCheckEmailReason(params.reason)}
    />
  );
}
