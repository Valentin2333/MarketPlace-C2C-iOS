import * as SecureStore from "expo-secure-store";
import { tokenStore } from "./tokenStore.native";
import { REFRESH_TOKEN_KEY } from "./tokenStore.types";

jest.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const secureStore = jest.mocked(SecureStore);
const keychainOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

describe("native tokenStore", () => {
  beforeEach(() => jest.clearAllMocks());

  it("reads the refresh token from the keychain", async () => {
    secureStore.getItemAsync.mockResolvedValue("refresh-1");

    await expect(tokenStore.getRefreshToken()).resolves.toBe("refresh-1");
    expect(secureStore.getItemAsync).toHaveBeenCalledWith(
      REFRESH_TOKEN_KEY,
      keychainOptions,
    );
  });

  it("returns null when no token is stored", async () => {
    secureStore.getItemAsync.mockResolvedValue(null);

    await expect(tokenStore.getRefreshToken()).resolves.toBeNull();
  });

  it("writes the token with after-first-unlock, this-device-only access", async () => {
    await tokenStore.setRefreshToken("refresh-2");

    expect(secureStore.setItemAsync).toHaveBeenCalledWith(
      REFRESH_TOKEN_KEY,
      "refresh-2",
      keychainOptions,
    );
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it("deletes the keychain item when the token is cleared", async () => {
    await tokenStore.setRefreshToken(null);

    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith(
      REFRESH_TOKEN_KEY,
      keychainOptions,
    );
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
  });
});
