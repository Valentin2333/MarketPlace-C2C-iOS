import { onlineManager } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRealtimeStatus } from "@/data";
import {
  type AppLifecycleState,
  currentAppState,
  subscribeToAppState,
} from "@/platform/app-state";

const subscribeOnline = (listener: () => void) =>
  onlineManager.subscribe(listener);
const readOnline = () => onlineManager.isOnline();

export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, readOnline, readOnline);
}

export function useAppActive(): boolean {
  const [state, setState] = useState<AppLifecycleState>(currentAppState);
  useEffect(
    () =>
      subscribeToAppState((next) => {
        if (next !== "inactive") setState(next);
      }),
    [],
  );
  return state === "active";
}

export const THREAD_POLL_MS = 10_000;
export const LIST_POLL_MS = 30_000;
const RECONNECTING_DELAY_MS = 3_000;

export interface RealtimeFallback {
  polling: boolean;
  reconnecting: boolean;
}

export function useRealtimeFallback(signedIn: boolean): RealtimeFallback {
  const { status, degraded } = useRealtimeStatus();
  const online = useIsOnline();
  const disconnected = status === "backoff" || status === "closed";
  const polling = signedIn && online && (degraded || disconnected);
  const unhealthy = signedIn && online && status !== "open";
  const [reconnecting, setReconnecting] = useState(false);
  useEffect(() => {
    if (!unhealthy) {
      setReconnecting(false);
      return;
    }
    const timer = setTimeout(
      () => setReconnecting(true),
      RECONNECTING_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [unhealthy]);
  return { polling, reconnecting: unhealthy && reconnecting };
}
