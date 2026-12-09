import type {
  AuthUser,
  Conversation,
  ListingDetail,
  ListingSummary,
  Message,
} from "@marketplace/shared";
import { vi } from "vitest";
import {
  type ApiClientOptions,
  type ApiLogger,
  createApiClient,
  type FetchLike,
  type LogData,
  type TokenStore,
  type WebSocketCloseEventLike,
  type WebSocketLike,
  type WebSocketMessageEventLike,
} from "../src/index.ts";

export const BASE_URL = "https://api.example.test";

export const IDS = {
  me: "6f1c1f5e-2b6a-4f0e-9a51-5c2d8b7e1a01",
  other: "0b8d3f2a-91c4-4c7e-8f6d-2a9e4b1c7d02",
  admin: "c3e7a9d1-5b2f-4a8c-9e6d-1f3b5a7c9e03",
  listing: "9a4e2c6b-8d1f-4e3a-b5c7-6d8e0f2a4b04",
  listing2: "4d6f8a0c-2e4b-4c6d-8e0f-1a3c5e7b9d05",
  listing3: "7e9a1c3e-5f7b-4d9f-a1c3-e5f7a9c1e306",
  message: "2f4a6c8e-0b2d-4f6a-8c0e-2b4d6f8a0c07",
  message2: "5c7e9a1b-3d5f-4b7d-9f1b-3d5f7b9d1f08",
  image: "8b0d2f4a-6c8e-4a0c-9e2a-4c6e8a0c2e09",
} as const;

export const me: AuthUser = {
  id: IDS.me,
  email: "maria@example.com",
  name: "Maria",
  city: "Sofia",
  avatarUrl: null,
  role: "user",
  emailVerified: true,
};

export function listingSummary(
  id: string,
  overrides: Partial<ListingSummary> = {},
): ListingSummary {
  return {
    id,
    title: `Listing ${id.slice(0, 4)}`,
    price: 120.5,
    city: "Sofia",
    created_at: "2026-12-01T10:00:00.000Z",
    images: [{ url: "https://pub-dummy.r2.dev/a.jpg", position: 0 }],
    ...overrides,
  };
}

export function listingDetail(
  overrides: Partial<ListingDetail> = {},
): ListingDetail {
  return {
    id: IDS.listing,
    title: "Road bike",
    description: "Lightly used road bike, 56 cm frame.",
    price: 450,
    city: "Plovdiv",
    created_at: "2026-12-01T10:00:00.000Z",
    categoryId: 3,
    category: { name: "Sports" },
    seller: { id: IDS.other, name: "Ivan", avatarUrl: null },
    images: [
      { id: IDS.image, url: "https://pub-dummy.r2.dev/b.jpg", position: 0 },
    ],
    ...overrides,
  };
}

export function message(overrides: Partial<Message> = {}): Message {
  return {
    id: IDS.message,
    sender_id: IDS.other,
    receiver_id: IDS.me,
    body: "Is it still available?",
    created_at: "2026-12-02T09:00:00.000Z",
    read_at: null,
    ...overrides,
  };
}

export function conversation(
  overrides: Partial<Conversation> = {},
): Conversation {
  return {
    listingId: IDS.listing,
    otherId: IDS.other,
    lastBody: "Hello",
    lastAt: "2026-12-02T08:00:00.000Z",
    lastFromMe: false,
    unread: 0,
    listing: { id: IDS.listing, title: "Road bike", imageUrl: null },
    other: { id: IDS.other, name: "Ivan", avatarUrl: null },
    ...overrides,
  };
}

function base64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

export function makeJwt(claims: Record<string, unknown>): string {
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  return `${header}.${base64Url(JSON.stringify(claims))}.signature`;
}

let tokenCounter = 0;

export function accessToken(
  overrides: { role?: string; ttlSec?: number; sub?: string } = {},
): string {
  tokenCounter += 1;
  const iat = Math.floor(Date.now() / 1000);
  return makeJwt({
    sub: overrides.sub ?? IDS.me,
    role: overrides.role ?? "user",
    iat,
    exp: iat + (overrides.ttlSec ?? 900),
    n: tokenCounter,
  });
}

export function tokenPair(overrides: { role?: string; ttlSec?: number } = {}) {
  tokenCounter += 1;
  return {
    accessToken: accessToken(overrides),
    refreshToken: `refresh-${tokenCounter}`.padEnd(96, "0"),
  };
}

export class MemoryTokenStore implements TokenStore {
  token: string | null;
  writes: (string | null)[] = [];

  constructor(token: string | null = null) {
    this.token = token;
  }

  async getRefreshToken(): Promise<string | null> {
    return this.token;
  }

  async setRefreshToken(token: string | null): Promise<void> {
    this.writes.push(token);
    this.token = token;
  }
}

export interface RecordedRequest {
  method: string;
  path: string;
  url: URL;
  headers: Record<string, string>;
  body: unknown;
  signal: AbortSignal | null;
}

