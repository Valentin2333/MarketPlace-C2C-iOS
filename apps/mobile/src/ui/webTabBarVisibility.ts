import { useSyncExternalStore } from "react";

let hidden = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot() {
  return hidden;
}

export function setWebTabBarHidden(next: boolean) {
  if (hidden === next) return;
  hidden = next;
  for (const listener of listeners) listener();
}

export function useWebTabBarHidden(): boolean {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
