import { createContext, useContext } from "react";

export interface AuthGate {
  isSignedIn: () => boolean;
  isOnline: () => boolean;
  requireAuth: (returnTo?: string) => Promise<boolean>;
}

const signedOutGate: AuthGate = {
  isSignedIn: () => false,
  isOnline: () => true,
  requireAuth: async () => false,
};

export const AuthGateContext = createContext<AuthGate>(signedOutGate);

export function useAuthGate(): AuthGate {
  return useContext(AuthGateContext);
}
