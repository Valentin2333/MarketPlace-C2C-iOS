import type { Conversation, UnreadRow } from "@marketplace/shared";
import type {
  BlockedUser,
  MessageReportGroup,
} from "@marketplace/shared/planned";
import {
  MutationObserver,
  type MutationObserverOptions,
  QueryClient,
} from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import {
  blockUserMutationOptions,
  dismissMessageReportMutationOptions,
  type FeedData,
  markMessageReportSeenMutationOptions,
  mutationKeys,
  queryKeys,
  reportMessageMutationOptions,
  unblockUserMutationOptions,
} from "../src/query/index.ts";
import {
  conversation,
  empty,
  IDS,
  json,
  listingSummary,
  setupClient,
  signIn,
} from "./helpers.ts";

const clients: QueryClient[] = [];

function createQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Number.POSITIVE_INFINITY },
    },
  });
  clients.push(client);
  return client;
}

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

async function run<TData, TVariables, TContext>(
  client: QueryClient,
  options: MutationObserverOptions<TData, Error, TVariables, TContext>,
  variables: TVariables,
): Promise<{ data?: TData; error?: unknown }> {
  const observer = new MutationObserver(client, options);
  try {
    return { data: await observer.mutate(variables) };
  } catch (error) {
    return { error };
  }
}

function isInvalidated(client: QueryClient, key: readonly unknown[]) {
  return client.getQueryState(key)?.isInvalidated ?? false;
}

function feedOf(...ids: string[]): FeedData {
  return {
    pages: [
      {
        listings: ids.map((id) => listingSummary(id)),
        total: ids.length,
      },
    ],
    pageParams: [{ mode: "offset", offset: 0 }],
  };
}

const blocked = (id: string): BlockedUser => ({
  id,
  name: "Ivan",
  avatarUrl: null,
  blockedAt: "2026-12-03T12:00:00.000Z",
});

const group = (
  overrides: Partial<MessageReportGroup> = {},
): MessageReportGroup => ({
  reportId: IDS.message,
  messageId: IDS.message,
  listingId: IDS.listing,
  listingTitle: "Road bike",
  senderId: IDS.other,
  senderName: "Ivan",
  bodySnapshot: "Hello",
  count: 2,
  unseenCount: 2,
  reasons: ["harassment"],
  lastReportedAt: "2026-12-03T12:00:00.000Z",
  ...overrides,
});

describe("block mutations", () => {
  it("hides a blocked user from conversations, unread, threads and feeds", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    const other: Conversation = conversation({ otherId: IDS.other });
    client.setQueryData(queryKeys.blocks(), []);
    client.setQueryData(queryKeys.messages.conversations(), [other]);
    client.setQueryData<UnreadRow[]>(queryKeys.messages.unread(), [
      { listing_id: IDS.listing, sender_id: IDS.other },
    ]);
    client.setQueryData(queryKeys.messages.thread(IDS.listing, IDS.other), []);
    client.setQueryData(
      queryKeys.listings.byUser(IDS.other),
      feedOf(IDS.listing),
    );
    client.setQueryData(
      queryKeys.listings.feed(),
      feedOf(IDS.listing, IDS.listing2),
    );
    setup.fake.on("POST", `/users/${IDS.other}/block`, empty());

    const options = blockUserMutationOptions(setup.api);
    expect(options.mutationKey).toEqual(mutationKeys.blocks.block());
    await run(client, options, { id: IDS.other, name: "Ivan" });

    expect(
      client.getQueryData<BlockedUser[]>(queryKeys.blocks())?.map((u) => u.id),
    ).toEqual([IDS.other]);
    expect(
      client.getQueryData<Conversation[]>(queryKeys.messages.conversations()),
    ).toEqual([]);
    expect(client.getQueryData(queryKeys.messages.unread())).toEqual([]);
    expect(
      client.getQueryData(queryKeys.messages.thread(IDS.listing, IDS.other)),
    ).toBeUndefined();
    expect(
      client
        .getQueryData<FeedData>(queryKeys.listings.feed())
        ?.pages[0]?.listings.map((listing) => listing.id),
    ).toEqual([IDS.listing2]);
  });

  it("unblocks, restoring the profile grid and feeds on refetch", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.blocks(), [blocked(IDS.other)]);
    client.setQueryData(queryKeys.listings.byUser(IDS.other), feedOf());
    client.setQueryData(queryKeys.listings.feed(), feedOf(IDS.listing2));
    client.setQueryData(queryKeys.users.detail(IDS.other), { id: IDS.other });
    setup.fake.on("DELETE", `/users/${IDS.other}/block`, empty());

    await run(client, unblockUserMutationOptions(setup.api), {
      id: IDS.other,
      name: "Ivan",
    });

    expect(
      setup.fake.callsTo("DELETE", `/users/${IDS.other}/block`),
    ).toHaveLength(1);
    expect(client.getQueryData(queryKeys.blocks())).toEqual([]);
    expect(isInvalidated(client, queryKeys.listings.byUser(IDS.other))).toBe(
      true,
    );
    expect(isInvalidated(client, queryKeys.listings.feed())).toBe(true);
    expect(isInvalidated(client, queryKeys.users.detail(IDS.other))).toBe(true);
  });
});

