import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import {
  ensureTestCategory,
  registerTestUser,
  resetDatabase,
  setEnv,
  type TestUser,
} from "./helpers.js";
import {
  delay,
  openSocket,
  startWsServer,
  waitUntil,
  type WsTestServer,
} from "./wsHarness.js";

const FRONTEND = "http://localhost:5173";

let server: WsTestServer;
let restore: (() => void) | undefined;

async function stopServer(): Promise<void> {
  await server?.close();
}

afterEach(async () => {
  await stopServer();
  restore?.();
  restore = undefined;
});

function expiredToken(user: TestUser): string {
  return jwt.sign(
    { sub: user.id, role: "user", exp: Math.floor(Date.now() / 1000) - 60 },
    process.env.JWT_SECRET as string,
  );
}

describe("WebSocket origin allowlist (B2, BC-03)", () => {
  beforeEach(async () => {
    restore = setEnv({
      FRONTEND_ORIGIN: FRONTEND,
      CORS_ORIGINS: "http://localhost:8081",
      CORS_ORIGIN_REGEX:
        "^https://marketplace-mobile-[a-z0-9-]+-team\\.vercel\\.app$",
    });
    server = await startWsServer();
  });

  it("accepts no Origin, allowed origins, preview origins and the API's own origin", async () => {
    const origins = [
      undefined,
      FRONTEND,
      "http://localhost:8081",
      "https://marketplace-mobile-pr-12-team.vercel.app",
      `https://127.0.0.1:${server.port}`,
      `http://127.0.0.1:${server.port}`,
    ];
    for (const origin of origins) {
      const socket = openSocket(server.url(), { origin });
      expect(await socket.opened).toBe(true);
      socket.ws.close();
    }
  });

  it("destroys the socket for a foreign origin (close 1006)", async () => {
    for (const origin of [
      "https://evil.example.com",
      "https://someone-else.vercel.app",
    ]) {
      const socket = openSocket(server.url(), { origin });
      expect(await socket.opened).toBe(false);
      expect((await socket.closed).code).toBe(1006);
    }
  });

  it("still rejects paths outside /ws", async () => {
    const socket = openSocket(server.url("/other"));
    expect(await socket.opened).toBe(false);
  });
});

describe("WebSocket auth (B2, BC-06)", () => {
  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase();
    user = await registerTestUser();
    server = await startWsServer();
  });

  it("strict mode closes an expired token with 4401", async () => {
    const socket = openSocket(
      server.url(`/ws?strict=1&token=${expiredToken(user)}`),
    );
    const closed = await socket.closed;
    expect(closed).toEqual({ code: 4401, reason: "token_invalid" });
  });

  it("strict mode with a valid token stays open and receives events", async () => {
    const socket = openSocket(
      server.url(`/ws?strict=1&token=${user.accessToken}`),
    );
    expect(await socket.opened).toBe(true);
    socket.ws.close();
  });

  it("non-strict mode keeps connecting an expired token anonymously", async () => {
    const socket = openSocket(server.url(`/ws?token=${expiredToken(user)}`));
    expect(await socket.opened).toBe(true);
    socket.ws.close();
  });

  it("authenticates with the bearer subprotocol and echoes it", async () => {
    const socket = openSocket(server.url("/ws?strict=1"), {
      protocols: ["bearer", user.accessToken],
    });
    expect(await socket.opened).toBe(true);
    expect(socket.ws.protocol).toBe("bearer");

    const categoryId = await ensureTestCategory();
    const other = await registerTestUser();
    const listing = await request(app)
      .post("/listings")
      .set("Authorization", `Bearer ${other.accessToken}`)
      .send({
        title: "Chair",
        description: "",
        price: 5,
        city: "Sofia",
        categoryId,
      });
    await request(app)
      .post(`/messages/${listing.body.id}/${user.id}`)
      .set("Authorization", `Bearer ${other.accessToken}`)
      .send({ body: "hello" });

    await waitUntil(() =>
      socket.frames.some((frame) => frame.event === "message:new"),
    );
    socket.ws.close();
  });

  it("strict mode without a token connects anonymously and only gets public events", async () => {
    const anonymous = openSocket(server.url("/ws?strict=1"));
    const receiver = openSocket(
      server.url(`/ws?strict=1&token=${user.accessToken}`),
    );
    expect(await anonymous.opened).toBe(true);
    expect(await receiver.opened).toBe(true);

    const categoryId = await ensureTestCategory();
    const other = await registerTestUser();
    const listing = await request(app)
      .post("/listings")
      .set("Authorization", `Bearer ${other.accessToken}`)
      .send({
        title: "Lamp",
        description: "",
        price: 8,
        city: "Sofia",
        categoryId,
      });
    await request(app)
      .post(`/messages/${listing.body.id}/${user.id}`)
      .set("Authorization", `Bearer ${other.accessToken}`)
      .send({ body: "private hello" });
    await request(app)
      .patch(`/messages/${listing.body.id}/${other.id}/read`)
      .set("Authorization", `Bearer ${user.accessToken}`);
    await request(app)
      .post(`/listings/${listing.body.id}/reports`)
      .set("Authorization", `Bearer ${user.accessToken}`)
      .send({ reason: "scam" });

    await waitUntil(() =>
      receiver.frames.some((frame) => frame.event === "message:new"),
    );
    await waitUntil(() =>
      anonymous.frames.some((frame) => frame.event === "listing:new"),
    );
    await delay(150);
    expect(
      [...new Set(anonymous.frames.map((frame) => frame.event))].sort(),
    ).toEqual(["listing:new"]);
    anonymous.ws.close();
    receiver.ws.close();
  });

  it("strict mode with an invalid subprotocol token closes with 4401", async () => {
    const socket = openSocket(server.url("/ws?strict=1"), {
      protocols: ["bearer", "not.a.jwt"],
    });
    expect((await socket.closed).code).toBe(4401);
  });

  it("strict mode closes a banned user with 4403 when ban enforcement is on", async () => {
    restore = setEnv({ BAN_ENFORCEMENT_ENABLED: "true" });
    await pool.query("UPDATE users SET role = 'banned' WHERE id = $1", [
      user.id,
    ]);
    const socket = openSocket(
      server.url(`/ws?strict=1&token=${user.accessToken}`),
    );
    expect(await socket.closed).toEqual({ code: 4403, reason: "forbidden" });
  });

  it("strict mode keeps a banned user connected while enforcement is off", async () => {
    restore = setEnv({ BAN_ENFORCEMENT_ENABLED: undefined });
    await pool.query("UPDATE users SET role = 'banned' WHERE id = $1", [
      user.id,
    ]);
    const socket = openSocket(
      server.url(`/ws?strict=1&token=${user.accessToken}`),
    );
    expect(await socket.opened).toBe(true);
    socket.ws.close();
  });
});

