import {
  type ApiClient,
  createRealtimeClient,
  type RealtimeClient,
  type RealtimeClientOptions,
  realtimeAuthFrom,
} from "@marketplace/api-client";
import {
  applyRealtimeEvent,
  type RealtimeEventContext,
  recoverRealtimeGap,
} from "@marketplace/api-client/query";
import type { QueryClient } from "@tanstack/react-query";
import type { AppLifecycleState } from "@/platform/app-state";
import type { AuthEvents } from "./authEvents";

export type RealtimeContextPatch = Omit<
  RealtimeEventContext,
  "meId" | "isAdmin" | "onNewListing"
>;

export interface RealtimeIdentity {
  signedIn: boolean;
  meId: string | null;
  isAdmin: boolean;
}

export interface AppRealtime {
  client: RealtimeClient;
  setIdentity(identity: RealtimeIdentity): void;
  setContext(patch: RealtimeContextPatch): void;
  newListings: NewListingsFlag;
}

export interface NewListingsFlag {
  get(): boolean;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

function createNewListingsFlag(): NewListingsFlag & { raise(): void } {
  const listeners = new Set<() => void>();
  let available = false;
  const set = (next: boolean) => {
    if (available === next) return;
    available = next;
    for (const listener of [...listeners]) listener();
  };
  return {
    get: () => available,
    raise: () => set(true),
    clear: () => set(false),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export interface AppRealtimeOptions {
  api: ApiClient;
  queryClient: QueryClient;
  url: string;
  strictAuth: () => boolean;
  authEvents: AuthEvents;
  WebSocketImpl?: RealtimeClientOptions["WebSocketImpl"];
}

export function createAppRealtime(options: AppRealtimeOptions): AppRealtime {
  const { queryClient } = options;
  const newListings = createNewListingsFlag();
  let identity: RealtimeIdentity = {
    signedIn: false,
    meId: null,
    isAdmin: false,
  };
  let extra: RealtimeContextPatch = {};

  const client = createRealtimeClient({
    url: options.url,
    ...realtimeAuthFrom(options.api),
    strictAuth: options.strictAuth,
    WebSocketImpl: options.WebSocketImpl,
    onEvent: (event) => {
      applyRealtimeEvent(queryClient, event, {
        ...extra,
        meId: identity.meId,
        isAdmin: identity.isAdmin,
        onNewListing: () => newListings.raise(),
      });
    },
    onOpen: () => {
      void recoverRealtimeGap(queryClient, { isAdmin: identity.isAdmin });
    },
    onSessionExpired: () => options.authEvents.emit("sessionExpired"),
    onForbidden: () => options.authEvents.emit("banned"),
  });

  return {
    client,
    setIdentity(next) {
      identity = next;
    },
    setContext(patch) {
      extra = { ...extra, ...patch };
    },
    newListings,
  };
}

export interface RealtimeLifecycleDeps {
  client: Pick<RealtimeClient, "connect" | "disconnect">;
  initialAppState: AppLifecycleState;
  subscribeToAppState(listener: (state: AppLifecycleState) => void): () => void;
  isOnline(): boolean;
  subscribeToOnline(listener: (online: boolean) => void): () => void;
}

export interface RealtimeLifecycle {
  setSignedIn(signedIn: boolean): void;
  start(): () => void;
}

export function createRealtimeLifecycle(
  deps: RealtimeLifecycleDeps,
): RealtimeLifecycle {
  let signedIn = false;
  let foreground = deps.initialAppState !== "background";
  let online = deps.isOnline();
  let connected = false;

  function sync(): void {
    const wanted = signedIn && foreground && online;
    if (wanted === connected) return;
    connected = wanted;
    if (wanted) deps.client.connect();
    else deps.client.disconnect();
  }

  return {
    setSignedIn(next) {
      signedIn = next;
      sync();
    },
    start() {
      const stopAppState = deps.subscribeToAppState((state) => {
        if (state === "inactive") return;
        foreground = state === "active";
        sync();
      });
      const stopOnline = deps.subscribeToOnline((next) => {
        online = next;
        sync();
      });
      sync();
      return () => {
        stopAppState();
        stopOnline();
        connected = false;
        deps.client.disconnect();
      };
    },
  };
}
