import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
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

export type AppearanceSyncProps = { onReady?: () => void };

export function AppearanceSync({ onReady }: AppearanceSyncProps) {
  const ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => {
    void restoreAppearance(keyValueStorage).finally(() => ready.current?.());
  }, []);
  return null;
}
