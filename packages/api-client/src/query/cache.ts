import type {
  AuthUser,
  Conversation,
  ListingDetail,
  ListingSummary,
  ListingsPage,
  Message,
  UnreadRow,
} from "@marketplace/shared";
import type { BlockedUser } from "@marketplace/shared/planned";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./keys.ts";

export type MessageDeliveryStatus = "sending" | "failed";

export type ThreadMessage = Message & {
  status?: MessageDeliveryStatus;
  clientId?: string;
};

export type FeedPageParam =
  | { mode: "offset"; offset: number }
  | { mode: "cursor"; cursor: string | null };

export type FeedData = InfiniteData<ListingsPage, FeedPageParam>;

export interface UnreadSummary {
  byThread: Readonly<Record<string, number>>;
  threads: number;
  total: number;
}

export function unreadThreadKey(listingId: string, senderId: string): string {
  return `${listingId}::${senderId}`;
}

export function summarizeUnread(rows: readonly UnreadRow[]): UnreadSummary {
  const byThread: Record<string, number> = {};
  for (const row of rows) {
    const key = unreadThreadKey(row.listing_id, row.sender_id);
    byThread[key] = (byThread[key] ?? 0) + 1;
  }
  return {
    byThread,
    threads: Object.keys(byThread).length,
    total: rows.length,
  };
}

export function getCachedMe(client: QueryClient): AuthUser | undefined {
  return client.getQueryData<AuthUser>(queryKeys.auth.me());
}

export function getMeId(client: QueryClient): string | null {
  return getCachedMe(client)?.id ?? null;
}

export function setFavoriteMembership(
  client: QueryClient,
  listingId: string,
  favorite: boolean,
): boolean | null {
  const key = queryKeys.favorites.ids();
  const current = client.getQueryData<string[]>(key);
  if (!current) return null;
  const previous = current.includes(listingId);
  if (previous === favorite) return previous;
  client.setQueryData<string[]>(key, (ids = []) =>
    favorite ? [listingId, ...ids] : ids.filter((id) => id !== listingId),
  );
  return previous;
}

export function flattenListings(
  pages: readonly ListingsPage[],
): ListingSummary[] {
  const seen = new Set<string>();
  const listings: ListingSummary[] = [];
  for (const page of pages) {
    for (const listing of page.listings) {
      if (seen.has(listing.id)) continue;
      seen.add(listing.id);
      listings.push(listing);
    }
  }
  return listings;
}

function withoutListing(data: FeedData, listingId: string): FeedData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      listings: page.listings.filter((listing) => listing.id !== listingId),
    })),
  };
}

export function removeListingFromCaches(
  client: QueryClient,
  listingId: string,
): void {
  client.removeQueries({
    queryKey: queryKeys.listings.detail(listingId),
    exact: true,
  });
  setFavoriteMembership(client, listingId, false);
  for (const prefix of [
    queryKeys.listings.feeds(),
    queryKeys.listings.byUsers(),
  ]) {
    client.setQueriesData<FeedData>({ queryKey: prefix }, (data) =>
      data ? withoutListing(data, listingId) : data,
    );
  }
  client.setQueriesData<ListingSummary[]>(
    { queryKey: queryKeys.listings.byIdsAll() },
    (data) => data?.filter((listing) => listing.id !== listingId),
  );
}

export function appendThreadMessage(
  messages: ThreadMessage[] | undefined,
  message: Message,
): ThreadMessage[] | undefined {
  if (!messages) return messages;
  if (messages.some((existing) => existing.id === message.id)) return messages;
  const firstLocal = messages.findIndex((existing) => existing.status);
  if (firstLocal === -1) return [...messages, message];
  return [
    ...messages.slice(0, firstLocal),
    message,
    ...messages.slice(firstLocal),
  ];
}

export function mergeServerThread(
  server: readonly Message[],
  cached: readonly ThreadMessage[] | undefined,
): ThreadMessage[] {
  const serverIds = new Set(server.map((message) => message.id));
  const local = (cached ?? []).filter(
    (message) => message.status !== undefined && !serverIds.has(message.id),
  );
  return [...server, ...local];
}

export function reconcileSentMessage(
  messages: ThreadMessage[] | undefined,
  clientId: string,
  sent: Message,
): ThreadMessage[] | undefined {
  if (!messages) return messages;
  const alreadyPresent = messages.some((message) => message.id === sent.id);
  if (alreadyPresent) {
    return messages.filter((message) => message.clientId !== clientId);
  }
  const index = messages.findIndex((message) => message.clientId === clientId);
  if (index === -1) return [...messages, sent];
  return messages.map((message, position) =>
    position === index ? sent : message,
  );
}

export function serverMessageIds(
  messages: readonly ThreadMessage[] | undefined,
): string[] | null {
  if (!messages) return null;
  return messages
    .filter((message) => message.status === undefined)
    .map((message) => message.id);
}

