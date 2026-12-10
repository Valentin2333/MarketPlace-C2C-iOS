import { useSyncExternalStore } from "react";
import type { PanelFilters } from "./filters";

type Listener = () => void;

let applied: PanelFilters | null = null;
const listeners = new Set<Listener>();

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PanelFilters | null {
  return applied;
}

export function submitFilters(panel: PanelFilters): void {
  applied = panel;
  for (const listener of listeners) listener();
}

export function consumeFilters(): PanelFilters | null {
  const value = applied;
  applied = null;
  return value;
}

export function useSubmittedFilters(): PanelFilters | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
