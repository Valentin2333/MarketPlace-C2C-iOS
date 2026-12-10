import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { blockedUsersResponseSchema } from "@marketplace/shared/planned";
import { toStrictSchema } from "@marketplace/shared";
import app from "../src/app.js";
import {
  ensureTestCategory,
  registerTestUser,
  resetDatabase,
  setEnv,
  type TestUser,
} from "./helpers.js";
import { delay, openSocket, startWsServer, waitUntil } from "./wsHarness.js";

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

function auth(user: TestUser): [string, string] {
  return ["Authorization", `Bearer ${user.accessToken}`];
}

describe("user blocking (B14)", () => {
  let alice: TestUser;
  let bob: TestUser;
  let listingId: string;

  beforeEach(async () => {
    await resetDatabase();
    const categoryId = await ensureTestCategory();
    alice = await registerTestUser({ name: "Alice" });
    bob = await registerTestUser({ name: "Bob" });
    const listing = await request(app)
      .post("/listings")
      .set(...auth(bob))
      .send({
        title: "Guitar",
        description: "",
        price: 80,
        city: "Sofia",
        categoryId,
      });
    listingId = listing.body.id;
    await request(app)
      .post(`/messages/${listingId}/${bob.id}`)
      .set(...auth(alice))
      .send({ body: "Hi Bob" });
    await request(app)
      .post(`/messages/${listingId}/${alice.id}`)
      .set(...auth(bob))
      .send({ body: "Hi Alice" });
  });

  it("returns 404 for every block endpoint while the flag is off", async () => {
    restore = setEnv({ USER_BLOCKING_ENABLED: undefined });
    const responses = await Promise.all([
      request(app)
        .post(`/users/${bob.id}/block`)
        .set(...auth(alice)),
      request(app)
        .delete(`/users/${bob.id}/block`)
        .set(...auth(alice)),
      request(app)
        .get("/users/me/blocks")
        .set(...auth(alice)),
    ]);
    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Not found" });
    }
  });

  it("blocks idempotently, lists blocks and rejects self or unknown users", async () => {
    restore = setEnv({ USER_BLOCKING_ENABLED: "true" });

    for (let i = 0; i < 2; i++) {
      const block = await request(app)
        .post(`/users/${bob.id}/block`)
        .set(...auth(alice));
      expect(block.status).toBe(204);
    }

    const self = await request(app)
      .post(`/users/${alice.id}/block`)
      .set(...auth(alice));
    expect(self.status).toBe(400);
    expect(self.body).toEqual({ error: "You can't block yourself" });

    const unknown = await request(app)
      .post(`/users/${randomUUID()}/block`)
      .set(...auth(alice));
    expect(unknown.status).toBe(404);

    const list = await request(app)
      .get("/users/me/blocks")
      .set(...auth(alice));
    expect(list.status).toBe(200);
    toStrictSchema(blockedUsersResponseSchema).parse(list.body);
    expect(list.body.users).toHaveLength(1);
    expect(list.body.users[0]).toMatchObject({
      id: bob.id,
      name: "Bob",
      avatarUrl: null,
    });

    const anonymous = await request(app).get("/users/me/blocks");
    expect(anonymous.status).toBe(401);
  });

  it("enforces the block in both directions and unblock restores everything", async () => {
    restore = setEnv({ USER_BLOCKING_ENABLED: "true" });
    await request(app)
      .post(`/users/${bob.id}/block`)
      .set(...auth(alice));

    for (const [sender, receiver] of [
      [alice, bob],
      [bob, alice],
    ]) {
      const send = await request(app)
        .post(`/messages/${listingId}/${receiver.id}`)
        .set(...auth(sender))
        .send({ body: "hello?" });
      expect(send.status).toBe(403);
      expect(send.body).toEqual({
        error: "You can't message this user.",
        code: "USER_BLOCKED",
      });

      const conversations = await request(app)
        .get("/messages/conversations")
        .set(...auth(sender));
      expect(conversations.body.conversations).toEqual([]);

      const unread = await request(app)
        .get("/messages/unread")
        .set(...auth(sender));
      expect(unread.body.unread).toEqual([]);

      const thread = await request(app)
        .get(`/messages/${listingId}/${receiver.id}`)
        .set(...auth(sender));
      expect(thread.body).toEqual({ messages: [] });
    }

    const feed = await request(app)
      .get("/listings")
      .set(...auth(alice));
    expect(feed.body.listings).toEqual([]);
    expect(feed.body.total).toBe(0);
    const anonymousFeed = await request(app).get("/listings");
    expect(anonymousFeed.body.listings).toHaveLength(1);
    const bobFeed = await request(app)
      .get("/listings")
      .set(...auth(bob));
    expect(bobFeed.body.listings).toHaveLength(1);
    const detail = await request(app)
      .get(`/listings/${listingId}`)
      .set(...auth(alice));
    expect(detail.status).toBe(200);
    const profile = await request(app).get(`/users/${bob.id}`);
    expect(profile.status).toBe(200);

    const unblock = await request(app)
      .delete(`/users/${bob.id}/block`)
      .set(...auth(alice));
    expect(unblock.status).toBe(204);

    const conversations = await request(app)
      .get("/messages/conversations")
      .set(...auth(alice));
    expect(conversations.body.conversations).toHaveLength(1);
    const send = await request(app)
      .post(`/messages/${listingId}/${bob.id}`)
      .set(...auth(alice))
      .send({ body: "back" });
    expect(send.status).toBe(201);
  });

  it("does not send message:read across a blocked pair", async () => {
    restore = setEnv({ USER_BLOCKING_ENABLED: "true" });
    const server = await startWsServer();
    const bobSocket = openSocket(server.url(`/ws?token=${bob.accessToken}`));
    expect(await bobSocket.opened).toBe(true);
    try {
      await request(app)
        .post(`/users/${bob.id}/block`)
        .set(...auth(alice));
      const blockedRead = await request(app)
        .patch(`/messages/${listingId}/${bob.id}/read`)
        .set(...auth(alice));
      expect(blockedRead.status).toBe(204);
      await delay(150);
      expect(
        bobSocket.frames.some((frame) => frame.event === "message:read"),
      ).toBe(false);

      await request(app)
        .delete(`/users/${bob.id}/block`)
        .set(...auth(alice));
      await request(app)
        .patch(`/messages/${listingId}/${bob.id}/read`)
        .set(...auth(alice));
      await waitUntil(() =>
        bobSocket.frames.some((frame) => frame.event === "message:read"),
      );
    } finally {
      bobSocket.ws.close();
      await server.close();
    }
  });

  it("ignores existing blocks while the flag is off", async () => {
    restore = setEnv({ USER_BLOCKING_ENABLED: "true" });
    await request(app)
      .post(`/users/${bob.id}/block`)
      .set(...auth(alice));
    restore();
    restore = setEnv({ USER_BLOCKING_ENABLED: undefined });

    const send = await request(app)
      .post(`/messages/${listingId}/${bob.id}`)
      .set(...auth(alice))
      .send({ body: "still works" });
    expect(send.status).toBe(201);
    const feed = await request(app)
      .get("/listings")
      .set(...auth(alice));
    expect(feed.body.listings).toHaveLength(1);
  });
});
