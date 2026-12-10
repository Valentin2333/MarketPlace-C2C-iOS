import { setStringAsync } from "expo-clipboard";
import type { Clipboard } from "./clipboard.types";

export const clipboard: Clipboard = {
  available: true,
  async copy(text) {
    try {
      return await setStringAsync(text);
    } catch {
      return false;
    }
  },
};
