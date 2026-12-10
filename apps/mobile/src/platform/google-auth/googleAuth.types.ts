export type GoogleClientIds = {
  iosClientId?: string;
  webClientId?: string;
};

export type GoogleSignInResult =
  | { type: "success"; idToken: string }
  | { type: "cancel" }
  | { type: "error" };

export type GoogleIdTokenRequest = {
  ready: boolean;
  signIn(): Promise<GoogleSignInResult>;
};
