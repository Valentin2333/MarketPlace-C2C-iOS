import type { AppleAuth, AppleSignInResult } from "./appleAuth.types";

export const appleAuth: AppleAuth = {
  isAvailable: async () => false,
  signIn: async (): Promise<AppleSignInResult> => ({ type: "error" }),
  Button: null,
};
