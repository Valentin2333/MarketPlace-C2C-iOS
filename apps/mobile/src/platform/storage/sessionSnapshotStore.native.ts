import * as SecureStore from "expo-secure-store";
import {
  SESSION_SNAPSHOT_KEY,
  type SecureValueStore,
} from "./sessionSnapshotStore.types";

const keychainOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const sessionSnapshotStore = {
  get: () => SecureStore.getItemAsync(SESSION_SNAPSHOT_KEY, keychainOptions),
  set: (value) =>
    value === null
      ? SecureStore.deleteItemAsync(SESSION_SNAPSHOT_KEY, keychainOptions)
      : SecureStore.setItemAsync(SESSION_SNAPSHOT_KEY, value, keychainOptions),
} satisfies SecureValueStore;
