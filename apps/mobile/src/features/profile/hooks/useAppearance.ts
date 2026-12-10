import { useCallback, useEffect, useSyncExternalStore } from "react";
import { haptics } from "@/platform/haptics";
import { keyValueStorage } from "@/platform/storage";
import type { Appearance } from "@/theme";
import {
  appearanceStore,
  restoreAppearance,
  saveAppearance,
} from "../model/appearance";

export function useAppearance(): [Appearance, (next: Appearance) => void] {
  const appearance = useSyncExternalStore(
    appearanceStore.subscribe,
    appearanceStore.get,
    appearanceStore.get,
  );
  const change = useCallback((next: Appearance) => {
    haptics.selection();
    void saveAppearance(keyValueStorage, next);
  }, []);
  return [appearance, change];
}

export function AppearanceSync() {
  useEffect(() => {
    void restoreAppearance(keyValueStorage);
  }, []);
  return null;
}