describe("message report mutations", () => {
  it("reports a message with its reason", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    setup.fake.on("POST", `/messages/${IDS.message}/reports`, empty(201));

    await run(client, reportMessageMutationOptions(setup.api), {
      messageId: IDS.message,
      reason: "scam",
    });

    expect(
      setup.fake.callsTo("POST", `/messages/${IDS.message}/reports`)[0]?.body,
    ).toEqual({ reason: "scam" });
  });

  it("marks a message report seen, rolls back on failure and invalidates only the list", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.admin.messageReports(), [
      group(),
      group({ reportId: IDS.message2 }),
    ]);
    client.setQueryData(queryKeys.admin.messageReport(IDS.message2), {
      reports: [],
    });
    setup.fake.once(
      "PATCH",
      `/admin/message-reports/${IDS.message}/seen`,
      empty(),
    );
    setup.fake.once(
      "PATCH",
      `/admin/message-reports/${IDS.message}/seen`,
      json(500, { error: "x" }),
    );

    await run(
      client,
      markMessageReportSeenMutationOptions(setup.api),
      IDS.message,
    );
    expect(
      client
        .getQueryData<MessageReportGroup[]>(queryKeys.admin.messageReports())
        ?.map((row) => row.unseenCount),
    ).toEqual([0, 2]);
    expect(
      isInvalidated(client, queryKeys.admin.messageReport(IDS.message2)),
    ).toBe(false);

    client.setQueryData(queryKeys.admin.messageReports(), [group()]);
    await run(
      client,
      markMessageReportSeenMutationOptions(setup.api),
      IDS.message,
    );
    expect(
      client.getQueryData<MessageReportGroup[]>(
        queryKeys.admin.messageReports(),
      )?.[0]?.unseenCount,
    ).toBe(2);
  });

  it("dismisses a message report and drops its detail", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.admin.messageReports(), [
      group(),
      group({ reportId: IDS.message2 }),
    ]);
    client.setQueryData(queryKeys.admin.messageReport(IDS.message), {
      reports: [],
    });
    setup.fake.on("DELETE", `/admin/message-reports/${IDS.message}`, empty());

    await run(
      client,
      dismissMessageReportMutationOptions(setup.api),
      IDS.message,
    );

    expect(
      client
        .getQueryData<MessageReportGroup[]>(queryKeys.admin.messageReports())
        ?.map((row) => row.reportId),
    ).toEqual([IDS.message2]);
    expect(
      client.getQueryData(queryKeys.admin.messageReport(IDS.message)),
    ).toBeUndefined();
  });
});
