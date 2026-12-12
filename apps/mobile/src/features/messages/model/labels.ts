import { copy } from "../copy";
import type { BubbleStatus } from "./threadItems";

const statusText: Record<BubbleStatus, string> = {
  sending: copy.sending,
  failed: copy.notDelivered,
  sent: copy.sent,
  seen: copy.seen,
};

export function bubbleLabel(input: {
  mine: boolean;
  senderName: string;
  time: string;
  body: string;
  status: BubbleStatus | null;
}): string {
  const who = input.mine ? copy.you : input.senderName;
  const base = `${who}, ${input.time}: ${input.body}`;
  return input.status ? `${base}, ${statusText[input.status]}` : base;
}

export function conversationRowLabel(input: {
  name: string;
  listingTitle: string;
  preview: string;
  time: string;
  unread: string | null;
}): string {
  const base = `${input.name}, ${input.listingTitle}, ${input.preview}, ${input.time}`;
  return input.unread ? `${base}, ${input.unread} ${copy.unread}` : base;
}
