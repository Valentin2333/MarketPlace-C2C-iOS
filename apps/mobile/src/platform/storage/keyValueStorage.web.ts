import type { KeyValueStorage } from "./keyValueStorage.types";

export const keyValueStorage = {
  getItem: async (key) => localStorage.getItem(key),
  setItem: async (key, value) => localStorage.setItem(key, value),
  removeItem: async (key) => localStorage.removeItem(key),
} satisfies KeyValueStorage;
