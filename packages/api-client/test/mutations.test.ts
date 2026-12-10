import type {
  AuthUser,
  Conversation,
  ListingReportGroup,
  UnreadRow,
} from "@marketplace/shared";
import {
  type InfiniteData,
  MutationObserver,
  type MutationObserverOptions,
  QueryClient,
} from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import {
  createListingMutationOptions,
  deleteAccountMutationOptions,
  deleteListingMutationOptions,
  deleteThreadMutationOptions,
  discardFailedMessage,
  dismissReportsMutationOptions,
  type FeedData,
  favoriteScopeId,
  googleLoginMutationOptions,
  loginMutationOptions,
  logoutMutationOptions,
  markReportsSeenMutationOptions,
  markThreadReadMutationOptions,
  mutationKeys,
  queryKeys,
  registerMutationDefaults,
  registerMutationOptions,
  reportListingMutationOptions,
  reportUserMutationOptions,
  resendVerificationMutationOptions,
  sendMessageMutationOptions,
  setUserRoleMutationOptions,
  type ThreadMessage,
  toggleFavoriteMutationOptions,
  updateListingMutationOptions,
  updateProfileMutationOptions,
  verifyEmailMutationOptions,
} from "../src/query/index.ts";
import {
  conversation,
  empty,
  IDS,
  json,
  listingDetail,
  listingSummary,
  me,
  message,
  setupClient,
  signIn,
  tokenPair,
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

function seedListingCaches(client: QueryClient) {
  const feed: FeedData = {
    pages: [
      {
        listings: [listingSummary(IDS.listing), listingSummary(IDS.listing2)],
        total: 2,
      },
    ],
    pageParams: [{ mode: "offset", offset: 0 }],
  };
  client.setQueryData(queryKeys.listings.feed({}), feed);
  client.setQueryData(queryKeys.listings.byUser(IDS.other), feed);
  client.setQueryData(queryKeys.listings.byIds([IDS.listing, IDS.listing2]), [
    listingSummary(IDS.listing),
    listingSummary(IDS.listing2),
  ]);
  client.setQueryData(queryKeys.listings.detail(IDS.listing), listingDetail());
  client.setQueryData(queryKeys.listings.cities(), ["Plovdiv"]);
  client.setQueryData(queryKeys.favorites.ids(), [IDS.listing, IDS.listing2]);
}

describe("favourite toggle", () => {
  it("updates the ids optimistically and invalidates byIds on settle", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.favorites.ids(), [IDS.listing2]);
    client.setQueryData(queryKeys.listings.byIds([IDS.listing2]), []);
    let seenDuringRequest: string[] | undefined;
    setup.fake.on("POST", `/favorites/${IDS.listing}`, () => {
      seenDuringRequest = client.getQueryData(queryKeys.favorites.ids());
      return empty();
    });

    const options = toggleFavoriteMutationOptions(setup.api, IDS.listing);
    const result = await run(client, options, {
      listingId: IDS.listing,
      favorite: true,
    });

    expect(result.error).toBeUndefined();
    expect(seenDuringRequest).toEqual([IDS.listing, IDS.listing2]);
    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([
      IDS.listing,
      IDS.listing2,
    ]);
    expect(
      isInvalidated(client, queryKeys.listings.byIds([IDS.listing2])),
    ).toBe(true);
    expect(options.scope).toEqual({ id: favoriteScopeId(IDS.listing) });
    expect(options.networkMode).toBe("online");
    expect(options.mutationKey).toEqual(["favorites", "toggle"]);
  });

  it("rolls the heart back when the request fails", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.favorites.ids(), [IDS.listing, IDS.listing2]);
    setup.fake.on(
      "DELETE",
      `/favorites/${IDS.listing}`,
      json(500, { error: "Internal server error" }),
    );

    const result = await run(
      client,
      toggleFavoriteMutationOptions(setup.api, IDS.listing),
      { listingId: IDS.listing, favorite: false },
    );

    expect(result.error).toBeDefined();
    expect(
      client.getQueryData<string[]>(queryKeys.favorites.ids())?.sort(),
    ).toEqual([IDS.listing, IDS.listing2].sort());
  });

  it("does not resurrect other listings when rolling back", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.favorites.ids(), []);
    setup.fake.on("POST", `/favorites/${IDS.listing}`, () => {
      client.setQueryData<string[]>(queryKeys.favorites.ids(), (ids = []) => [
        ...ids,
        IDS.listing2,
      ]);
      return json(503, { error: "Service unavailable" });
    });

    await run(client, toggleFavoriteMutationOptions(setup.api), {
      listingId: IDS.listing,
      favorite: true,
    });

    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([
      IDS.listing2,
    ]);
  });

  it("removes a listing that no longer exists from every cache", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedListingCaches(client);
    setup.fake.on(
      "POST",
      `/favorites/${IDS.listing}`,
      json(404, { error: "Listing not found" }),
    );

    await run(client, toggleFavoriteMutationOptions(setup.api, IDS.listing), {
      listingId: IDS.listing,
      favorite: true,
    });

    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([
      IDS.listing2,
    ]);
    expect(
      client.getQueryData(queryKeys.listings.detail(IDS.listing)),
    ).toBeUndefined();
    const feed = client.getQueryData<FeedData>(queryKeys.listings.feed({}));
    expect(feed?.pages[0]?.listings.map((listing) => listing.id)).toEqual([
      IDS.listing2,
    ]);
  });

  it("runs paused favourite toggles from registered defaults", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    registerMutationDefaults(client, setup.api);
    setup.fake.on("POST", `/favorites/${IDS.listing}`, empty());
    setup.fake.on(
      "PATCH",
      `/messages/${IDS.listing}/${IDS.other}/read`,
      empty(),
    );
    setup.fake.on("PATCH", `/admin/user-reports/${IDS.other}/seen`, empty());
    setup.fake.on("PATCH", `/admin/reports/${IDS.listing}/seen`, empty());

    await run(
      client,
      { mutationKey: mutationKeys.favorites.toggle() },
      {
        listingId: IDS.listing,
        favorite: true,
      },
    );
    await run(
      client,
      { mutationKey: mutationKeys.messages.markRead() },
      {
        listingId: IDS.listing,
        otherId: IDS.other,
      },
    );
    await run(
      client,
      { mutationKey: mutationKeys.admin.markSeen() },
      {
        kind: "user",
        id: IDS.other,
      },
    );
    await run(
      client,
      { mutationKey: mutationKeys.admin.markSeen() },
      {
        kind: "listing",
        id: IDS.listing,
      },
    );

    expect(
      setup.fake.calls.map((call) => `${call.method} ${call.path}`).slice(1),
    ).toEqual([
      `POST /favorites/${IDS.listing}`,
      `PATCH /messages/${IDS.listing}/${IDS.other}/read`,
      `PATCH /admin/user-reports/${IDS.other}/seen`,
      `PATCH /admin/reports/${IDS.listing}/seen`,
    ]);
  });
});

