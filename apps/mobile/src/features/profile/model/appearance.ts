import type { KeyValueStorage } from "@/platform/storage";
import { type Appearance, setAppearance } from "@/theme";

export const APPEARANCE_KEY = "marketplace.appearance";

export const APPEARANCES: readonly Appearance[] = ["system", "light", "dark"];

export function parseAppearance(value: unknown): Appearance {
  return APPEARANCES.includes(value as Appearance)
    ? (value as Appearance)
    : "system";
}

type Listener = (appearance: Appearance) => void;

let current: Appearance = "system";
const listeners = new Set<Listener>();

export const appearanceStore = {
  get: (): Appearance => current,
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  apply(appearance: Appearance): void {
    current = appearance;
    setAppearance(appearance);
    for (const listener of listeners) listener(appearance);
  },
};

export async function restoreAppearance(
  storage: KeyValueStorage,
): Promise<Appearance> {
  try {
    const stored = parseAppearance(await storage.getItem(APPEARANCE_KEY));
    if (stored !== "system") appearanceStore.apply(stored);
    return stored;
  } catch {
    return "system";
  }
}

export async function saveAppearance(
  storage: KeyValueStorage,
  appearance: Appearance,
): Promise<void> {
  appearanceStore.apply(appearance);
  try {
    if (appearance === "system") await storage.removeItem(APPEARANCE_KEY);
    else await storage.setItem(APPEARANCE_KEY, appearance);
  } catch {
    return;
  }
}
