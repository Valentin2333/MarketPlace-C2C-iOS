import type { ThreadMessage } from "@marketplace/api-client/query";
import { dayKey, formatDayLabel } from "./format";

export type BubbleStatus = "sending" | "failed" | "sent" | "seen";

export type ThreadMessageItem = {
  kind: "message";
  key: string;
  message: ThreadMessage;
  mine: boolean;
  showTime: boolean;
  firstInGroup: boolean;
  status: BubbleStatus | null;
};

export type ThreadDayItem = {
  kind: "day";
  key: string;
  label: string;
};

export type ThreadItem = ThreadMessageItem | ThreadDayItem;

const GROUP_GAP_MS = 5 * 60_000;

function timeOf(message: ThreadMessage): number {
  const value = new Date(message.created_at).getTime();
  return Number.isNaN(value) ? 0 : value;
}

function sameGroup(a: ThreadMessage, b: ThreadMessage): boolean {
  return (
    a.sender_id === b.sender_id &&
    dayKey(a.created_at) === dayKey(b.created_at) &&
    Math.abs(timeOf(b) - timeOf(a)) <= GROUP_GAP_MS &&
    a.status === undefined &&
    b.status === undefined
  );
}

export function messageKey(message: ThreadMessage): string {
  return message.clientId ?? message.id;
}

export function buildThreadItems(
  messages: readonly ThreadMessage[],
  meId: string | null,
  now: Date,
  locale: string,
): ThreadItem[] {
  let lastOwnDelivered = -1;
  messages.forEach((message, index) => {
    if (message.sender_id === meId && message.status === undefined) {
      lastOwnDelivered = index;
    }
  });

  const ascending: ThreadItem[] = [];
  let previousDay: string | null = null;
  messages.forEach((message, index) => {
    const day = dayKey(message.created_at);
    if (day !== previousDay) {
      ascending.push({
        kind: "day",
        key: `day-${day}`,
        label: formatDayLabel(message.created_at, now, locale),
      });
      previousDay = day;
    }
    const previous = messages[index - 1];
    const next = messages[index + 1];
    const mine = message.sender_id === meId;
    let status: BubbleStatus | null = null;
    if (message.status === "sending") status = "sending";
    else if (message.status === "failed") status = "failed";
    else if (mine && index === lastOwnDelivered) {
      status = message.read_at ? "seen" : "sent";
    }
    ascending.push({
      kind: "message",
      key: messageKey(message),
      message,
      mine,
      firstInGroup: !previous || !sameGroup(previous, message),
      showTime: !next || !sameGroup(message, next),
      status,
    });
  });
  return ascending.reverse();
}

export function latestIncomingId(
  messages: readonly ThreadMessage[] | undefined,
  otherId: string,
): string | null {
  if (!messages) return null;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message && message.sender_id === otherId) return message.id;
  }
  return null;
}
