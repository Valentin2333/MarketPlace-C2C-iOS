import AsyncStorage from "@react-native-async-storage/async-storage";
import type { KeyValueStorage } from "./keyValueStorage.types";

export const keyValueStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
} satisfies KeyValueStorage;
