import type { Conversation, UnreadRow, WsEvent } from "@marketplace/shared";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyRealtimeEvent,
  queryKeys,
  recoverRealtimeGap,
  type ThreadMessage,
} from "../src/query/index.ts";
import { conversation, IDS, message } from "./helpers.ts";

const clients: QueryClient[] = [];

function createQueryClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY } },
  });
  clients.push(client);
  return client;
}

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

const threadKey = queryKeys.messages.thread(IDS.listing, IDS.other);

function seed(client: QueryClient) {
  client.setQueryData<ThreadMessage[]>(threadKey, [
    message({ id: IDS.message, body: "Hi" }),
  ]);
  client.setQueryData<UnreadRow[]>(queryKeys.messages.unread(), []);
  client.setQueryData<Conversation[]>(queryKeys.messages.conversations(), [
    conversation({ listingId: IDS.listing2 }),
    conversation({ unread: 1 }),
  ]);
}

function incoming(id: string = IDS.message2): WsEvent {
  return {
    event: "message:new",
    payload: {
      listingId: IDS.listing,
      message: message({
        id,
        body: "Can you do 400?",
        created_at: "2026-12-04T10:00:00.000Z",
      }),
    },
  };
}

describe("applyRealtimeEvent", () => {
  it("appends an incoming message, adds an unread row and bumps the conversation", () => {
    const client = createQueryClient();
    seed(client);

    const effect = applyRealtimeEvent(client, incoming(), { meId: IDS.me });

    expect(effect).toBe("thread_message");
    expect(
      client.getQueryData<ThreadMessage[]>(threadKey)?.map((m) => m.id),
    ).toEqual([IDS.message, IDS.message2]);
    expect(client.getQueryData(queryKeys.messages.unread())).toEqual([
      { listing_id: IDS.listing, sender_id: IDS.other },
    ]);
    const rows = client.getQueryData<Conversation[]>(
      queryKeys.messages.conversations(),
    );
    expect(rows?.[0]).toMatchObject({
      listingId: IDS.listing,
      lastBody: "Can you do 400?",
      lastAt: "2026-12-04T10:00:00.000Z",
      lastFromMe: false,
      unread: 2,
    });
    expect(rows).toHaveLength(2);
  });

  it("de-duplicates repeated events by message id", () => {
    const client = createQueryClient();
    seed(client);

    applyRealtimeEvent(client, incoming(), { meId: IDS.me });
    const effect = applyRealtimeEvent(client, incoming(), { meId: IDS.me });

    expect(effect).toBe("duplicate");
    expect(client.getQueryData<ThreadMessage[]>(threadKey)).toHaveLength(2);
    expect(
      client.getQueryData<UnreadRow[]>(queryKeys.messages.unread()),
    ).toHaveLength(1);
  });

  it("marks the focused thread read instead of counting it unread", () => {
    const client = createQueryClient();
    seed(client);
    const onMarkThreadRead = vi.fn();

    applyRealtimeEvent(client, incoming(), {
      meId: IDS.me,
      focusedThread: { listingId: IDS.listing, otherId: IDS.other },
      onMarkThreadRead,
    });

    expect(onMarkThreadRead).toHaveBeenCalledWith({
      listingId: IDS.listing,
      otherId: IDS.other,
    });
    expect(client.getQueryData(queryKeys.messages.unread())).toEqual([]);
    expect(
      client.getQueryData<Conversation[]>(
        queryKeys.messages.conversations(),
      )?.[0]?.unread,
    ).toBe(1);
  });

  it("handles the echo of my own message without touching unread", () => {
    const client = createQueryClient();
    seed(client);
    const echo: WsEvent = {
      event: "message:new",
      payload: {
        listingId: IDS.listing,
        message: message({
          id: IDS.message2,
          sender_id: IDS.me,
          receiver_id: IDS.other,
          body: "Sure",
        }),
      },
    };
    client.setQueryData<ThreadMessage[]>(threadKey, (data) => [
      ...(data ?? []),
      {
        ...message({
          id: "local-1",
          sender_id: IDS.me,
          receiver_id: IDS.other,
        }),
        clientId: "local-1",
        status: "sending",
      },
    ]);

    applyRealtimeEvent(client, echo, { meId: IDS.me });

    expect(
      client.getQueryData<ThreadMessage[]>(threadKey)?.map((m) => m.id),
    ).toEqual([IDS.message, IDS.message2, "local-1"]);
    expect(client.getQueryData(queryKeys.messages.unread())).toEqual([]);
    expect(
      client.getQueryData<Conversation[]>(
        queryKeys.messages.conversations(),
      )?.[0],
    ).toMatchObject({ lastFromMe: true, unread: 1 });
  });

  it("invalidates conversations when the thread has no row yet", () => {
    const client = createQueryClient();
    client.setQueryData<Conversation[]>(queryKeys.messages.conversations(), []);

    applyRealtimeEvent(client, incoming(IDS.image), { meId: IDS.me });

    expect(
      client.getQueryState(queryKeys.messages.conversations())?.isInvalidated,
    ).toBe(true);
  });

  it("ignores messages for other users, blocked senders and signed-out state", () => {
    const client = createQueryClient();
    seed(client);
    const stranger: WsEvent = {
      event: "message:new",
      payload: {
        listingId: IDS.listing,
        message: message({ id: IDS.listing3, receiver_id: IDS.admin }),
      },
    };

    expect(applyRealtimeEvent(client, stranger, { meId: IDS.me })).toBe(
      "ignored",
    );
    expect(
      applyRealtimeEvent(client, incoming(IDS.listing3), {
        meId: IDS.me,
        blockedUserIds: new Set([IDS.other]),
      }),
    ).toBe("ignored");
    expect(
      applyRealtimeEvent(client, incoming(IDS.listing3), { meId: null }),
    ).toBe("ignored");
    expect(client.getQueryData<ThreadMessage[]>(threadKey)).toHaveLength(1);
  });

  it("sets read_at on my delivered messages when the other party reads", () => {
    const client = createQueryClient();
    client.setQueryData<ThreadMessage[]>(threadKey, [
      message({ id: IDS.message, sender_id: IDS.me, receiver_id: IDS.other }),
      message({ id: IDS.message2 }),
      {
        ...message({
          id: "local-1",
          sender_id: IDS.me,
          receiver_id: IDS.other,
        }),
        clientId: "local-1",
        status: "sending",
      },
    ]);

    const effect = applyRealtimeEvent(
      client,
      {
        event: "message:read",
        payload: { listingId: IDS.listing, readerId: IDS.other },
      },
      { meId: IDS.me },
    );

    const thread = client.getQueryData<ThreadMessage[]>(threadKey) ?? [];
    expect(effect).toBe("message_read");
    expect(thread[0]?.read_at).not.toBeNull();
    expect(thread[1]?.read_at).toBeNull();
    expect(thread[2]?.read_at).toBeNull();
    expect(
      applyRealtimeEvent(
        client,
        {
          event: "message:read",
          payload: { listingId: IDS.listing, readerId: IDS.other },
        },
        { meId: null },
      ),
    ).toBe("ignored");
  });

  it("flags new listings except the ones this device just created", () => {
    const client = createQueryClient();
    const onNewListing = vi.fn();
    const event: WsEvent = {
      event: "listing:new",
      payload: { listingId: IDS.listing },
    };

    expect(
      applyRealtimeEvent(client, event, {
        meId: IDS.me,
        onNewListing,
        recentlyCreatedListingIds: new Set([IDS.listing]),
      }),
    ).toBe("ignored");
    expect(
      applyRealtimeEvent(client, event, { meId: IDS.me, onNewListing }),
    ).toBe("new_listing");
    expect(onNewListing).toHaveBeenCalledOnce();
  });

  it("invalidates the matching admin list and detail on report:new", () => {
    const client = createQueryClient();
    const keys = [
      queryKeys.admin.reports(),
      queryKeys.admin.report(IDS.listing),
      queryKeys.admin.report(IDS.listing2),
      queryKeys.admin.userReports(),
      queryKeys.admin.userReport(IDS.other),
      queryKeys.admin.messageReports(),
    ];
    for (const key of keys) client.setQueryData(key, []);
    const invalidated = () =>
      keys.map((key) => client.getQueryState(key)?.isInvalidated ?? false);

    expect(
      applyRealtimeEvent(
        client,
        {
          event: "report:new",
          payload: { kind: "listing", listingId: IDS.listing },
        },
        { meId: IDS.me },
      ),
    ).toBe("ignored");
    expect(invalidated()).toEqual([false, false, false, false, false, false]);

    applyRealtimeEvent(
      client,
      {
        event: "report:new",
        payload: { kind: "listing", listingId: IDS.listing },
      },
      { meId: IDS.admin, isAdmin: true },
    );
    expect(invalidated()).toEqual([true, true, false, false, false, false]);

    applyRealtimeEvent(
      client,
      { event: "report:new", payload: { kind: "user", reportedId: IDS.other } },
      { meId: IDS.admin, isAdmin: true },
    );
    applyRealtimeEvent(
      client,
      {
        event: "report:new",
        payload: { kind: "message", reportId: IDS.message },
      },
      { meId: IDS.admin, isAdmin: true },
    );
    expect(invalidated()).toEqual([true, true, false, true, true, true]);
  });

  it("ignores unknown events", () => {
    const client = createQueryClient();
    const unknown = {
      event: "typing:start",
      payload: {},
    } as unknown as WsEvent;
    expect(applyRealtimeEvent(client, unknown, { meId: IDS.me })).toBe(
      "ignored",
    );
  });
});

describe("recoverRealtimeGap", () => {
  it("invalidates messaging and, for admins, moderation caches but not the feed", async () => {
    const client = createQueryClient();
    const keys = [
      queryKeys.messages.conversations(),
      queryKeys.messages.unread(),
      threadKey,
      queryKeys.admin.reports(),
      queryKeys.listings.feed({}),
    ];
    for (const key of keys) client.setQueryData(key, []);

    await recoverRealtimeGap(client);
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual(
      [true, true, true, false, false],
    );

    await recoverRealtimeGap(client, { isAdmin: true });
    expect(client.getQueryState(queryKeys.admin.reports())?.isInvalidated).toBe(
      true,
    );
    expect(
      client.getQueryState(queryKeys.listings.feed({}))?.isInvalidated,
    ).toBe(false);
  });
});
