import { WebSocketServer, WebSocket } from "ws";
import type { IncomingMessage, Server } from "node:http";
import { verifyAuthToken } from "../auth/jwt.js";
import { isAllowedOrigin } from "../http/cors.js";
import { envInt, features } from "../config/env.js";
import { findUserRoleById } from "../db/users.js";

const CLOSE_TOKEN_INVALID = 4401;
const CLOSE_FORBIDDEN = 4403;
const CLOSE_INTERNAL_ERROR = 1011;
const BEARER_PROTOCOL = "bearer";

const connections = new Map<string, Set<WebSocket>>();
const adminSockets = new Set<WebSocket>();
const allSockets = new Set<WebSocket>();

function registerConnection(
  ws: WebSocket,
  userId: string | null,
  role: string | null,
): void {
  allSockets.add(ws);

  if (userId) {
    if (!connections.has(userId)) {
      connections.set(userId, new Set());
    }
    connections.get(userId)?.add(ws);
  }

  if (role === "admin") {
    adminSockets.add(ws);
  }

  const cleanup = () => {
    allSockets.delete(ws);
    adminSockets.delete(ws);
    if (userId) {
      connections.get(userId)?.delete(ws);
      if (connections.get(userId)?.size === 0) {
        connections.delete(userId);
      }
    }
  };

  ws.on("close", cleanup);
  ws.on("error", cleanup);
}

function isAllowedWsOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (isAllowedOrigin(origin)) return true;
  const host = req.headers.host;
  if (!host) return false;
  return origin === `https://${host}` || origin === `http://${host}`;
}

function tokenFromProtocols(header: string | undefined): string | null {
  if (!header) return null;
  const parts = header.split(",").map((part) => part.trim());
  const index = parts.indexOf(BEARER_PROTOCOL);
  if (index === -1) return null;
  return parts[index + 1] || null;
}

type Connection =
  | { kind: "accept"; userId: string | null; role: string | null }
  | { kind: "close"; code: number; reason: string };

async function authenticate(
  token: string | null,
  strict: boolean,
): Promise<Connection> {
  if (!token) return { kind: "accept", userId: null, role: null };

  let payload: { sub: string; role: string };
  try {
    payload = verifyAuthToken(token);
  } catch {
    return strict
      ? { kind: "close", code: CLOSE_TOKEN_INVALID, reason: "token_invalid" }
      : { kind: "accept", userId: null, role: null };
  }

  if (!strict) {
    return { kind: "accept", userId: payload.sub, role: payload.role };
  }

  const role = await findUserRoleById(payload.sub);
  if (role === null) {
    return {
      kind: "close",
      code: CLOSE_TOKEN_INVALID,
      reason: "token_invalid",
    };
  }
  if (role === "banned" && features.banEnforcement()) {
    return { kind: "close", code: CLOSE_FORBIDDEN, reason: "forbidden" };
  }
  return { kind: "accept", userId: payload.sub, role };
}

export interface WebSocketServerHandle {
  wss: WebSocketServer;
  close(): void;
}

function startHeartbeat(wss: WebSocketServer): NodeJS.Timeout | null {
  const intervalMs = envInt("WS_HEARTBEAT_MS", 30_000);
  if (intervalMs === 0) return null;

  const alive = new WeakMap<WebSocket, boolean>();
  wss.on("connection", (ws) => {
    alive.set(ws, true);
    ws.on("pong", () => alive.set(ws, true));
  });

  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, intervalMs);
  timer.unref();
  return timer;
}

export function initWebSocketServer(httpServer: Server): WebSocketServerHandle {
  const wss = new WebSocketServer({
    noServer: true,
    handleProtocols: (protocols) =>
      protocols.has(BEARER_PROTOCOL) ? BEARER_PROTOCOL : false,
  });
  const heartbeat = startHeartbeat(wss);

  httpServer.on("upgrade", (req, socket, head) => {
    if (!req.url?.startsWith("/ws")) {
      socket.destroy();
      return;
    }

    if (!isAllowedWsOrigin(req)) {
      socket.destroy();
      return;
    }

    const url = new URL(req.url, "http://localhost");
    const strict = url.searchParams.get("strict") === "1";
    const token =
      tokenFromProtocols(req.headers["sec-websocket-protocol"]) ??
      url.searchParams.get("token");

    authenticate(token, strict)
      .catch(
        (): Connection => ({
          kind: "close",
          code: CLOSE_INTERNAL_ERROR,
          reason: "internal_error",
        }),
      )
      .then((connection) => {
        if (socket.destroyed) return;
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit("connection", ws, req);
          if (connection.kind === "close") {
            ws.close(connection.code, connection.reason);
            return;
          }
          registerConnection(ws, connection.userId, connection.role);
        });
      });
  });

  const close = () => {
    if (heartbeat) clearInterval(heartbeat);
    for (const ws of wss.clients) ws.terminate();
    wss.close();
  };
  httpServer.on("close", close);

  return { wss, close };
}

export function sendToUser(
  userId: string,
  event: string,
  payload: unknown,
): void {
  const sockets = connections.get(userId);
  if (!sockets) return;

  const message = JSON.stringify({ event, payload });
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}

export function broadcastToAdmins(event: string, payload: unknown): void {
  const message = JSON.stringify({ event, payload });
  for (const ws of adminSockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}

export function broadcastToAll(event: string, payload: unknown): void {
  const message = JSON.stringify({ event, payload });
  for (const ws of allSockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}
