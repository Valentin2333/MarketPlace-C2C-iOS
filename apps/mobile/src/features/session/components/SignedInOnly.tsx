import type { ReactNode } from "react";
import { useStore } from "zustand";
import { sessionStore } from "../model/sessionStore";

export type SignedInOnlyProps = {
  children: ReactNode;
  fallback?: ReactNode;
};

export function SignedInOnly({ children, fallback = null }: SignedInOnlyProps) {
  const signedIn = useStore(
    sessionStore,
    (state) => state.status === "signedIn",
  );
  return signedIn ? children : fallback;
}
