import {
  SESSION_SNAPSHOT_KEY,
  type SecureValueStore,
} from "./sessionSnapshotStore.types";

export const sessionSnapshotStore = {
  get: async () => sessionStorage.getItem(SESSION_SNAPSHOT_KEY),
  set: async (value) => {
    if (value === null) sessionStorage.removeItem(SESSION_SNAPSHOT_KEY);
    else sessionStorage.setItem(SESSION_SNAPSHOT_KEY, value);
  },
} satisfies SecureValueStore;
