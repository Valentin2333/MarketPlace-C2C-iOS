import { useRouter } from "expo-router";
import { useCallback } from "react";
import { getCurrentPath } from "../model/currentPath";
import {
  LOGIN_PATH,
  parseReturnTo,
  returnToOrDefault,
} from "../model/returnTo";
import { type SessionStatus, sessionStore } from "../model/sessionStore";

export interface RequireAuthOptions {
  returnTo?: string;
}

export type RequireAuth = (options?: RequireAuthOptions) => Promise<boolean>;

function settledStatus(): Promise<SessionStatus> {
  const current = sessionStore.getState().status;
  if (current !== "restoring") return Promise.resolve(current);
  return new Promise((resolve) => {
    const unsubscribe = sessionStore.subscribe((state) => {
      if (state.status === "restoring") return;
      unsubscribe();
      resolve(state.status);
    });
  });
}

export function useRequireAuth(): RequireAuth {
  const router = useRouter();
  return useCallback(
    async (options = {}) => {
      const status = await settledStatus();
      if (status === "signedIn") return true;
      if (status === "signedOut") {
        const returnTo =
          parseReturnTo(options.returnTo) ??
          returnToOrDefault(getCurrentPath());
        router.push({ pathname: LOGIN_PATH, params: { returnTo } });
      }
      return false;
    },
    [router],
  );
}
