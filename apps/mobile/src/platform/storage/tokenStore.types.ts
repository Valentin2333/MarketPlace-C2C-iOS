export interface TokenStore {
  getRefreshToken(): Promise<string | null>;
  setRefreshToken(token: string | null): Promise<void>;
}

export const REFRESH_TOKEN_KEY = "marketplace.refreshToken";
