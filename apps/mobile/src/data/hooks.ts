import {
  isRealtimeDegraded,
  type RealtimeStatus,
} from "@marketplace/api-client";
import { onlineManager } from "@tanstack/react-query";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { currentAppState, subscribeToAppState } from "@/platform/app-state";
import { useAppData } from "./context";
import {
  createRealtimeLifecycle,
  type RealtimeContextPatch,
  type RealtimeIdentity,
} from "./realtime";

export function useServerWaking(): boolean {
  const { serverWake } = useAppData();
  return useSyncExternalStore(serverWake.subscribe, serverWake.isWaking);
}

export interface RealtimeStatusView {
  status: RealtimeStatus;
  degraded: boolean;
}

export function useRealtimeStatus(): RealtimeStatusView {
  const { realtime } = useAppData();
  const snapshot = useSyncExternalStore(
    realtime.client.subscribe,
    realtime.client.getSnapshot,
  );
  return { status: snapshot.status, degraded: isRealtimeDegraded(snapshot) };
}

export function useRealtimeLifecycle(identity: RealtimeIdentity): void {
  const { realtime } = useAppData();
  const lifecycle = useMemo(
    () =>
      createRealtimeLifecycle({
        client: realtime.client,
        initialAppState: currentAppState(),
        subscribeToAppState,
        isOnline: () => onlineManager.isOnline(),
        subscribeToOnline: (listener) => onlineManager.subscribe(listener),
      }),
    [realtime],
  );
  useEffect(() => lifecycle.start(), [lifecycle]);
  const { signedIn, meId, isAdmin } = identity;
  useEffect(() => {
    realtime.setIdentity({ signedIn, meId, isAdmin });
    lifecycle.setSignedIn(signedIn);
  }, [realtime, lifecycle, signedIn, meId, isAdmin]);
}

export function useSetRealtimeContext(): (patch: RealtimeContextPatch) => void {
  return useAppData().realtime.setContext;
}

export function useNewListingsAvailable(): {
  available: boolean;
  clear: () => void;
} {
  const { newListings } = useAppData().realtime;
  const available = useSyncExternalStore(
    newListings.subscribe,
    newListings.get,
  );
  return { available, clear: newListings.clear };
}