describe("messages", () => {
  function seedThread(client: QueryClient) {
    client.setQueryData<AuthUser>(queryKeys.auth.me(), me);
    client.setQueryData<ThreadMessage[]>(
      queryKeys.messages.thread(IDS.listing, IDS.other),
      [message()],
    );
  }

  it("shows a pending bubble and swaps it for the server message", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    client.setQueryData(queryKeys.messages.conversations(), [conversation()]);
    let pending: ThreadMessage | undefined;
    const sent = message({
      id: IDS.message2,
      sender_id: IDS.me,
      receiver_id: IDS.other,
      body: "Yes",
    });
    setup.fake.on("POST", `/messages/${IDS.listing}/${IDS.other}`, () => {
      pending = client.getQueryData<ThreadMessage[]>(
        queryKeys.messages.thread(IDS.listing, IDS.other),
      )?.[1];
      return json(201, { message: sent });
    });

    const result = await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Yes",
    });

    expect(pending).toMatchObject({
      status: "sending",
      body: "Yes",
      sender_id: IDS.me,
      read_at: null,
    });
    expect(result.data).toEqual(sent);
    expect(
      client.getQueryData(queryKeys.messages.thread(IDS.listing, IDS.other)),
    ).toEqual([message(), sent]);
    expect(isInvalidated(client, queryKeys.messages.conversations())).toBe(
      true,
    );
  });

  it("drops the temp bubble when the echo already added the message", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    const sent = message({
      id: IDS.message2,
      sender_id: IDS.me,
      receiver_id: IDS.other,
      body: "Yes",
    });
    setup.fake.on("POST", `/messages/${IDS.listing}/${IDS.other}`, () => {
      client.setQueryData<ThreadMessage[]>(
        queryKeys.messages.thread(IDS.listing, IDS.other),
        (data) => (data ? [...data, sent] : data),
      );
      return json(201, { message: sent });
    });

    await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Yes",
    });

    expect(
      client.getQueryData(queryKeys.messages.thread(IDS.listing, IDS.other)),
    ).toEqual([message(), sent]);
  });

  it("marks the bubble failed on a definite failure and retries it in place", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    const key = queryKeys.messages.thread(IDS.listing, IDS.other);
    setup.fake.once(
      "POST",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(500, { error: "Internal server error" }),
    );

    await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Hi",
      clientId: "local-a",
    });
    expect(client.getQueryData<ThreadMessage[]>(key)?.[1]).toMatchObject({
      clientId: "local-a",
      status: "failed",
    });

    const sent = message({
      id: IDS.message2,
      sender_id: IDS.me,
      receiver_id: IDS.other,
      body: "Hi",
    });
    setup.fake.once(
      "POST",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(201, { message: sent }),
    );
    await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Hi",
      clientId: "local-a",
    });
    expect(client.getQueryData(key)).toEqual([message(), sent]);

    client.setQueryData<ThreadMessage[]>(key, (data) => [
      ...(data ?? []),
      { ...sent, id: "local-b", clientId: "local-b", status: "failed" },
    ]);
    discardFailedMessage(client, {
      listingId: IDS.listing,
      otherId: IDS.other,
      clientId: "local-b",
    });
    expect(client.getQueryData(key)).toEqual([message(), sent]);
  });

  it("removes the bubble when the content is rejected", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    setup.fake.on(
      "POST",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(400, {
        error: "Message contains prohibited content",
        code: "CONTENT_REJECTED",
        field: "body",
      }),
    );

    await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "bad words",
    });

    expect(
      client.getQueryData(queryKeys.messages.thread(IDS.listing, IDS.other)),
    ).toEqual([message()]);
  });

  it("treats an ambiguous failure as sent when the thread shows the message", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    const delivered = message({
      id: IDS.message2,
      sender_id: IDS.me,
      receiver_id: IDS.other,
      body: "Still here?",
    });
    setup.fake.on("POST", `/messages/${IDS.listing}/${IDS.other}`, () => {
      throw new TypeError("Network request failed");
    });
    setup.fake.on(
      "GET",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(200, { messages: [message(), delivered] }),
    );

    const result = await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Still here?",
    });

    expect(result.data).toEqual(delivered);
    expect(
      client.getQueryData(queryKeys.messages.thread(IDS.listing, IDS.other)),
    ).toEqual([message(), delivered]);
  });

  it("marks the bubble failed when an ambiguous failure cannot be confirmed", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    setup.fake.on("POST", `/messages/${IDS.listing}/${IDS.other}`, () => {
      throw new TypeError("Network request failed");
    });
    setup.fake.once(
      "GET",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(200, { messages: [message()] }),
    );

    await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Hello?",
    });
    expect(
      client.getQueryData<ThreadMessage[]>(
        queryKeys.messages.thread(IDS.listing, IDS.other),
      )?.[1]?.status,
    ).toBe("failed");

    setup.fake.on("GET", `/messages/${IDS.listing}/${IDS.other}`, () => {
      throw new TypeError("still offline");
    });
    const second = await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Hello again?",
    });
    expect(second.error).toBeDefined();
  });

  it("cancels only the exact thread query, not queries nested under it", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    const pagesKey = [
      ...queryKeys.messages.thread(IDS.listing, IDS.other),
      "pages",
    ];
    let release: (value: string) => void = () => undefined;
    const pages = client.fetchQuery({
      queryKey: pagesKey,
      queryFn: () =>
        new Promise<string>((resolve) => {
          release = resolve;
        }),
    });
    setup.fake.on(
      "POST",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(201, { message: message({ id: IDS.message2, sender_id: IDS.me }) }),
    );

    await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: "Hi",
    });

    expect(client.getQueryState(pagesKey)?.fetchStatus).toBe("fetching");
    release("loaded");
    await expect(pages).resolves.toBe("loaded");
    expect(client.getQueryData(pagesKey)).toBe("loaded");
  });

  it("sends without a bubble when the thread or user is not cached", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    const sent = message({
      id: IDS.message2,
      sender_id: IDS.me,
      receiver_id: IDS.other,
    });
    setup.fake.on(
      "POST",
      `/messages/${IDS.listing}/${IDS.other}`,
      json(201, { message: sent }),
    );

    const result = await run(client, sendMessageMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
      body: sent.body,
    });

    expect(result.data).toEqual(sent);
    expect(
      client.getQueryData(queryKeys.messages.thread(IDS.listing, IDS.other)),
    ).toBeUndefined();
  });

  it("zeroes unread state when a thread is read and restores it on failure", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    const rows: UnreadRow[] = [
      { listing_id: IDS.listing, sender_id: IDS.other },
      { listing_id: IDS.listing, sender_id: IDS.other },
      { listing_id: IDS.listing2, sender_id: IDS.other },
    ];
    client.setQueryData(queryKeys.messages.unread(), rows);
    client.setQueryData(queryKeys.messages.conversations(), [
      conversation({ unread: 2 }),
    ]);
    setup.fake.once(
      "PATCH",
      `/messages/${IDS.listing}/${IDS.other}/read`,
      empty(),
    );
    setup.fake.once(
      "PATCH",
      `/messages/${IDS.listing}/${IDS.other}/read`,
      json(500, { error: "x" }),
    );

    await run(client, markThreadReadMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
    });
    expect(client.getQueryData(queryKeys.messages.unread())).toEqual([rows[2]]);
    expect(
      client.getQueryData<Conversation[]>(
        queryKeys.messages.conversations(),
      )?.[0]?.unread,
    ).toBe(0);
    expect(isInvalidated(client, queryKeys.messages.unread())).toBe(true);

    client.setQueryData(queryKeys.messages.unread(), rows);
    client.setQueryData(queryKeys.messages.conversations(), [
      conversation({ unread: 2 }),
    ]);
    await run(client, markThreadReadMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
    });
    expect(
      client.getQueryData<UnreadRow[]>(queryKeys.messages.unread()),
    ).toHaveLength(3);
    expect(
      client.getQueryData<Conversation[]>(
        queryKeys.messages.conversations(),
      )?.[0]?.unread,
    ).toBe(2);
  });

  it("removes a deleted chat without marking it read first", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedThread(client);
    client.setQueryData(queryKeys.messages.conversations(), [
      conversation(),
      conversation({ listingId: IDS.listing2 }),
    ]);
    client.setQueryData(queryKeys.messages.unread(), []);
    setup.fake.on("DELETE", `/messages/${IDS.listing}/${IDS.other}`, empty());

    await run(client, deleteThreadMutationOptions(setup.api), {
      listingId: IDS.listing,
      otherId: IDS.other,
    });

    expect(
      setup.fake.callsTo("PATCH", `/messages/${IDS.listing}/${IDS.other}/read`),
    ).toHaveLength(0);
    expect(
      client
        .getQueryData<Conversation[]>(queryKeys.messages.conversations())
        ?.map((row) => row.listingId),
    ).toEqual([IDS.listing2]);
    expect(
      client.getQueryData(queryKeys.messages.thread(IDS.listing, IDS.other)),
    ).toBeUndefined();
    expect(isInvalidated(client, queryKeys.messages.unread())).toBe(true);
  });
});

