import { type FeedData, queryKeys } from "@marketplace/api-client/query";
import type { Conversation, UnreadRow } from "@marketplace/shared";
import type { BlockedUser } from "@marketplace/shared/planned";
import type { QueryClient } from "@tanstack/react-query";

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
    client.invalidateQueries({ queryKey: queryKeys.users.detail(userId) }),
  ]);
}
