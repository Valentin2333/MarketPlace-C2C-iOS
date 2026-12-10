import { useMemo } from "react";
import { useStore } from "zustand";
import { type AuthActions, authActions } from "../model/runtime";
import {
  type SessionStatus,
  type SessionUser,
  sessionStore,
} from "../model/sessionStore";

export interface SessionView {
  status: SessionStatus;
  user: SessionUser | null;
  isAdmin: boolean;
}

export function useSession(): SessionView {
  const status = useStore(sessionStore, (state) => state.status);
  const user = useStore(sessionStore, (state) => state.user);
  return useMemo(
    () => ({
      status,
      user,
      isAdmin: status === "signedIn" && user?.role === "admin",
    }),
    [status, user],
  );
}

export function useSessionReady(): boolean {
  return useStore(sessionStore, (state) => state.ready);
}

export function useAuthActions(): AuthActions {
  return authActions;
}