export function findDeliveredMessage(
  serverMessages: readonly Message[],
  meId: string,
  body: string,
  knownIds: readonly string[],
): Message | undefined {
  const known = new Set(knownIds);
  return serverMessages.find(
    (message) =>
      message.sender_id === meId &&
      message.body === body &&
      !known.has(message.id),
  );
}

export function setThreadMessageStatus(
  messages: ThreadMessage[] | undefined,
  clientId: string,
  status: MessageDeliveryStatus | null,
): ThreadMessage[] | undefined {
  if (!messages) return messages;
  if (status === null) {
    return messages.filter((message) => message.clientId !== clientId);
  }
  return messages.map((message) =>
    message.clientId === clientId ? { ...message, status } : message,
  );
}

export interface ConversationBump {
  listingId: string;
  otherId: string;
  body: string;
  at: string;
  fromMe: boolean;
  incrementUnread: boolean;
}

export function bumpConversation(
  conversations: readonly Conversation[],
  bump: ConversationBump,
): Conversation[] | null {
  const index = conversations.findIndex(
    (row) => row.listingId === bump.listingId && row.otherId === bump.otherId,
  );
  const row = conversations[index];
  if (!row) return null;
  const updated: Conversation = {
    ...row,
    lastBody: bump.body,
    lastAt: bump.at,
    lastFromMe: bump.fromMe,
    unread: bump.incrementUnread ? row.unread + 1 : row.unread,
  };
  return [
    updated,
    ...conversations.filter((_, position) => position !== index),
  ];
}

export function listingSellerIs(
  detail: ListingDetail | undefined,
  userId: string,
): boolean {
  return detail?.seller?.id === userId;
}

let clientIdCounter = 0;

export function createClientMessageId(): string {
  clientIdCounter += 1;
  const random = Math.random().toString(36).slice(2, 10);
  return `local-${Date.now().toString(36)}-${clientIdCounter}-${random}`;
}

export interface BlockTarget {
  id: string;
  name: string | null;
  avatarUrl?: string | null;
}

function threadWith(userId: string) {
  return (query: { queryKey: readonly unknown[] }) => {
    const [scope, kind, , otherId] = query.queryKey;
    return scope === "messages" && kind === "thread" && otherId === userId;
  };
}

function listingIdsOf(client: QueryClient, userId: string): Set<string> {
  const ids = new Set<string>();
  for (const [, data] of client.getQueriesData<FeedData>({
    queryKey: queryKeys.listings.byUser(userId),
  })) {
    for (const page of data?.pages ?? []) {
      for (const listing of page.listings) ids.add(listing.id);
    }
  }
  return ids;
}

function withoutListings(data: FeedData, ids: Set<string>): FeedData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      listings: page.listings.filter((listing) => !ids.has(listing.id)),
    })),
  };
}

export function hideBlockedUser(
  client: QueryClient,
  target: BlockTarget,
  now: Date = new Date(),
): void {
  const entry: BlockedUser = {
    id: target.id,
    name: target.name,
    avatarUrl: target.avatarUrl ?? null,
    blockedAt: now.toISOString(),
  };
  client.setQueryData<BlockedUser[]>(queryKeys.blocks(), (users) =>
    users ? [entry, ...users.filter((user) => user.id !== target.id)] : users,
  );
  client.setQueryData<Conversation[]>(
    queryKeys.messages.conversations(),
    (conversations) =>
      conversations?.filter(
        (conversation) => conversation.otherId !== target.id,
      ),
  );
  client.setQueryData<UnreadRow[]>(queryKeys.messages.unread(), (rows) =>
    rows?.filter((row) => row.sender_id !== target.id),
  );
  client.removeQueries({ predicate: threadWith(target.id) });
  const listingIds = listingIdsOf(client, target.id);
  if (listingIds.size > 0) {
    client.setQueriesData<FeedData>(
      { queryKey: queryKeys.listings.feeds() },
      (data) => (data ? withoutListings(data, listingIds) : data),
    );
  }
}

export function showUnblockedUser(client: QueryClient, userId: string): void {
  client.setQueryData<BlockedUser[]>(queryKeys.blocks(), (users) =>
    users?.filter((user) => user.id !== userId),
  );
}

export async function refreshAfterBlockChange(
  client: QueryClient,
  userId: string,
): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.blocks() }),
    client.invalidateQueries({
      queryKey: queryKeys.messages.conversations(),
    }),
    client.invalidateQueries({ queryKey: queryKeys.messages.unread() }),
    client.invalidateQueries({ predicate: threadWith(userId) }),
    client.invalidateQueries({ queryKey: queryKeys.listings.feeds() }),
    client.invalidateQueries({ queryKey: queryKeys.listings.byIdsAll() }),
    client.invalidateQueries({ queryKey: queryKeys.listings.byUser(userId) }),
    client.invalidateQueries({ queryKey: queryKeys.users.detail(userId) }),
  ]);
}
