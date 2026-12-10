import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import type {
  AppleAuth,
  AppleSignInButtonProps,
  AppleSignInResult,
} from "./appleAuth.types";

const CANCELED = "ERR_REQUEST_CANCELED";

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

async function signIn(): Promise<AppleSignInResult> {
  try {
    const nonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      nonce,
    );
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken || !credential.authorizationCode) {
      return { type: "error" };
    }
    const name = credential.fullName;
    return {
      type: "success",
      identityToken: credential.identityToken,
      authorizationCode: credential.authorizationCode,
      nonce,
      fullName:
        name && (name.givenName || name.familyName)
          ? {
              givenName: name.givenName ?? null,
              familyName: name.familyName ?? null,
            }
          : null,
    };
  } catch (error) {
    return errorCode(error) === CANCELED
      ? { type: "cancel" }
      : { type: "error" };
  }
}

function AppleSignInButton({
  onPress,
  dark,
  height,
  cornerRadius,
  accessibilityLabel,
}: AppleSignInButtonProps) {
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        dark
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={cornerRadius}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={{ height, width: "100%" }}
    />
  );
}

export const appleAuth = {
  async isAvailable() {
    if (Platform.OS !== "ios") return false;
    try {
      return await AppleAuthentication.isAvailableAsync();
    } catch {
      return false;
    }
  },
  signIn,
  Button: Platform.OS === "ios" ? AppleSignInButton : null,
} satisfies AppleAuth;
