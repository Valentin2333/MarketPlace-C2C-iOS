import type {
  Conversation,
  Message,
  UnreadRow,
  WsEvent,
} from "@marketplace/shared";
import type { QueryClient } from "@tanstack/react-query";
import {
  appendThreadMessage,
  bumpConversation,
  type ThreadMessage,
} from "./cache.ts";
import { queryKeys } from "./keys.ts";

export interface ThreadRef {
  listingId: string;
  otherId: string;
}

export interface RealtimeEventContext {
  meId: string | null;
  isAdmin?: boolean;
  focusedThread?: ThreadRef | null;
  onMarkThreadRead?: (thread: ThreadRef) => void;
  onNewListing?: (listingId: string) => void;
  recentlyCreatedListingIds?: ReadonlySet<string>;
  blockedUserIds?: ReadonlySet<string>;
}

export type RealtimeEffect =
  | "thread_message"
  | "duplicate"
  | "message_read"
  | "new_listing"
  | "admin_invalidated"
  | "ignored";

const RECENT_MESSAGE_LIMIT = 500;
const recentMessageIds = new WeakMap<QueryClient, string[]>();

function rememberMessage(client: QueryClient, messageId: string): boolean {
  const recent = recentMessageIds.get(client) ?? [];
  if (recent.includes(messageId)) return false;
  recent.push(messageId);
  if (recent.length > RECENT_MESSAGE_LIMIT) recent.shift();
  recentMessageIds.set(client, recent);
  return true;
}

function isFocused(
  focused: ThreadRef | null | undefined,
  listingId: string,
  otherId: string,
): boolean {
  return focused?.listingId === listingId && focused.otherId === otherId;
}

function applyNewMessage(
  client: QueryClient,
  listingId: string,
  message: Message,
  context: RealtimeEventContext,
): RealtimeEffect {
  const meId = context.meId;
  if (meId === null) return "ignored";
  const incoming = message.receiver_id === meId;
  const echo = message.sender_id === meId;
  if (!incoming && !echo) return "ignored";
  const otherId = incoming ? message.sender_id : message.receiver_id;
  if (context.blockedUserIds?.has(otherId)) return "ignored";
  if (!rememberMessage(client, message.id)) return "duplicate";

  client.setQueryData<ThreadMessage[]>(
    queryKeys.messages.thread(listingId, otherId),
    (data) => appendThreadMessage(data, message),
  );

  const focused =
    incoming && isFocused(context.focusedThread, listingId, otherId);
  if (incoming) {
    if (focused) {
      context.onMarkThreadRead?.({ listingId, otherId });
    } else {
      const row: UnreadRow = { listing_id: listingId, sender_id: otherId };
      client.setQueryData<UnreadRow[]>(queryKeys.messages.unread(), (data) =>
        data ? [...data, row] : data,
      );
    }
  }

  const conversations = client.getQueryData<Conversation[]>(
    queryKeys.messages.conversations(),
  );
  if (conversations) {
    const bumped = bumpConversation(conversations, {
      listingId,
      otherId,
      body: message.body,
      at: message.created_at,
      fromMe: echo,
      incrementUnread: incoming && !focused,
    });
    if (bumped) {
      client.setQueryData(queryKeys.messages.conversations(), bumped);
    } else {
      void client.invalidateQueries({
        queryKey: queryKeys.messages.conversations(),
      });
    }
  }
  return "thread_message";
}

function applyMessageRead(
  client: QueryClient,
  listingId: string,
  readerId: string,
  meId: string | null,
): RealtimeEffect {
  if (meId === null) return "ignored";
  const readAt = new Date().toISOString();
  client.setQueryData<ThreadMessage[]>(
    queryKeys.messages.thread(listingId, readerId),
    (data) =>
      data?.map((message) =>
        message.sender_id === meId &&
        message.read_at === null &&
        message.status === undefined
          ? { ...message, read_at: readAt }
          : message,
      ),
  );
  return "message_read";
}

export function applyRealtimeEvent(
  client: QueryClient,
  event: WsEvent,
  context: RealtimeEventContext,
): RealtimeEffect {
  switch (event.event) {
    case "message:new":
      return applyNewMessage(
        client,
        event.payload.listingId,
        event.payload.message,
        context,
      );
    case "message:read":
      return applyMessageRead(
        client,
        event.payload.listingId,
        event.payload.readerId,
        context.meId,
      );
    case "listing:new":
      if (context.recentlyCreatedListingIds?.has(event.payload.listingId)) {
        return "ignored";
      }
      context.onNewListing?.(event.payload.listingId);
      return "new_listing";
    case "report:new": {
      if (!context.isAdmin) return "ignored";
      const payload = event.payload;
      const keys =
        payload.kind === "listing"
          ? [
              queryKeys.admin.reports(),
              queryKeys.admin.report(payload.listingId),
            ]
          : payload.kind === "user"
            ? [
                queryKeys.admin.userReports(),
                queryKeys.admin.userReport(payload.reportedId),
              ]
            : [queryKeys.admin.messageReports()];
      for (const queryKey of keys) {
        void client.invalidateQueries({ queryKey, exact: true });
      }
      return "admin_invalidated";
    }
    default:
      return "ignored";
  }
}

export async function recoverRealtimeGap(
  client: QueryClient,
  options: { isAdmin?: boolean } = {},
): Promise<void> {
  const keys: (readonly unknown[])[] = [
    queryKeys.messages.conversations(),
    queryKeys.messages.unread(),
    queryKeys.messages.threads(),
  ];
  if (options.isAdmin) keys.push(queryKeys.admin.all());
  await Promise.all(
    keys.map((queryKey) =>
      client.invalidateQueries({ queryKey, refetchType: "active" }),
    ),
  );
}
