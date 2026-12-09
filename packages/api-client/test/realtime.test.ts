import type { WsEvent } from "@marketplace/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildRealtimeUrl,
  createRealtimeClient,
  isRealtimeDegraded,
  type RealtimeClientOptions,
  type RealtimeSnapshot,
  realtimeAuthFrom,
  type WebSocketConstructorLike,
} from "../src/index.ts";
import {
  createLogSpy,
  FakeWebSocket,
  flushPromises,
  IDS,
  json,
  message,
  setupClient,
  signIn,
  tokenPair,
} from "./helpers.ts";

const WS_URL = "wss://api.example.test/ws";

function setup(overrides: Partial<RealtimeClientOptions> = {}) {
  const events: WsEvent[] = [];
  const snapshots: RealtimeSnapshot[] = [];
  const logs = createLogSpy();
  let token = 0;
  const getAccessToken = vi.fn(async () => `access-${token}`);
  const refreshAccessToken = vi.fn(async () => {
    token += 1;
    return `access-${token}`;
  });
  const onSessionExpired = vi.fn();
  const onForbidden = vi.fn();
  const onOpen = vi.fn();
  const client = createRealtimeClient({
    url: WS_URL,
    getAccessToken,
    refreshAccessToken,
    onEvent: (event) => events.push(event),
    WebSocketImpl: FakeWebSocket,
    onSessionExpired,
    onForbidden,
    onOpen,
    logger: logs.logger,
    random: () => 0.5,
    ...overrides,
  });
  client.subscribe((snapshot) => snapshots.push(snapshot));
  return {
    client,
    events,
    snapshots,
    logs,
    getAccessToken,
    refreshAccessToken,
    onSessionExpired,
    onForbidden,
    onOpen,
  };
}

