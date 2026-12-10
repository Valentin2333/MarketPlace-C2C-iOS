import type { ComponentType } from "react";

export type AppleFullName = {
  givenName: string | null;
  familyName: string | null;
};

export type AppleSignInResult =
  | {
      type: "success";
      identityToken: string;
      authorizationCode: string;
      nonce: string;
      fullName: AppleFullName | null;
    }
  | { type: "cancel" }
  | { type: "error" };

export type AppleSignInButtonProps = {
  onPress: () => void;
  dark: boolean;
  height: number;
  cornerRadius: number;
  accessibilityLabel: string;
};

export interface AppleAuth {
  isAvailable(): Promise<boolean>;
  signIn(): Promise<AppleSignInResult>;
  Button: ComponentType<AppleSignInButtonProps> | null;
}
