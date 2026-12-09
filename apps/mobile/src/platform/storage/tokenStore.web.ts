import { REFRESH_TOKEN_KEY, type TokenStore } from "./tokenStore.types";

export const tokenStore = {
  getRefreshToken: async () => sessionStorage.getItem(REFRESH_TOKEN_KEY),
  setRefreshToken: async (token) => {
    if (token === null) sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    else sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
  },
} satisfies TokenStore;
