import type { ReactNode } from "react";
import { useStore } from "zustand";
import { sessionStore } from "../model/sessionStore";

export type AdminOnlyProps = {
  children: ReactNode;
  fallback?: ReactNode;
};

export function AdminOnly({ children, fallback = null }: AdminOnlyProps) {
  const admin = useStore(
    sessionStore,
    (state) => state.status === "signedIn" && state.user?.role === "admin",
  );
  return admin ? children : fallback;
}