type RouteHandler = (
  request: RecordedRequest,
) => Response | Promise<Response> | never;

interface Route {
  method: string;
  path: string;
  handler: RouteHandler;
  once: boolean;
}

export function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function empty(status = 204): Response {
  return new Response(null, { status });
}

export function createFakeFetch() {
  const routes: Route[] = [];
  const calls: RecordedRequest[] = [];

  const fetch: FetchLike = async (input, init) => {
    const url = new URL(input);
    const headers: Record<string, string> = {};
    new Headers(init.headers).forEach((value, key) => {
      headers[key] = value;
    });
    let body: unknown = init.body;
    if (typeof init.body === "string") body = JSON.parse(init.body);
    const request: RecordedRequest = {
      method: init.method ?? "GET",
      path: url.pathname,
      url,
      headers,
      body,
      signal: init.signal ?? null,
    };
    calls.push(request);
    const index = routes.findIndex(
      (route) => route.method === request.method && route.path === url.pathname,
    );
    const route = routes[index];
    if (!route) {
      throw new Error(`Unexpected request ${request.method} ${url.pathname}`);
    }
    if (route.once) routes.splice(index, 1);
    return route.handler(request);
  };

  function add(
    method: string,
    path: string,
    handler: RouteHandler | Response,
    once: boolean,
  ) {
    const resolved: RouteHandler =
      handler instanceof Response ? () => handler.clone() : handler;
    if (once) {
      const firstPersistent = routes.findIndex(
        (route) =>
          route.method === method && route.path === path && !route.once,
      );
      const route = { method, path, handler: resolved, once };
      if (firstPersistent === -1) routes.push(route);
      else routes.splice(firstPersistent, 0, route);
      return;
    }
    routes.push({ method, path, handler: resolved, once });
  }

  return {
    fetch: vi.fn(fetch),
    calls,
    on(method: string, path: string, handler: RouteHandler | Response) {
      add(method, path, handler, false);
    },
    once(method: string, path: string, handler: RouteHandler | Response) {
      add(method, path, handler, true);
    },
    callsTo(method: string, path: string) {
      return calls.filter(
        (call) => call.method === method && call.path === path,
      );
    },
  };
}

export type FakeFetch = ReturnType<typeof createFakeFetch>;

export function createLogSpy() {
  const entries: { level: string; event: string; data: LogData }[] = [];
  const logger: ApiLogger = {
    debug: (event, data) => entries.push({ level: "debug", event, data }),
    info: (event, data) => entries.push({ level: "info", event, data }),
    warn: (event, data) => entries.push({ level: "warn", event, data }),
    error: (event, data) => entries.push({ level: "error", event, data }),
  };
  return { logger, entries };
}

export function setupClient(
  overrides: Partial<ApiClientOptions> & { refreshToken?: string | null } = {},
) {
  const fake = createFakeFetch();
  const tokenStore =
    (overrides.tokenStore as MemoryTokenStore | undefined) ??
    new MemoryTokenStore(overrides.refreshToken ?? null);
  const onSessionExpired = vi.fn();
  const onBanned = vi.fn();
  const logs = createLogSpy();
  const api = createApiClient({
    baseUrl: BASE_URL,
    fetch: fake.fetch,
    onSessionExpired,
    onBanned,
    logger: logs.logger,
    ...overrides,
    tokenStore,
  });
  return { api, fake, tokenStore, onSessionExpired, onBanned, logs };
}

export async function signIn(
  setup: ReturnType<typeof setupClient>,
  user: AuthUser = me,
  overrides: { role?: string; ttlSec?: number } = {},
) {
  const pair = tokenPair(overrides);
  setup.fake.once("POST", "/auth/login", json(200, { user, ...pair }));
  await setup.api.auth.login({ email: user.email, password: "secret-pass" });
  return pair;
}

export class FakeWebSocket implements WebSocketLike {
  static instances: FakeWebSocket[] = [];

  url: string;
  protocols: string | string[] | undefined;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: WebSocketMessageEventLike) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: WebSocketCloseEventLike) => void) | null = null;
  closedWith: number | undefined | null = null;

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = protocols;
    FakeWebSocket.instances.push(this);
  }

  static reset(): void {
    FakeWebSocket.instances = [];
  }

  static latest(): FakeWebSocket {
    const socket = FakeWebSocket.instances.at(-1);
    if (!socket) throw new Error("No socket was created");
    return socket;
  }

  close(code?: number): void {
    this.closedWith = code;
  }

  serverOpen(): void {
    this.onopen?.({});
  }

  serverSend(data: unknown): void {
    this.onmessage?.({
      data: typeof data === "string" ? data : JSON.stringify(data),
    });
  }

  serverClose(code: number): void {
    this.onclose?.({ code });
  }
}

export async function flushPromises(times = 5): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await Promise.resolve();
  }
}
