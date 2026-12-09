import * as SecureStore from "expo-secure-store";
import { REFRESH_TOKEN_KEY, type TokenStore } from "./tokenStore.types";

const keychainOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const tokenStore = {
  getRefreshToken: () =>
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY, keychainOptions),
  setRefreshToken: (token) =>
    token === null
      ? SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, keychainOptions)
      : SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, keychainOptions),
} satisfies TokenStore;
