import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useCallback } from "react";
import { Platform } from "react-native";
import type {
  GoogleClientIds,
  GoogleIdTokenRequest,
  GoogleSignInResult,
} from "./googleAuth.types";

WebBrowser.maybeCompleteAuthSession();

export function googleClientIdFor(ids: GoogleClientIds): string | undefined {
  if (Platform.OS === "ios") return ids.iosClientId;
  if (Platform.OS === "web") return ids.webClientId;
  return undefined;
}

export function useGoogleIdToken(ids: GoogleClientIds): GoogleIdTokenRequest {
  const [request, , promptAsync] = Google.useIdTokenAuthRequest(
    { iosClientId: ids.iosClientId, webClientId: ids.webClientId },
    Platform.OS === "web" ? { path: "login" } : undefined,
  );

  const signIn = useCallback(async (): Promise<GoogleSignInResult> => {
    try {
      const result = await promptAsync();
      if (result.type === "success") {
        const idToken = result.params.id_token;
        return idToken ? { type: "success", idToken } : { type: "error" };
      }
      if (result.type === "cancel" || result.type === "dismiss") {
        return { type: "cancel" };
      }
      return { type: "error" };
    } catch {
      return { type: "error" };
    }
  }, [promptAsync]);

  return { ready: request !== null, signIn };
}
