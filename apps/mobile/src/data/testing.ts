import type { FetchLike, TokenStore } from "@marketplace/api-client";
import type { AuthUser } from "@marketplace/shared";
import type { KeyValueStorage, SecureValueStore } from "@/platform/storage";
import { type AppData, createAppData } from "./appData";
import { createServerWakeTracker } from "./serverWake";

export const testUser: AuthUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "ana@example.com",
  name: "Ana",
  city: "Sofia",
  avatarUrl: null,
  role: "user",
  emailVerified: true,
};

export function createMemoryTokenStore(
  initial: string | null = null,
): TokenStore & { value: string | null } {
  const store = {
    value: initial,
    getRefreshToken: async () => store.value,
    setRefreshToken: async (token: string | null) => {
      store.value = token;
    },
  };
  return store;
}

export function createMemorySecureValue(
  initial: string | null = null,
): SecureValueStore & { value: string | null } {
  const store = {
    value: initial,
    get: async () => store.value,
    set: async (value: string | null) => {
      store.value = value;
    },
  };
  return store;
}

export function createMemoryStorage(
  initial: Record<string, string> = {},
): KeyValueStorage & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => {
      values.set(key, value);
    },
    removeItem: async (key) => {
      values.delete(key);
    },
  };
}

export type FakeRoute = { status: number; body?: unknown };

export interface FakeRequest {
  key: string;
  authorization: string | null;
}

export interface FakeFetch extends FetchLike {
  calls: string[];
  requests: FakeRequest[];
}

export function createFakeFetch(
  routes: Record<string, FakeRoute | (() => FakeRoute | Promise<FakeRoute>)>,
): FakeFetch {
  const calls: string[] = [];
  const requests: FakeRequest[] = [];
  const fetch = (async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname;
    const key = `${init.method ?? "GET"} ${path}`;
    calls.push(key);
    const headers = (init.headers ?? {}) as Record<string, string>;
    requests.push({ key, authorization: headers.Authorization ?? null });
    const entry = routes[key];
    const route = typeof entry === "function" ? await entry() : entry;
    const resolved = route ?? { status: 404, body: { error: "Not found" } };
    return {
      status: resolved.status,
      headers: { get: () => null },
      text: async () =>
        resolved.body === undefined ? "" : JSON.stringify(resolved.body),
    } as unknown as Response;
  }) as FakeFetch;
  fetch.calls = calls;
  fetch.requests = requests;
  return fetch;
}

export interface TestAppData {
  data: AppData;
  fetch: FakeFetch;
  tokens: ReturnType<typeof createMemoryTokenStore>;
  snapshot: ReturnType<typeof createMemorySecureValue>;
  storage: ReturnType<typeof createMemoryStorage>;
}

export function createTestAppData(
  options: {
    routes?: Parameters<typeof createFakeFetch>[0];
    refreshToken?: string | null;
    snapshot?: string | null;
    storage?: Record<string, string>;
    appVersion?: string;
  } = {},
): TestAppData {
  const fetch = createFakeFetch(options.routes ?? {});
  const tokens = createMemoryTokenStore(options.refreshToken ?? null);
  const snapshot = createMemorySecureValue(options.snapshot ?? null);
  const storage = createMemoryStorage(
    options.storage ?? { "marketplace.installed": "1" },
  );
  const data = createAppData({
    appVersion: options.appVersion ?? "1.0.0",
    apiUrl: "https://api.test",
    wsUrl: "wss://api.test/ws",
    fetch,
    tokenStore: tokens,
    snapshotStore: snapshot,
    storage,
    serverWake: createServerWakeTracker(),
  });
  return { data, fetch, tokens, snapshot, storage };
}
