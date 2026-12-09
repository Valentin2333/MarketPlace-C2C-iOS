import http from "node:http";
import type { AddressInfo } from "node:net";
import WebSocket from "ws";
import app from "../src/app.js";
import {
  initWebSocketServer,
  type WebSocketServerHandle,
} from "../src/ws/server.js";

export interface WsTestServer {
  port: number;
  url: (path?: string) => string;
  close: () => Promise<void>;
}

export async function startWsServer(): Promise<WsTestServer> {
  const server = http.createServer(app);
  const handle: WebSocketServerHandle = initWebSocketServer(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    port,
    url: (path = "/ws") => `ws://127.0.0.1:${port}${path}`,
    close: () =>
      new Promise<void>((resolve) => {
        handle.close();
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

export interface Frame {
  event: string;
  payload: Record<string, unknown>;
}

export interface TestSocket {
  ws: WebSocket;
  frames: Frame[];
  opened: Promise<boolean>;
  closed: Promise<{ code: number; reason: string }>;
}

export function openSocket(
  url: string,
  options: {
    origin?: string;
    protocols?: string[];
    autoPong?: boolean;
  } = {},
): TestSocket {
  const ws = new WebSocket(url, options.protocols ?? [], {
    headers: options.origin ? { Origin: options.origin } : {},
    autoPong: options.autoPong ?? true,
  });
  const frames: Frame[] = [];
  ws.on("message", (data) => {
    frames.push(JSON.parse(String(data)) as Frame);
  });
  ws.on("error", () => {});
  const opened = new Promise<boolean>((resolve) => {
    ws.once("open", () => resolve(true));
    ws.once("close", () => resolve(false));
  });
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.once("close", (code, reason) =>
      resolve({ code, reason: String(reason) }),
    );
  });
  return { ws, frames, opened, closed };
}

export async function waitUntil(
  check: () => boolean,
  timeoutMs = 2000,
): Promise<void> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) {
      throw new Error("Timed out waiting for condition");
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
