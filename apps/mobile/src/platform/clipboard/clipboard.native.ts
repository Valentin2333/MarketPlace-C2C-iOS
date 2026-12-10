import type { Clipboard } from "./clipboard.types";

export const clipboard: Clipboard = {
  available: false,
  copy: async () => false,
};