describe("listings and profile", () => {
  it("invalidates feeds, seller lists and cities after creating a listing", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedListingCaches(client);
    setup.fake.on("POST", "/listings", json(201, { id: IDS.listing3 }));

    const result = await run(client, createListingMutationOptions(setup.api), {
      title: "Desk",
      description: "A sturdy oak desk with two drawers.",
      price: 80,
      city: "Varna",
      categoryId: 1,
      images: [],
    });

    expect(result.data).toEqual({ id: IDS.listing3 });
    expect(isInvalidated(client, queryKeys.listings.feed({}))).toBe(true);
    expect(isInvalidated(client, queryKeys.listings.byUser(IDS.other))).toBe(
      true,
    );
    expect(isInvalidated(client, queryKeys.listings.cities())).toBe(true);
  });

  it("invalidates the detail after an update and retries once on timeout", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedListingCaches(client);
    setup.fake.on("PUT", `/listings/${IDS.listing}`, empty());
    const options = updateListingMutationOptions(setup.api);

    await run(client, options, {
      id: IDS.listing,
      body: {
        title: "Road bike",
        description: "Lightly used road bike, 56 cm frame.",
        price: 400,
        city: "Plovdiv",
        categoryId: 3,
      },
    });

    expect(isInvalidated(client, queryKeys.listings.detail(IDS.listing))).toBe(
      true,
    );
    expect(
      isInvalidated(
        client,
        queryKeys.listings.byIds([IDS.listing, IDS.listing2]),
      ),
    ).toBe(true);
    expect(typeof options.retry).toBe("function");
  });

  it("removes a deleted listing from caches and favourites", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    seedListingCaches(client);
    client.setQueryData(queryKeys.messages.conversations(), [conversation()]);
    setup.fake.on("DELETE", `/listings/${IDS.listing}`, empty());

    await run(client, deleteListingMutationOptions(setup.api), IDS.listing);

    expect(
      client.getQueryData(queryKeys.listings.detail(IDS.listing)),
    ).toBeUndefined();
    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([
      IDS.listing2,
    ]);
    expect(
      client
        .getQueryData<FeedData>(queryKeys.listings.feed({}))
        ?.pages[0]?.listings.map((l) => l.id),
    ).toEqual([IDS.listing2]);
    expect(isInvalidated(client, queryKeys.messages.conversations())).toBe(
      true,
    );
  });

  it("updates the cached user after a profile edit", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.auth.me(), me);
    client.setQueryData(
      queryKeys.listings.detail(IDS.listing),
      listingDetail({ seller: { id: IDS.me, name: "Maria", avatarUrl: null } }),
    );
    client.setQueryData(
      queryKeys.listings.detail(IDS.listing2),
      listingDetail({ id: IDS.listing2 }),
    );
    const updated = {
      id: IDS.me,
      name: "Maria P.",
      city: null,
      avatarUrl: "https://pub-dummy.r2.dev/a.jpg",
      role: "user" as const,
    };
    setup.fake.on("PATCH", "/users/me", json(200, { user: updated }));

    await run(client, updateProfileMutationOptions(setup.api), {
      name: "Maria P.",
      city: null,
    });

    expect(client.getQueryData(queryKeys.auth.me())).toEqual({
      ...me,
      name: "Maria P.",
      city: null,
      avatarUrl: updated.avatarUrl,
    });
    expect(client.getQueryData(queryKeys.users.detail(IDS.me))).toEqual(
      updated,
    );
    expect(isInvalidated(client, queryKeys.listings.detail(IDS.listing))).toBe(
      true,
    );
    expect(isInvalidated(client, queryKeys.listings.detail(IDS.listing2))).toBe(
      false,
    );
  });

  it("sends reports without touching the cache", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    setup.fake.on("POST", `/listings/${IDS.listing}/reports`, empty(201));
    setup.fake.on("POST", `/users/${IDS.other}/reports`, empty(201));

    await run(client, reportListingMutationOptions(setup.api), {
      listingId: IDS.listing,
      reason: "scam",
    });
    await run(client, reportUserMutationOptions(setup.api), {
      userId: IDS.other,
      reason: "fake_profile",
    });

    expect(
      setup.fake.callsTo("POST", `/listings/${IDS.listing}/reports`)[0]?.body,
    ).toEqual({ reason: "scam" });
    expect(
      setup.fake.callsTo("POST", `/users/${IDS.other}/reports`)[0]?.body,
    ).toEqual({ reason: "fake_profile" });
  });
});

