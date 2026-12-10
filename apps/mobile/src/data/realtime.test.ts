import type {
  ApiClient,
  WebSocketCloseEventLike,
  WebSocketLike,
  WebSocketMessageEventLike,
} from "@marketplace/api-client";
import { queryKeys } from "@marketplace/api-client/query";
import { QueryClient } from "@tanstack/react-query";
import type { AppLifecycleState } from "@/platform/app-state";
import { createAuthEvents } from "./authEvents";
import { createAppRealtime, createRealtimeLifecycle } from "./realtime";

function emitter<T>() {
  const listeners = new Set<(value: T) => void>();
  return {
    subscribe(listener: (value: T) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(value: T) {
      for (const listener of listeners) listener(value);
    },
  };
}

function setup(initialAppState: AppLifecycleState = "active") {
  const client = { connect: jest.fn(), disconnect: jest.fn() };
  const appState = emitter<AppLifecycleState>();
  const online = emitter<boolean>();
  const lifecycle = createRealtimeLifecycle({
    client,
    initialAppState,
    subscribeToAppState: appState.subscribe,
    isOnline: () => true,
    subscribeToOnline: online.subscribe,
  });
  const stop = lifecycle.start();
  return { client, appState, online, lifecycle, stop };
}

describe("realtime lifecycle", () => {
  it("connects only while signed in and in the foreground", () => {
    const { client, lifecycle } = setup();
    expect(client.connect).not.toHaveBeenCalled();

    lifecycle.setSignedIn(true);
    expect(client.connect).toHaveBeenCalledTimes(1);
  });

  it("disconnects on background and reconnects on foreground", () => {
    const { client, lifecycle, appState } = setup();
    lifecycle.setSignedIn(true);

    appState.emit("inactive");
    expect(client.disconnect).not.toHaveBeenCalled();

    appState.emit("background");
    expect(client.disconnect).toHaveBeenCalledTimes(1);

    appState.emit("active");
    expect(client.connect).toHaveBeenCalledTimes(2);
  });

  it("disconnects on sign-out and while offline", () => {
    const { client, lifecycle, online } = setup();
    lifecycle.setSignedIn(true);

    online.emit(false);
    expect(client.disconnect).toHaveBeenCalledTimes(1);
    online.emit(true);
    expect(client.connect).toHaveBeenCalledTimes(2);

    lifecycle.setSignedIn(false);
    expect(client.disconnect).toHaveBeenCalledTimes(2);
  });

  it("does not connect when started in the background", () => {
    const { client, lifecycle } = setup("background");
    lifecycle.setSignedIn(true);
    expect(client.connect).not.toHaveBeenCalled();
  });
});

class FakeSocket implements WebSocketLike {
  static instances: FakeSocket[] = [];
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: WebSocketMessageEventLike) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: WebSocketCloseEventLike) => void) | null = null;
  readonly url: string;
  readonly protocols: string | string[] | undefined;

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = protocols;
    FakeSocket.instances.push(this);
  }

  close(): void {
    this.onclose?.({ code: 1000 });
  }
}

const LISTING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MESSAGE = "33333333-3333-4333-8333-333333333333";
const NEW_LISTING = "99999999-9999-4999-8999-999999999999";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("app realtime", () => {
  beforeEach(() => {
    FakeSocket.instances = [];
  });

  function createRealtime(strict: boolean) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
    });
    const api = {
      getFreshAccessToken: async () => "access-1",
      refreshAccessToken: async () => "access-1",
    } as unknown as ApiClient;
    const authEvents = createAuthEvents();
    const realtime = createAppRealtime({
      api,
      queryClient,
      url: "wss://api.test/ws",
      strictAuth: () => strict,
      authEvents,
      WebSocketImpl: FakeSocket,
    });
    return { realtime, queryClient, authEvents };
  }

  it("uses the bearer subprotocol when the server supports strict auth", async () => {
    const { realtime } = createRealtime(true);
    realtime.client.connect();
    await flush();

    expect(FakeSocket.instances[0]?.protocols).toEqual(["bearer", "access-1"]);
    realtime.client.disconnect();
  });

  it("recovers the gap on open and writes events into the cache", async () => {
    const { realtime, queryClient } = createRealtime(false);
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const thread = queryKeys.messages.thread(LISTING, OTHER);
    queryClient.setQueryData(thread, []);
    realtime.setIdentity({ signedIn: true, meId: ME, isAdmin: false });

    realtime.client.connect();
    await flush();
    const socket = FakeSocket.instances[0];
    expect(socket?.url).toContain("token=access-1");
    socket?.onopen?.({});

    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: queryKeys.messages.conversations() }),
    );

    socket?.onmessage?.({
      data: JSON.stringify({
        event: "message:new",
        payload: {
          listingId: LISTING,
          message: {
            id: MESSAGE,
            sender_id: OTHER,
            receiver_id: ME,
            body: "Hi",
            created_at: "2026-12-10T10:00:00.000Z",
            read_at: null,
          },
        },
      }),
    });

    expect(queryClient.getQueryData(thread)).toEqual([
      expect.objectContaining({ id: MESSAGE }),
    ]);
    realtime.client.disconnect();
  });

  it("raises the new listings flag", async () => {
    const { realtime } = createRealtime(false);
    realtime.client.connect();
    await flush();
    FakeSocket.instances[0]?.onmessage?.({
      data: JSON.stringify({
        event: "listing:new",
        payload: { listingId: NEW_LISTING },
      }),
    });

    expect(realtime.newListings.get()).toBe(true);
    realtime.newListings.clear();
    expect(realtime.newListings.get()).toBe(false);
    realtime.client.disconnect();
  });

  it("reports a forbidden close as a ban", async () => {
    const { realtime, authEvents } = createRealtime(false);
    const listener = jest.fn();
    authEvents.subscribe(listener);
    realtime.client.connect();
    await flush();
    FakeSocket.instances[0]?.onclose?.({ code: 4403 });

    expect(listener).toHaveBeenCalledWith("banned");
  });
});