async function connectAndOpen(rt: ReturnType<typeof setup>) {
  rt.client.connect();
  await flushPromises();
  const socket = FakeWebSocket.latest();
  socket.serverOpen();
  return socket;
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeWebSocket.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("realtime client", () => {
  it("accepts DOM-like WebSocket constructors", () => {
    const Impl: WebSocketConstructorLike = FakeWebSocket;
    expect(Impl).toBe(FakeWebSocket);
  });

  it("connects with ?strict=1&token= when the server has no strict auth", async () => {
    const rt = setup();
    rt.client.connect();
    expect(rt.client.getSnapshot().status).toBe("connecting");
    await flushPromises();

    const socket = FakeWebSocket.latest();
    expect(socket.url).toBe(`${WS_URL}?strict=1&token=access-0`);
    expect(socket.protocols).toBeUndefined();

    socket.serverOpen();
    expect(rt.client.getSnapshot()).toEqual({
      status: "open",
      failures: 0,
      stopReason: null,
    });
    expect(rt.onOpen).toHaveBeenCalledOnce();
    expect(rt.snapshots.map((snapshot) => snapshot.status)).toEqual([
      "connecting",
      "open",
    ]);
  });

  it("sends the token as a bearer subprotocol in strict mode", async () => {
    const rt = setup({ strictAuth: () => true });
    rt.client.connect();
    await flushPromises();

    const socket = FakeWebSocket.latest();
    expect(socket.url).toBe(`${WS_URL}?strict=1`);
    expect(socket.protocols).toEqual(["bearer", "access-0"]);
    expect(buildRealtimeUrl(`${WS_URL}?v=2`, "t", false)).toBe(
      `${WS_URL}?v=2&strict=1&token=t`,
    );
  });

  it("refreshes when no access token is available", async () => {
    const rt = setup({ getAccessToken: async () => null });
    rt.client.connect();
    await flushPromises();

    expect(rt.refreshAccessToken).toHaveBeenCalledOnce();
    expect(FakeWebSocket.latest().url).toContain("token=access-1");
  });

  it("stops with session_expired when no token can be obtained", async () => {
    const rt = setup({
      getAccessToken: async () => null,
      refreshAccessToken: async () => null,
    });
    rt.client.connect();
    await flushPromises();

    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(rt.client.getSnapshot()).toEqual({
      status: "closed",
      failures: 0,
      stopReason: "session_expired",
    });
    expect(rt.onSessionExpired).toHaveBeenCalledOnce();
  });

  it("backs off with full jitter capped at 30 s", async () => {
    const rt = setup({ random: () => 0.999 });
    rt.client.connect();
    await flushPromises();
    const delays: number[] = [];

    for (let attempt = 0; attempt < 7; attempt += 1) {
      const socket = FakeWebSocket.latest();
      socket.serverClose(1006);
      expect(rt.client.getSnapshot().status).toBe("backoff");
      const expected = Math.floor(
        0.999 * Math.min(30_000, 1000 * 2 ** attempt),
      );
      delays.push(expected);
      vi.advanceTimersByTime(expected - 1);
      await flushPromises();
      expect(FakeWebSocket.instances).toHaveLength(attempt + 1);
      vi.advanceTimersByTime(1);
      await flushPromises();
      expect(FakeWebSocket.instances).toHaveLength(attempt + 2);
    }

    expect(delays).toEqual([999, 1998, 3996, 7992, 15984, 29970, 29970]);
    expect(rt.client.getSnapshot().failures).toBe(7);
    expect(isRealtimeDegraded(rt.client.getSnapshot())).toBe(true);
  });

  it("uses a random delay between zero and the ceiling", async () => {
    const rt = setup({ random: () => 0 });
    await connectAndOpen(rt);
    FakeWebSocket.latest().serverClose(1001);
    vi.advanceTimersByTime(0);
    await flushPromises();
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it("resets the failure counter only after 30 s of stable connection", async () => {
    const rt = setup();
    rt.client.connect();
    await flushPromises();
    FakeWebSocket.latest().serverClose(1006);
    vi.advanceTimersByTime(30_000);
    await flushPromises();
    FakeWebSocket.latest().serverClose(1012);
    vi.advanceTimersByTime(30_000);
    await flushPromises();
    expect(rt.client.getSnapshot().failures).toBe(2);

    FakeWebSocket.latest().serverOpen();
    expect(rt.client.getSnapshot().failures).toBe(2);
    vi.advanceTimersByTime(29_999);
    expect(rt.client.getSnapshot().failures).toBe(2);
    vi.advanceTimersByTime(1);
    expect(rt.client.getSnapshot()).toEqual({
      status: "open",
      failures: 0,
      stopReason: null,
    });
  });

  it("forces a refresh and reconnects at once after 4401, then gives up on a second 4401", async () => {
    const rt = setup();
    const first = await connectAndOpen(rt);

    first.serverClose(4401);
    await flushPromises();

    expect(rt.refreshAccessToken).toHaveBeenCalledOnce();
    const second = FakeWebSocket.latest();
    expect(second).not.toBe(first);
    expect(second.url).toContain("token=access-1");

    second.serverOpen();
    second.serverClose(4401);
    await flushPromises();

    expect(FakeWebSocket.instances).toHaveLength(2);
    expect(rt.client.getSnapshot().stopReason).toBe("session_expired");
    expect(rt.onSessionExpired).toHaveBeenCalledOnce();
  });

  it("stops on 4403 without reconnecting", async () => {
    const rt = setup();
    const socket = await connectAndOpen(rt);

    socket.serverClose(4403);
    vi.advanceTimersByTime(60_000);
    await flushPromises();

    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(rt.client.getSnapshot()).toEqual({
      status: "closed",
      failures: 0,
      stopReason: "forbidden",
    });
    expect(rt.onForbidden).toHaveBeenCalledOnce();
  });

  it("backs off when the token refresh fails on the network", async () => {
    const rt = setup({
      getAccessToken: async () => {
        throw new Error("offline");
      },
    });
    rt.client.connect();
    await flushPromises();

    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(rt.client.getSnapshot().status).toBe("backoff");
  });

  it("backs off when the socket cannot be constructed", async () => {
    class Throwing extends FakeWebSocket {
      constructor(url: string) {
        super(url);
        throw new Error("bad url");
      }
    }
    const rt = setup({ WebSocketImpl: Throwing });
    rt.client.connect();
    await flushPromises();
    expect(rt.client.getSnapshot().status).toBe("backoff");
  });

  it("keeps exactly one live socket across a fast disconnect and connect", async () => {
    const rt = setup();
    const old = await connectAndOpen(rt);

    rt.client.disconnect();
    expect(old.closedWith).toBe(1000);
    expect(old.onclose).toBeNull();
    expect(rt.client.getSnapshot().stopReason).toBe("disconnected");

    rt.client.connect();
    await flushPromises();
    const fresh = FakeWebSocket.latest();
    fresh.serverOpen();
    old.serverClose(1006);
    vi.advanceTimersByTime(60_000);
    await flushPromises();

    expect(FakeWebSocket.instances).toHaveLength(2);
    expect(rt.client.getSnapshot().status).toBe("open");
  });

  it("ignores a token that arrives after disconnect", async () => {
    let resolveToken: (token: string) => void = () => undefined;
    const rt = setup({
      getAccessToken: () =>
        new Promise<string>((resolve) => {
          resolveToken = resolve;
        }),
    });
    rt.client.connect();
    rt.client.disconnect();
    resolveToken("late");
    await flushPromises();

    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(rt.client.getSnapshot().status).toBe("closed");
  });

  it("connects immediately when asked during backoff and is a no-op while open", async () => {
    const rt = setup();
    rt.client.connect();
    await flushPromises();
    FakeWebSocket.latest().serverClose(1006);
    expect(rt.client.getSnapshot().status).toBe("backoff");

    rt.client.connect();
    await flushPromises();
    expect(FakeWebSocket.instances).toHaveLength(2);
    expect(rt.client.getSnapshot().failures).toBe(0);

    FakeWebSocket.latest().serverOpen();
    rt.client.connect();
    await flushPromises();
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it("delivers parsed events and drops bad frames", async () => {
    const throwing = vi.fn(() => {
      throw new Error("handler bug");
    });
    const rt = setup();
    const socket = await connectAndOpen(rt);
    const newMessage = {
      event: "message:new",
      payload: { listingId: IDS.listing, message: message() },
    };

    socket.serverSend(newMessage);
    socket.serverSend("not json");
    socket.serverSend({ hello: "world" });
    socket.serverSend({ event: "typing:start", payload: {} });
    socket.serverSend({ event: "message:read", payload: { listingId: 1 } });
    socket.serverSend({ event: "message:read", payload: { listingId: 2 } });

    expect(rt.events).toEqual([newMessage]);
    const warnings = rt.logs.entries.filter(
      (entry) => entry.event === "realtime.invalid_payload",
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.data).toEqual({
      event: "message:read",
      issues: ["payload.listingId", "payload.readerId"],
    });
    expect(JSON.stringify(rt.logs.entries)).not.toContain("still available");

    const other = setup({ onEvent: throwing });
    const otherSocket = await connectAndOpen(other);
    otherSocket.serverSend(newMessage);
    expect(throwing).toHaveBeenCalledOnce();
    expect(other.client.getSnapshot().status).toBe("open");
  });

  it("unsubscribes listeners and survives listener errors", async () => {
    const rt = setup();
    const listener = vi.fn(() => {
      throw new Error("listener bug");
    });
    const unsubscribe = rt.client.subscribe(listener);
    rt.client.connect();
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    await flushPromises();
    FakeWebSocket.latest().serverOpen();
    expect(listener).toHaveBeenCalledOnce();
    expect(rt.client.getSnapshot().status).toBe("open");
  });

  it("logs socket errors without acting on them", async () => {
    const rt = setup();
    const socket = await connectAndOpen(rt);
    socket.onerror?.({});
    expect(rt.client.getSnapshot().status).toBe("open");
    expect(
      rt.logs.entries.some((entry) => entry.event === "realtime.socket_error"),
    ).toBe(true);
  });

  it("uses the global WebSocket when none is injected", async () => {
    const original = globalThis.WebSocket;
    globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
    try {
      const client = createRealtimeClient({
        url: WS_URL,
        getAccessToken: () => "token",
        refreshAccessToken: async () => "token",
        onEvent: () => undefined,
      });
      client.connect();
      await flushPromises();
      expect(FakeWebSocket.instances).toHaveLength(1);
      client.disconnect();
    } finally {
      globalThis.WebSocket = original;
    }
  });

  it("wires token access to the api client with the 120 s margin", async () => {
    vi.useRealTimers();
    const api = setupClient();
    await signIn(api, undefined, { ttlSec: 100 });
    const fresh = tokenPair();
    api.fake.on("POST", "/auth/refresh", json(200, fresh));
    const auth = realtimeAuthFrom(api.api);

    await expect(auth.getAccessToken()).resolves.toBe(fresh.accessToken);
    const next = tokenPair();
    api.fake.on("POST", "/auth/refresh", json(200, next));
    await auth.refreshAccessToken();
    expect(api.fake.callsTo("POST", "/auth/refresh")).toHaveLength(2);
  });
});
