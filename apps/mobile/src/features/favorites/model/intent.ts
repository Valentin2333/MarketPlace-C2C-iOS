import { useSyncExternalStore } from "react";

type Listener = () => void;

let pending: string | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): string | null {
  return pending;
}

export function setPendingFavorite(listingId: string | null): void {
  if (pending === listingId) return;
  pending = listingId;
  emit();
}

export function takePendingFavorite(listingId: string): boolean {
  if (pending !== listingId) return false;
  pending = null;
  emit();
  return true;
}

export function usePendingFavorite(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
