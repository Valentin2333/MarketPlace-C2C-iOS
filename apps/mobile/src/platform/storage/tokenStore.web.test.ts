import { REFRESH_TOKEN_KEY } from "./tokenStore.types";
import { tokenStore } from "./tokenStore.web";

function createMemoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, String(value));
    },
  };
}

describe("web tokenStore", () => {
  let session: Storage;
  let local: Storage;

  beforeEach(() => {
    session = createMemoryStorage();
    local = createMemoryStorage();
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      value: session,
    });
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: local,
    });
  });

  it("returns null when no token is stored", async () => {
    await expect(tokenStore.getRefreshToken()).resolves.toBeNull();
  });

  it("keeps the refresh token in sessionStorage only", async () => {
    await tokenStore.setRefreshToken("refresh-1");

    expect(session.getItem(REFRESH_TOKEN_KEY)).toBe("refresh-1");
    expect(local.length).toBe(0);
    await expect(tokenStore.getRefreshToken()).resolves.toBe("refresh-1");
  });

  it("removes the token when it is cleared", async () => {
    await tokenStore.setRefreshToken("refresh-1");
    await tokenStore.setRefreshToken(null);

    expect(session.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    await expect(tokenStore.getRefreshToken()).resolves.toBeNull();
  });
});