describe("session mutations", () => {
  it("seeds the user after login and clears another user's cache", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    const previous = { ...me, id: IDS.other, email: "ivan@example.com" };
    client.setQueryData(queryKeys.auth.me(), previous);
    client.setQueryData(queryKeys.messages.conversations(), [conversation()]);
    client.setQueryData(queryKeys.favorites.ids(), []);
    setup.fake.on(
      "POST",
      "/auth/login",
      json(200, { user: me, ...tokenPair() }),
    );

    await run(client, loginMutationOptions(setup.api), {
      email: me.email,
      password: "secret-pass",
    });

    expect(client.getQueryData(queryKeys.auth.me())).toEqual(me);
    expect(
      client.getQueryData(queryKeys.messages.conversations()),
    ).toBeUndefined();
  });

  it("keeps the cache when the same user signs in again", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    client.setQueryData(queryKeys.auth.me(), me);
    client.setQueryData(queryKeys.favorites.ids(), [IDS.listing]);
    setup.fake.on(
      "POST",
      "/auth/google",
      json(200, { user: me, ...tokenPair() }),
    );
    setup.fake.on(
      "POST",
      "/auth/verify-email/confirm",
      json(200, { user: me, ...tokenPair() }),
    );

    await run(client, googleLoginMutationOptions(setup.api), {
      credential: "id-token",
    });
    await run(client, verifyEmailMutationOptions(setup.api), {
      token: "email-token",
    });

    expect(client.getQueryData(queryKeys.favorites.ids())).toEqual([
      IDS.listing,
    ]);
    expect(isInvalidated(client, queryKeys.favorites.ids())).toBe(true);
  });

  it("registers without starting a session and resends verification", async () => {
    const setup = setupClient();
    const client = createQueryClient();
    setup.fake.on(
      "POST",
      "/auth/register",
      json(201, { user: { ...me, emailVerified: false } }),
    );
    setup.fake.on("POST", "/auth/verify-email/resend", empty());

    const result = await run(client, registerMutationOptions(setup.api), {
      email: me.email,
      password: "secret-pass",
      name: "Maria",
    });
    await run(client, resendVerificationMutationOptions(setup.api), {
      email: me.email,
    });

    expect(result.data?.user.emailVerified).toBe(false);
    expect(setup.tokenStore.token).toBeNull();
    expect(client.getQueryData(queryKeys.auth.me())).toBeUndefined();
  });

  it("clears the whole cache on logout and account deletion", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.auth.me(), me);
    setup.fake.on("POST", "/auth/logout", empty());
    setup.fake.on("DELETE", "/users/me", empty());

    await run(client, logoutMutationOptions(setup.api), undefined);
    expect(client.getQueryData(queryKeys.auth.me())).toBeUndefined();

    await signIn(setup);
    client.setQueryData(queryKeys.auth.me(), me);
    await run(client, deleteAccountMutationOptions(setup.api), undefined);
    expect(client.getQueryData(queryKeys.auth.me())).toBeUndefined();
    expect(setup.tokenStore.token).toBeNull();
  });
});

