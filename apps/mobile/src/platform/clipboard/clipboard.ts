import type { Clipboard } from "./clipboard.types";

function systemClipboard(): { writeText(text: string): Promise<void> } | null {
  if (typeof navigator === "undefined") return null;
  return navigator.clipboard ?? null;
}

export const clipboard: Clipboard = {
  get available() {
    return systemClipboard() !== null;
  },
  async copy(text) {
    const target = systemClipboard();
    if (!target) return false;
    try {
      await target.writeText(text);
      return true;
    } catch {
      return false;
    }
  },
};