describe("message:new echo to the sender's other sockets (B2, BC-05)", () => {
  beforeEach(async () => {
    await resetDatabase();
    server = await startWsServer();
  });

  it("delivers one event to each of the sender's and receiver's sockets", async () => {
    const categoryId = await ensureTestCategory();
    const alice = await registerTestUser();
    const bob = await registerTestUser();
    const listing = await request(app)
      .post("/listings")
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({
        title: "Desk",
        description: "",
        price: 30,
        city: "Sofia",
        categoryId,
      });

    const aliceOne = openSocket(server.url(`/ws?token=${alice.accessToken}`));
    const aliceTwo = openSocket(server.url(`/ws?token=${alice.accessToken}`));
    const bobSocket = openSocket(server.url(`/ws?token=${bob.accessToken}`));
    await Promise.all([aliceOne.opened, aliceTwo.opened, bobSocket.opened]);

    const sent = await request(app)
      .post(`/messages/${listing.body.id}/${bob.id}`)
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ body: "Is it available?" });
    expect(sent.status).toBe(201);

    const isMessage = (frame: { event: string }) =>
      frame.event === "message:new";
    await waitUntil(
      () =>
        aliceOne.frames.some(isMessage) &&
        aliceTwo.frames.some(isMessage) &&
        bobSocket.frames.some(isMessage),
    );
    await delay(50);

    for (const socket of [aliceOne, aliceTwo, bobSocket]) {
      const events = socket.frames.filter(isMessage);
      expect(events).toHaveLength(1);
      expect(events[0].payload).toEqual({
        listingId: listing.body.id,
        message: sent.body.message,
      });
      socket.ws.close();
    }
  });
});

describe("WebSocket heartbeat (B2, BC-04)", () => {
  it("terminates a socket that never answers pings and keeps live ones", async () => {
    restore = setEnv({ WS_HEARTBEAT_MS: "40" });
    server = await startWsServer();

    const silent = openSocket(server.url(), { autoPong: false });
    const live = openSocket(server.url());
    await Promise.all([silent.opened, live.opened]);

    const closed = await silent.closed;
    expect(closed.code).toBe(1006);

    await delay(150);
    expect(live.ws.readyState).toBe(live.ws.OPEN);
    live.ws.close();
  });

  it("does not ping when WS_HEARTBEAT_MS is 0", async () => {
    restore = setEnv({ WS_HEARTBEAT_MS: "0" });
    server = await startWsServer();

    const silent = openSocket(server.url(), { autoPong: false });
    expect(await silent.opened).toBe(true);
    let pinged = false;
    silent.ws.on("ping", () => {
      pinged = true;
    });
    await delay(150);
    expect(pinged).toBe(false);
    expect(silent.ws.readyState).toBe(silent.ws.OPEN);
    silent.ws.close();
  });
});