describe("admin mutations", () => {
  const group = (
    overrides: Partial<ListingReportGroup> = {},
  ): ListingReportGroup => ({
    listingId: IDS.listing,
    listingTitle: "Road bike",
    count: 3,
    unseenCount: 2,
    reasons: ["scam"],
    lastReportedAt: "2026-12-03T12:00:00.000Z",
    ...overrides,
  });

  it("marks reports seen optimistically and rolls back on failure", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.admin.reports(), [
      group(),
      group({ listingId: IDS.listing2 }),
    ]);
    setup.fake.once("PATCH", `/admin/reports/${IDS.listing}/seen`, empty());
    setup.fake.once(
      "PATCH",
      `/admin/reports/${IDS.listing}/seen`,
      json(500, { error: "x" }),
    );

    await run(client, markReportsSeenMutationOptions(setup.api), {
      kind: "listing",
      id: IDS.listing,
    });
    expect(
      client
        .getQueryData<ListingReportGroup[]>(queryKeys.admin.reports())
        ?.map((row) => row.unseenCount),
    ).toEqual([0, 2]);

    client.setQueryData(queryKeys.admin.reports(), [group()]);
    await run(client, markReportsSeenMutationOptions(setup.api), {
      kind: "listing",
      id: IDS.listing,
    });
    expect(
      client.getQueryData<ListingReportGroup[]>(queryKeys.admin.reports())?.[0]
        ?.unseenCount,
    ).toBe(2);
  });

  it("dismisses a report group and drops its detail", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    client.setQueryData(queryKeys.admin.userReports(), [
      {
        reportedId: IDS.other,
        reportedEmail: "ivan@example.com",
        reportedName: "Ivan",
        count: 1,
        unseenCount: 0,
        reasons: ["harassment"],
        lastReportedAt: "2026-12-03T12:00:00.000Z",
      },
    ]);
    client.setQueryData(queryKeys.admin.userReport(IDS.other), {
      user: null,
      reports: [],
    });
    setup.fake.on("DELETE", `/admin/user-reports/${IDS.other}`, empty());
    setup.fake.on("DELETE", `/admin/reports/${IDS.listing}`, empty());
    setup.fake.on("PATCH", `/admin/user-reports/${IDS.other}/seen`, empty());

    await run(client, markReportsSeenMutationOptions(setup.api), {
      kind: "user",
      id: IDS.other,
    });
    await run(client, dismissReportsMutationOptions(setup.api), {
      kind: "user",
      id: IDS.other,
    });
    await run(client, dismissReportsMutationOptions(setup.api), {
      kind: "listing",
      id: IDS.listing,
    });

    expect(client.getQueryData(queryKeys.admin.userReports())).toEqual([]);
    expect(
      client.getQueryData(queryKeys.admin.userReport(IDS.other)),
    ).toBeUndefined();
  });

  it("updates a user's role and invalidates the admin lists", async () => {
    const setup = setupClient();
    await signIn(setup);
    const client = createQueryClient();
    const users: InfiniteData<unknown[], number> = {
      pages: [[]],
      pageParams: [0],
    };
    client.setQueryData(queryKeys.admin.users("all"), users);
    const banned = {
      id: IDS.other,
      name: "Ivan",
      city: null,
      avatarUrl: null,
      role: "banned" as const,
    };
    setup.fake.on(
      "PATCH",
      `/users/${IDS.other}/role`,
      json(200, { user: banned }),
    );

    await run(client, setUserRoleMutationOptions(setup.api), {
      userId: IDS.other,
      role: "banned",
    });

    expect(client.getQueryData(queryKeys.users.detail(IDS.other))).toEqual(
      banned,
    );
    expect(isInvalidated(client, queryKeys.admin.users("all"))).toBe(true);
  });
});
