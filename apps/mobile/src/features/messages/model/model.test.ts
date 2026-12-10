import type { ThreadMessage } from "@marketplace/api-client/query";
import { me, message } from "../testing";
import { blockedIdsFrom } from "./blocks";
import { formatInboxTime, formatPrice, previewText } from "./format";
import { bubbleLabel, conversationRowLabel } from "./labels";
import { isValidThread, threadRouteParams } from "./params";
import {
  buildThreadItems,
  latestIncomingId,
  type ThreadMessageItem,
} from "./threadItems";
import { combineThread, mergeLiveThread } from "./threadPages";

const now = new Date(2026, 11, 10, 15, 0, 0);
const locale = "en-US";

function at(day: number, hour: number, minute = 0): string {
  return new Date(2026, 11, day, hour, minute).toISOString();
}

describe("formatInboxTime", () => {
  it("uses Now, minutes, clock time, Yesterday and dates", () => {
    expect(
      formatInboxTime(
        new Date(now.getTime() - 10_000).toISOString(),
        now,
        locale,
      ),
    ).toBe("Now");
    expect(
      formatInboxTime(
        new Date(now.getTime() - 5 * 60_000).toISOString(),
        now,
        locale,
      ),
    ).toBe("5m");
    expect(formatInboxTime(at(10, 9, 5), now, locale)).toMatch(/9:05/);
    expect(formatInboxTime(at(9, 9), now, locale)).toBe("Yesterday");
    expect(
      formatInboxTime(new Date(2026, 6, 3).toISOString(), now, locale),
    ).toBe("Jul 3");
    expect(
      formatInboxTime(new Date(2025, 6, 3).toISOString(), now, locale),
    ).toBe("Jul 3, 2025");
  });
});

describe("formatPrice and previewText", () => {
  it("formats euros and the request fallback", () => {
    expect(formatPrice(120, locale)).toBe("€120");
    expect(formatPrice(null, locale)).toBe("Price on request");
  });

  it("prefixes own previews and flattens whitespace", () => {
    expect(previewText("Sure,\n tomorrow", true)).toBe("You: Sure, tomorrow");
    expect(previewText("Hi", false)).toBe("Hi");
  });
});

describe("buildThreadItems", () => {
  const messages: ThreadMessage[] = [
    message(1, "other", "Hi! Is it available?", at(9, 14, 0)),
    message(2, "other", "Still there?", at(9, 14, 2)),
    message(3, "me", "Yes", at(10, 10, 0), at(10, 10, 1)),
    message(4, "me", "Come by at 6", at(10, 10, 3)),
  ];

  it("returns newest first with day separators after each day's messages", () => {
    const items = buildThreadItems(messages, me.id, now, locale);
    expect(
      items.map((item) =>
        item.kind === "day" ? item.label : item.message.body,
      ),
    ).toEqual([
      "Come by at 6",
      "Yes",
      "Today",
      "Still there?",
      "Hi! Is it available?",
      "Yesterday",
    ]);
  });

  it("groups by sender and shows the status only under the last own message", () => {
    const items = buildThreadItems(messages, me.id, now, locale).filter(
      (item): item is ThreadMessageItem => item.kind === "message",
    );
    const byBody = new Map(items.map((item) => [item.message.body, item]));
    expect(byBody.get("Hi! Is it available?")?.showTime).toBe(false);
    expect(byBody.get("Still there?")?.showTime).toBe(true);
    expect(byBody.get("Come by at 6")?.status).toBe("sent");
    expect(byBody.get("Yes")?.status).toBeNull();
  });

  it("marks seen, sending and failed bubbles", () => {
    const local: ThreadMessage[] = [
      message(1, "me", "Read one", at(10, 9), at(10, 9, 1)),
      {
        ...message(2, "me", "Pending", at(10, 9, 2)),
        id: "local-1",
        clientId: "local-1",
        status: "sending",
      },
      {
        ...message(3, "me", "Broken", at(10, 9, 3)),
        id: "local-2",
        clientId: "local-2",
        status: "failed",
      },
    ];
    const statuses = buildThreadItems(local, me.id, now, locale)
      .filter((item): item is ThreadMessageItem => item.kind === "message")
      .map((item) => [item.key, item.status]);
    expect(statuses).toEqual([
      ["local-2", "failed"],
      ["local-1", "sending"],
      [message(1, "me", "", "").id, "seen"],
    ]);
  });

  it("finds the latest incoming message", () => {
    expect(latestIncomingId(messages, messages[0]?.sender_id ?? "")).toBe(
      messages[1]?.id,
    );
    expect(latestIncomingId(undefined, "x")).toBeNull();
  });
});

describe("labels", () => {
  it("names the sender, time and status for VoiceOver", () => {
    expect(
      bubbleLabel({
        mine: true,
        senderName: "Maria",
        time: "2:05 PM",
        body: "Hi",
        status: "seen",
      }),
    ).toBe("You, 2:05 PM: Hi, Seen");
    expect(
      bubbleLabel({
        mine: false,
        senderName: "Maria",
        time: "2:05 PM",
        body: "Hi",
        status: null,
      }),
    ).toBe("Maria, 2:05 PM: Hi");
    expect(
      conversationRowLabel({
        name: "Maria",
        listingTitle: "Bike",
        preview: "Hi",
        time: "5m",
        unread: "2",
      }),
    ).toBe("Maria, 5m, Bike, Hi, 2 unread");
  });
});

describe("params and blocks", () => {
  it("accepts only UUID pairs", () => {
    const parsed = threadRouteParams.parse({
      listingId: ["33333333-3333-4333-8333-333333333333"],
      otherId: "22222222-2222-4222-8222-222222222222",
    });
    expect(isValidThread(parsed)).toBe(true);
    expect(isValidThread({ listingId: "nope", otherId: "x" })).toBe(false);
  });

  it("reads blocked ids from either cache shape", () => {
    expect([...blockedIdsFrom([{ id: "a" }, "b"])]).toEqual(["a", "b"]);
    expect([...blockedIdsFrom({ users: [{ id: "c" }] })]).toEqual(["c"]);
    expect(blockedIdsFrom(undefined).size).toBe(0);
  });
});

describe("thread pages", () => {
  const a = message(1, "other", "A", "2026-12-09T10:00:00.000Z");
  const b = message(2, "me", "B", "2026-12-09T10:05:00.000Z");
  const c = message(3, "other", "C", "2026-12-09T10:10:00.000Z");
  const pending: ThreadMessage = {
    ...message(9, "me", "P", "2026-12-09T10:20:00.000Z"),
    clientId: "client-1",
    status: "sending",
  };

  it("merges the newest page into the live cache and keeps pending bubbles last", () => {
    const merged = mergeLiveThread([b, c], [a, pending]);
    expect(merged.map((m) => m.body)).toEqual(["A", "B", "C", "P"]);
  });

  it("combines older pages with live messages without duplicates", () => {
    const readB = { ...b, read_at: "2026-12-09T10:06:00.000Z" };
    const combined = combineThread([[b, c], [a]], [readB, pending]);
    expect(combined.map((m) => m.body)).toEqual(["A", "B", "C", "P"]);
    expect(combined[1]?.read_at).toBe("2026-12-09T10:06:00.000Z");
  });
});
