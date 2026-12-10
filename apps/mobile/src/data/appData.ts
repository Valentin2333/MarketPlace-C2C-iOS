import {
  type ApiClient,
  type ApiLogger,
  createApiClient,
  type FetchLike,
  type RealtimeClientOptions,
  type TokenStore,
} from "@marketplace/api-client";
import {
  createQueryClientDefaults,
  queryKeys,
  registerMutationDefaults,
} from "@marketplace/api-client/query";
import type { ConfigResponse } from "@marketplace/shared/planned";
import { QueryClient } from "@tanstack/react-query";
import type { Persister } from "@tanstack/react-query-persist-client";
import { env } from "@/config/env";
import { addBreadcrumb } from "@/platform/monitoring";
import {
  type KeyValueStorage,
  keyValueStorage,
  type SecureValueStore,
  sessionSnapshotStore,
  tokenStore,
} from "@/platform/storage";
import { type AuthEvents, createAuthEvents } from "./authEvents";
import { createQueryPersister } from "./persistence";
import { type AppRealtime, createAppRealtime } from "./realtime";
import { createServerWakeTracker, type ServerWakeTracker } from "./serverWake";
import {
  createSessionSnapshotRepository,
  type SessionSnapshotRepository,
} from "./sessionSnapshot";

export interface AppData {
  api: ApiClient;
  queryClient: QueryClient;
  persister: Persister;
  realtime: AppRealtime;
  serverWake: ServerWakeTracker;
  authEvents: AuthEvents;
  sessionSnapshot: SessionSnapshotRepository;
  tokenStore: TokenStore;
  storage: KeyValueStorage;
  appVersion: string;
  runtimeVersion: string;
  clearCaches(): Promise<void>;
}

export interface AppDataOptions {
  appVersion: string;
  runtimeVersion?: string;
  apiUrl?: string;
  wsUrl?: string;
  fetch?: FetchLike;
  WebSocketImpl?: RealtimeClientOptions["WebSocketImpl"];
  tokenStore?: TokenStore;
  snapshotStore?: SecureValueStore;
  storage?: KeyValueStorage;
  serverWake?: ServerWakeTracker;
}

const apiLogger: ApiLogger = {
  info: (message, data) =>
    addBreadcrumb({ category: "api", message, level: "info", data }),
  warn: (message, data) =>
    addBreadcrumb({ category: "api", message, level: "warning", data }),
  error: (message, data) =>
    addBreadcrumb({ category: "api", message, level: "error", data }),
};

function cachedStrictAuth(queryClient: QueryClient): boolean {
  const config = queryClient.getQueryData<ConfigResponse>(queryKeys.config());
  return config?.features.wsStrictAuth ?? false;
}

export function createAppData(options: AppDataOptions): AppData {
  const authEvents = createAuthEvents();
  const serverWake = options.serverWake ?? createServerWakeTracker();
  const tokens = options.tokenStore ?? tokenStore;
  const storage = options.storage ?? keyValueStorage;
  const baseFetch: FetchLike =
    options.fetch ?? ((input, init) => globalThis.fetch(input, init));

  const api = createApiClient({
    baseUrl: options.apiUrl ?? env.apiUrl,
    tokenStore: tokens,
    fetch: serverWake.wrapFetch(baseFetch),
    timeoutMs: serverWake.timeoutMs,
    appVersion: options.appVersion,
    onSessionExpired: () => authEvents.emit("sessionExpired"),
    onBanned: () => authEvents.emit("banned"),
    logger: apiLogger,
    configDefaults: { turnstileSiteKey: env.turnstileSiteKey ?? null },
  });

  const queryClient = new QueryClient({
    defaultOptions: createQueryClientDefaults(),
  });
  registerMutationDefaults(queryClient, api);

  const persister = createQueryPersister(storage, {
    hasSession: async () => (await tokens.getRefreshToken()) !== null,
  });

  const realtime = createAppRealtime({
    api,
    queryClient,
    url: options.wsUrl ?? env.wsUrl,
    strictAuth: () => cachedStrictAuth(queryClient),
    authEvents,
    WebSocketImpl: options.WebSocketImpl,
  });

  return {
    api,
    queryClient,
    persister,
    realtime,
    serverWake,
    authEvents,
    sessionSnapshot: createSessionSnapshotRepository(
      options.snapshotStore ?? sessionSnapshotStore,
    ),
    tokenStore: tokens,
    storage,
    appVersion: options.appVersion,
    runtimeVersion: options.runtimeVersion ?? "dev",
    async clearCaches() {
      await queryClient.cancelQueries();
      queryClient.clear();
      await persister.removeClient();
    },
  };
}
