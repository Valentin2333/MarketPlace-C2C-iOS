import { usePathname, useRouter } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { useStore } from "zustand";
import { useAppData, useRealtimeLifecycle } from "@/data";
import { subscribeToAppState } from "@/platform/app-state";
import { showToast } from "@/ui";
import { setCurrentPath } from "../model/currentPath";
import { LOGIN_PATH, returnToOrDefault } from "../model/returnTo";
import { setActiveSessionController } from "../model/runtime";
import { createSessionController } from "../model/sessionController";
import { sessionStore } from "../model/sessionStore";

export const SESSION_EXPIRED_MESSAGE =
  "Your session expired. Log in again to continue.";

export type SessionProviderProps = {
  children: ReactNode;
  onReady?: () => void;
  restoreLimitMs?: number;
};

function SessionNotices() {
  const notice = useStore(sessionStore, (state) => state.notice);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setCurrentPath(pathname);
  }, [pathname]);

  useEffect(() => {
    if (notice !== "expired") return;
    sessionStore.setState({ notice: null });
    showToast({ message: SESSION_EXPIRED_MESSAGE, tone: "info" });
    router.push({
      pathname: LOGIN_PATH,
      params: { returnTo: returnToOrDefault(pathname) },
    });
  }, [notice, router, pathname]);

  return null;
}

export function SessionProvider({
  children,
  onReady,
  restoreLimitMs,
}: SessionProviderProps) {
  const data = useAppData();
  const [controller] = useState(() => {
    const created = createSessionController({
      data,
      store: sessionStore,
      restoreLimitMs,
    });
    setActiveSessionController(created);
    return created;
  });

  useEffect(() => {
    setActiveSessionController(controller);
    void controller.restore();
    return () => setActiveSessionController(null);
  }, [controller]);

  useEffect(
    () =>
      data.authEvents.subscribe((event) => {
        if (event === "banned") controller.markBanned();
        else void controller.handleSessionExpired();
      }),
    [data, controller],
  );

  useEffect(
    () =>
      subscribeToAppState((state) => {
        if (state === "active") void controller.onForeground();
      }),
    [controller],
  );

  const ready = useStore(sessionStore, (state) => state.ready);
  useEffect(() => {
    if (ready) onReady?.();
  }, [ready, onReady]);

  const status = useStore(sessionStore, (state) => state.status);
  const user = useStore(sessionStore, (state) => state.user);
  useRealtimeLifecycle({
    signedIn: status === "signedIn",
    meId: user?.id ?? null,
    isAdmin: status === "signedIn" && user?.role === "admin",
  });

  return (
    <>
      {children}
      <SessionNotices />
    </>
  );
}
