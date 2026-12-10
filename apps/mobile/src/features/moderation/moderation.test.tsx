import {
  ApiClientProvider,
  hideBlockedUser,
  queryKeys,
} from "@marketplace/api-client/query";
import type { Conversation, UnreadRow } from "@marketplace/shared";
import {
  type BlockedUser,
  type ConfigFeatures,
  createDefaultConfig,
} from "@marketplace/shared/planned";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppDataContext } from "@/data/context";
import {
  createTestAppData,
  type FakeRoute,
  type TestAppData,
} from "@/data/testing";
import { useAdminActions } from "./hooks/useAdminActions";
import { useBlockUser } from "./hooks/useBlocks";
import { useModerationBadgeCount } from "./hooks/useModerationBadge";
import { ModerationScreen } from "./screens/ModerationScreen";
import { MessageReportScreen } from "./screens/ReportDetailScreens";
import { ReportSheetScreen } from "./screens/ReportSheetScreen";

const ME = "11111111-1111-4111-8111-111111111111";
const SELLER = "22222222-2222-4222-8222-222222222222";
const LISTING = "33333333-3333-4333-8333-333333333333";
const MESSAGE = "44444444-4444-4444-8444-444444444444";
const OTHER_LISTING = "55555555-5555-4555-8555-555555555555";

const mockSession = {
  status: "signedIn" as "signedIn" | "signedOut" | "restoring" | "banned",
  user: { id: ME, role: "user", name: "Ana", avatarUrl: null } as {
    id: string;
    role: string;
    name: string;
    avatarUrl: null;
  } | null,
  isAdmin: false,
};
const mockRequireAuth = jest.fn(async (_options?: unknown) => true);
const mockConfirm = jest.fn(async (_options: unknown) => true);
const mockToast = jest.fn();
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  setParams: jest.fn(),
  canGoBack: () => true,
};
let mockParams: Record<string, string> = {};

jest.mock("@/features/session", () => ({
  useSession: () => mockSession,
  useRequireAuth: () => mockRequireAuth,
}));

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  usePathname: () => "/report",
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

jest.mock("@/ui", () => ({
  ...jest.requireActual("@/ui"),
  confirm: (options: unknown) => mockConfirm(options),
  showToast: (options: unknown) => mockToast(options),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let app: TestAppData;

const INVALID = "This can't be reported. It may have been removed.";

function seedListing(sellerId: string) {
  app.data.queryClient.setQueryData(queryKeys.listings.detail(LISTING), {
    id: LISTING,
    title: "Road bike",
    description: null,
    price: 450,
    city: "Sofia",
    created_at: "2026-12-03T12:00:00.000Z",
    categoryId: null,
    category: null,
    seller: { id: sellerId, name: "Maria", avatarUrl: null },
    images: [],
  });
}

function signInAsAdmin() {
  mockSession.isAdmin = true;
  mockSession.user = { id: ME, role: "admin", name: "Ana", avatarUrl: null };
}

const messageGroup = {
  reportId: MESSAGE,
  messageId: MESSAGE,
  listingId: LISTING,
  listingTitle: "Road bike",
  senderId: SELLER,
  senderName: "Maria",
  bodySnapshot: "Send me your card number",
  count: 2,
  unseenCount: 1,
  reasons: ["scam"],
  lastReportedAt: "2026-12-01T10:00:00.000Z",
};

const listingGroup = {
  listingId: LISTING,
  listingTitle: "Road bike",
  count: 2,
  unseenCount: 1,
  reasons: ["scam", "other"],
  lastReportedAt: "2026-12-01T10:00:00.000Z",
};

const userGroup = {
  reportedId: SELLER,
  reportedEmail: "maria@example.com",
  reportedName: "Maria",
  count: 1,
  unseenCount: 2,
  reasons: ["harassment"],
  lastReportedAt: "2026-12-01T10:00:00.000Z",
};

function setup(
  routes: Record<string, FakeRoute | (() => Promise<FakeRoute>)> = {},
  features: Partial<ConfigFeatures> = {},
) {
  app?.data.queryClient.clear();
  app = createTestAppData({ routes });
  app.data.queryClient.setQueryData(
    queryKeys.config(),
    createDefaultConfig({ features }),
  );
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <AppDataContext value={app.data}>
        <QueryClientProvider client={app.data.queryClient}>
          <ApiClientProvider client={app.data.api}>
            {children}
          </ApiClientProvider>
        </QueryClientProvider>
      </AppDataContext>
    </SafeAreaProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.status = "signedIn";
  mockSession.user = { id: ME, role: "user", name: "Ana", avatarUrl: null };
  mockSession.isAdmin = false;
  mockParams = {};
});

afterEach(() => {
  app.data.queryClient.clear();
});

describe("report sheet", () => {
  it("keeps Submit disabled until a reason is chosen, then thanks the user", async () => {
    setup({ [`POST /listings/${LISTING}/reports`]: { status: 201 } });
    const onDismiss = jest.fn();
    await render(
      <ReportSheetScreen kind="listing" id={LISTING} onDismiss={onDismiss} />,
      { wrapper: Providers },
    );

    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toBeDisabled();
    expect(screen.getAllByRole("radio")).toHaveLength(4);

    await fireEvent.press(screen.getByRole("radio", { name: "Scam or fraud" }));
    expect(screen.getByRole("radio", { name: "Scam or fraud" })).toBeChecked();
    await fireEvent.press(screen.getByRole("button", { name: "Submit" }));

    expect(
      await screen.findByText("Thanks. We'll review this listing."),
    ).toBeOnTheScreen();
    expect(mockRequireAuth).toHaveBeenCalled();
    expect(app.fetch.calls).toContain(`POST /listings/${LISTING}/reports`);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("offers to block the seller after a listing report", async () => {
    setup(
      {
        [`POST /listings/${LISTING}/reports`]: { status: 201 },
        "GET /users/me/blocks": { status: 200, body: { users: [] } },
      },
      { userBlocking: true },
    );
    seedListing(SELLER);
    await render(
      <ReportSheetScreen kind="listing" id={LISTING} onDismiss={jest.fn()} />,
      { wrapper: Providers },
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Scam or fraud" }));
    await fireEvent.press(screen.getByRole("button", { name: "Submit" }));

    expect(
      await screen.findByText("Thanks. We'll review this listing."),
    ).toBeOnTheScreen();
    expect(
      await screen.findByRole("button", { name: "Block Maria" }),
    ).toBeOnTheScreen();
  });

  it("shows the invalid state for your own listing", async () => {
    setup();
    seedListing(ME);
    await render(
      <ReportSheetScreen kind="listing" id={LISTING} onDismiss={jest.fn()} />,
      { wrapper: Providers },
    );

    expect(screen.getByText(INVALID)).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
  });

  it("shows the invalid state for your own message", async () => {
    setup({}, { messageReports: true });
    app.data.queryClient.setQueryData(
      queryKeys.messages.thread(LISTING, SELLER),
      [
        {
          id: MESSAGE,
          sender_id: ME,
          receiver_id: SELLER,
          body: "Is it still available?",
          created_at: "2026-12-03T12:00:00.000Z",
          read_at: null,
        },
      ],
    );
    await render(
      <ReportSheetScreen
        kind="message"
        id={MESSAGE}
        listingId={LISTING}
        otherId={SELLER}
        onDismiss={jest.fn()}
      />,
      { wrapper: Providers },
    );

    expect(screen.getByText(INVALID)).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("sends one report on a double tap and keeps the thanks step", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    setup({
      [`POST /listings/${LISTING}/reports`]: async () => {
        await gate;
        return { status: 201 };
      },
    });
    const onDismiss = jest.fn();
    await render(
      <ReportSheetScreen kind="listing" id={LISTING} onDismiss={onDismiss} />,
      { wrapper: Providers },
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Other" }));
    const submit = screen.getByRole("button", { name: "Submit" });
    await act(async () => {
      fireEvent.press(submit);
      fireEvent.press(submit);
    });
    await act(async () => release());

    expect(
      await screen.findByText("Thanks. We'll review this listing."),
    ).toBeOnTheScreen();
    expect(
      app.fetch.calls.filter(
        (call) => call === `POST /listings/${LISTING}/reports`,
      ),
    ).toHaveLength(1);
    expect(mockRequireAuth).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("shows the already-reported info and closes on a 409", async () => {
    setup({
      [`POST /users/${SELLER}/reports`]: {
        status: 409,
        body: { error: "You've already reported this user." },
      },
    });
    const onDismiss = jest.fn();
    await render(
      <ReportSheetScreen kind="user" id={SELLER} onDismiss={onDismiss} />,
      { wrapper: Providers },
    );

    await fireEvent.press(
      screen.getByRole("radio", { name: "Fake profile or impersonation" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(onDismiss).toHaveBeenCalled());
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "You've already reported this." }),
    );
  });

  it("does not send the report when the guest declines to log in", async () => {
    setup();
    mockRequireAuth.mockResolvedValueOnce(false);
    await render(
      <ReportSheetScreen kind="listing" id={LISTING} onDismiss={jest.fn()} />,
      { wrapper: Providers },
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Other" }));
    await fireEvent.press(screen.getByRole("button", { name: "Submit" }));

    expect(app.fetch.calls).not.toContain(`POST /listings/${LISTING}/reports`);
  });
});

describe("feature flags", () => {
  it("hides the message report when its flag is off", async () => {
    setup({}, { messageReports: false });
    await render(
      <ReportSheetScreen
        kind="message"
        id={MESSAGE}
        listingId={LISTING}
        otherId={SELLER}
        onDismiss={jest.fn()}
      />,
      { wrapper: Providers },
    );

    expect(
      screen.getByText("Reporting messages isn't available right now."),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("reports a message and offers to block the sender when both flags are on", async () => {
    setup(
      {
        [`POST /messages/${MESSAGE}/reports`]: { status: 201 },
        [`GET /users/${SELLER}`]: {
          status: 200,
          body: {
            user: {
              id: SELLER,
              name: "Maria",
              city: null,
              avatarUrl: null,
              role: "user",
            },
          },
        },
        "GET /users/me/blocks": { status: 200, body: { users: [] } },
      },
      { messageReports: true, userBlocking: true },
    );
    await render(
      <ReportSheetScreen
        kind="message"
        id={MESSAGE}
        listingId={LISTING}
        otherId={SELLER}
        onDismiss={jest.fn()}
      />,
      { wrapper: Providers },
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Scam or fraud" }));
    await fireEvent.press(screen.getByRole("button", { name: "Submit" }));

    expect(
      await screen.findByText("Thanks. We'll review this message."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Also block this user?")).toBeOnTheScreen();
    expect(
      await screen.findByRole("button", { name: "Block Maria" }),
    ).toBeOnTheScreen();
  });

  it("does not offer blocking when the blocking flag is off", async () => {
    setup({ [`POST /users/${SELLER}/reports`]: { status: 201 } });
    await render(
      <ReportSheetScreen kind="user" id={SELLER} onDismiss={jest.fn()} />,
      { wrapper: Providers },
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Other" }));
    await fireEvent.press(screen.getByRole("button", { name: "Submit" }));

    expect(
      await screen.findByText("Thanks. We'll review this profile."),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Also block this user?")).toBeNull();
  });
});

describe("block cache effects", () => {
  const conversation = (otherId: string, listingId: string): Conversation => ({
    listingId,
    otherId,
    lastBody: "Hi",
    lastAt: "2026-12-01T10:00:00.000Z",
    lastFromMe: false,
    unread: 1,
    listing: null,
    other: null,
  });

  it("drops the blocked user's chats, unread rows, threads and listings", () => {
    setup();
    const client = app.data.queryClient;
    client.setQueryData<BlockedUser[]>(queryKeys.blocks(), []);
    client.setQueryData(queryKeys.messages.conversations(), [
      conversation(SELLER, LISTING),
      conversation(ME, OTHER_LISTING),
    ]);
    client.setQueryData<UnreadRow[]>(queryKeys.messages.unread(), [
      { listing_id: LISTING, sender_id: SELLER },
      { listing_id: OTHER_LISTING, sender_id: ME },
    ]);
    client.setQueryData(queryKeys.messages.thread(LISTING, SELLER), []);
    const page = (ids: string[]) => ({
      pages: [
        {
          listings: ids.map((id) => ({
            id,
            title: id,
            price: 1,
            city: null,
            created_at: "2026-12-01T10:00:00.000Z",
            images: [],
          })),
          total: ids.length,
        },
      ],
      pageParams: [{ mode: "offset", offset: 0 }],
    });
    client.setQueryData(queryKeys.listings.byUser(SELLER), page([LISTING]));
    client.setQueryData(
      queryKeys.listings.feed(),
      page([LISTING, OTHER_LISTING]),
    );

    hideBlockedUser(client, { id: SELLER, name: "Maria" });

    expect(
      client
        .getQueryData<Conversation[]>(queryKeys.messages.conversations())
        ?.map((row) => row.otherId),
    ).toEqual([ME]);
    expect(
      client.getQueryData<UnreadRow[]>(queryKeys.messages.unread()),
    ).toEqual([{ listing_id: OTHER_LISTING, sender_id: ME }]);
    expect(
      client.getQueryData(queryKeys.messages.thread(LISTING, SELLER)),
    ).toBeUndefined();
    const feed = client.getQueryData<ReturnType<typeof page>>(
      queryKeys.listings.feed(),
    );
    expect(feed?.pages[0]?.listings.map((listing) => listing.id)).toEqual([
      OTHER_LISTING,
    ]);
    expect(
      client.getQueryData<BlockedUser[]>(queryKeys.blocks())?.map((u) => u.id),
    ).toEqual([SELLER]);
  });

  it("confirms, posts the block, invalidates the feeds and toasts", async () => {
    setup(
      {
        [`POST /users/${SELLER}/block`]: { status: 204 },
        "GET /users/me/blocks": { status: 200, body: { users: [] } },
      },
      { userBlocking: true },
    );
    app.data.queryClient.setQueryData(queryKeys.listings.feed(), {
      pages: [],
      pageParams: [],
    });
    const { result } = await renderHook(() => useBlockUser(), {
      wrapper: Providers,
    });

    expect(result.current.enabled).toBe(true);
    let done = false;
    await act(async () => {
      done = await result.current.block({ id: SELLER, name: "Maria" });
    });

    expect(done).toBe(true);
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Block Maria?", destructive: true }),
    );
    expect(app.fetch.calls).toContain(`POST /users/${SELLER}/block`);
    expect(
      app.data.queryClient.getQueryState(queryKeys.listings.feed())
        ?.isInvalidated,
    ).toBe(true);
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Maria is blocked." }),
    );
  });

  it("unblocks, dropping the entry and refreshing the profile grid and feeds", async () => {
    setup(
      {
        [`DELETE /users/${SELLER}/block`]: { status: 204 },
        "GET /users/me/blocks": {
          status: 200,
          body: {
            users: [
              {
                id: SELLER,
                name: "Maria",
                avatarUrl: null,
                blockedAt: "2026-12-01T10:00:00.000Z",
              },
            ],
          },
        },
      },
      { userBlocking: true },
    );
    const client = app.data.queryClient;
    const empty = { pages: [], pageParams: [] };
    client.setQueryData(queryKeys.listings.byUser(SELLER), empty);
    client.setQueryData(queryKeys.listings.feed(), empty);
    const { result } = await renderHook(() => useBlockUser(), {
      wrapper: Providers,
    });
    await waitFor(() => expect(result.current.isBlocked(SELLER)).toBe(true));

    let done = false;
    await act(async () => {
      done = await result.current.unblock({ id: SELLER, name: "Maria" });
    });

    expect(done).toBe(true);
    expect(app.fetch.calls).toContain(`DELETE /users/${SELLER}/block`);
    expect(
      client.getQueryState(queryKeys.listings.byUser(SELLER))?.isInvalidated,
    ).toBe(true);
    expect(client.getQueryState(queryKeys.listings.feed())?.isInvalidated).toBe(
      true,
    );
    expect(
      client.getQueryState(queryKeys.blocks())?.isInvalidated ||
        app.fetch.calls.filter((call) => call === "GET /users/me/blocks")
          .length > 1,
    ).toBe(true);
  });

  it("does nothing when the user cancels or blocking is off", async () => {
    setup({}, { userBlocking: true });
    mockConfirm.mockResolvedValueOnce(false);
    const { result } = await renderHook(() => useBlockUser(), {
      wrapper: Providers,
    });
    await expect(
      result.current.block({ id: SELLER, name: "Maria" }),
    ).resolves.toBe(false);
    expect(app.fetch.calls).not.toContain(`POST /users/${SELLER}/block`);

    setup();
    const off = await renderHook(() => useBlockUser(), { wrapper: Providers });
    expect(off.result.current.enabled).toBe(false);
    await expect(
      off.result.current.block({ id: SELLER, name: "Maria" }),
    ).resolves.toBe(false);
  });
});

describe("admin guard", () => {
  it("shows not found to a signed-in user who is not an admin", async () => {
    setup();
    await render(<ModerationScreen />, { wrapper: Providers });

    expect(screen.getByText("Page not found")).toBeOnTheScreen();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(app.fetch.calls).not.toContain("GET /admin/reports");
  });

  it("shows not found to a guest", async () => {
    setup();
    mockSession.status = "signedOut";
    mockSession.user = null;
    await render(<ModerationScreen />, { wrapper: Providers });

    expect(screen.getByText("Page not found")).toBeOnTheScreen();
  });

  it("shows the reports queue to an admin", async () => {
    setup({
      "GET /admin/reports": {
        status: 200,
        body: {
          reports: [
            {
              listingId: LISTING,
              listingTitle: "Road bike",
              count: 2,
              unseenCount: 1,
              reasons: ["scam", "other"],
              lastReportedAt: "2026-12-01T10:00:00.000Z",
            },
          ],
        },
      },
    });
    mockSession.isAdmin = true;
    mockSession.user = { id: ME, role: "admin", name: "Ana", avatarUrl: null };
    await render(<ModerationScreen />, { wrapper: Providers });

    expect(screen.getByRole("tab", { name: "Listings" })).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: "Messages" })).toBeNull();
    expect(await screen.findByText("Road bike")).toBeOnTheScreen();
    expect(
      screen.getByText("2 reports · Scam or fraud, Other"),
    ).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole("button", { name: "Dismiss reports, Road bike" }),
    );
    await waitFor(() =>
      expect(mockConfirm).toHaveBeenCalledWith(
        expect.objectContaining({ destructive: true }),
      ),
    );
  });
});

describe("admin actions", () => {
  it("dismisses listing and message report groups from their queues", async () => {
    setup(
      {
        [`DELETE /admin/reports/${LISTING}`]: { status: 204 },
        [`DELETE /admin/message-reports/${MESSAGE}`]: { status: 204 },
        "GET /admin/reports": { status: 200, body: { reports: [] } },
        "GET /admin/message-reports": { status: 200, body: { reports: [] } },
      },
      { messageReports: true },
    );
    signInAsAdmin();
    const client = app.data.queryClient;
    client.setQueryData(queryKeys.admin.reports(), [listingGroup]);
    client.setQueryData(queryKeys.admin.messageReports(), [messageGroup]);
    const { result } = await renderHook(() => useAdminActions(), {
      wrapper: Providers,
    });

    await act(async () => {
      await result.current.dismiss("listing", LISTING);
      await result.current.dismiss("message", MESSAGE);
    });

    expect(app.fetch.calls).toEqual(
      expect.arrayContaining([
        `DELETE /admin/reports/${LISTING}`,
        `DELETE /admin/message-reports/${MESSAGE}`,
      ]),
    );
    expect(client.getQueryData(queryKeys.admin.reports())).toEqual([]);
    expect(client.getQueryData(queryKeys.admin.messageReports())).toEqual([]);
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Reports dismissed." }),
    );
  });

  it("removes a listing and refreshes the listing queue", async () => {
    setup({ [`DELETE /listings/${LISTING}`]: { status: 204 } });
    signInAsAdmin();
    const client = app.data.queryClient;
    client.setQueryData(queryKeys.admin.reports(), [listingGroup]);
    const { result } = await renderHook(() => useAdminActions(), {
      wrapper: Providers,
    });

    let done = false;
    await act(async () => {
      done = await result.current.removeListing(LISTING);
    });

    expect(done).toBe(true);
    expect(app.fetch.calls).toContain(`DELETE /listings/${LISTING}`);
    expect(client.getQueryState(queryKeys.admin.reports())?.isInvalidated).toBe(
      true,
    );
  });

  it("bans a user and refreshes the user queues", async () => {
    setup({
      [`PATCH /users/${SELLER}/role`]: {
        status: 200,
        body: {
          user: {
            id: SELLER,
            name: "Maria",
            city: null,
            avatarUrl: null,
            role: "banned",
          },
        },
      },
    });
    signInAsAdmin();
    const client = app.data.queryClient;
    client.setQueryData(queryKeys.admin.userReports(), [userGroup]);
    client.setQueryData(queryKeys.admin.users("all"), {
      pages: [[]],
      pageParams: [0],
    });
    const { result } = await renderHook(() => useAdminActions(), {
      wrapper: Providers,
    });

    await act(async () => {
      await result.current.toggleBan({
        id: SELLER,
        label: "Maria",
        banned: false,
      });
    });

    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Ban Maria?" }),
    );
    expect(
      client.getQueryData<{ role: string }>(queryKeys.users.detail(SELLER))
        ?.role,
    ).toBe("banned");
    expect(
      client.getQueryState(queryKeys.admin.userReports())?.isInvalidated,
    ).toBe(true);
    expect(
      client.getQueryState(queryKeys.admin.users("all"))?.isInvalidated,
    ).toBe(true);
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Maria has been banned." }),
    );
  });
});

describe("message report admin screens", () => {
  it("lists reported messages and dismisses one from the queue", async () => {
    let dismissed = false;
    setup(
      {
        "GET /admin/message-reports": async () => ({
          status: 200,
          body: { reports: dismissed ? [] : [messageGroup] },
        }),
        [`DELETE /admin/message-reports/${MESSAGE}`]: async () => {
          dismissed = true;
          return { status: 204 };
        },
      },
      { messageReports: true },
    );
    signInAsAdmin();
    mockParams = { tab: "messages" };
    await render(<ModerationScreen />, { wrapper: Providers });

    expect(screen.getByRole("tab", { name: "Messages" })).toBeOnTheScreen();
    expect(
      await screen.findByText("“Send me your card number”"),
    ).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole("button", { name: "Dismiss reports, From Maria" }),
    );

    await waitFor(() =>
      expect(app.fetch.calls).toContain(
        `DELETE /admin/message-reports/${MESSAGE}`,
      ),
    );
    await waitFor(() =>
      expect(screen.queryByText("“Send me your card number”")).toBeNull(),
    );
  });

  it("shows a message report, marks it seen and leaves after dismissing", async () => {
    setup(
      {
        [`GET /admin/message-reports/${MESSAGE}`]: {
          status: 200,
          body: {
            message: {
              id: MESSAGE,
              body: "Send me your card number",
              sentAt: "2026-12-01T09:00:00.000Z",
            },
            sender: { id: SELLER, name: "Maria", email: "maria@example.com" },
            listing: { id: LISTING, title: "Road bike" },
            reports: [
              {
                id: OTHER_LISTING,
                reason: "scam",
                created_at: "2026-12-01T10:00:00.000Z",
                reporter_id: ME,
                reporter_email: "ana@example.com",
                reporter_name: "Ana",
              },
            ],
          },
        },
        [`PATCH /admin/message-reports/${MESSAGE}/seen`]: { status: 204 },
        [`DELETE /admin/message-reports/${MESSAGE}`]: { status: 204 },
        "GET /admin/message-reports": { status: 200, body: { reports: [] } },
      },
      { messageReports: true },
    );
    signInAsAdmin();
    await render(<MessageReportScreen reportId={MESSAGE} />, {
      wrapper: Providers,
    });

    expect(
      await screen.findByText("Send me your card number"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Road bike")).toBeOnTheScreen();
    await waitFor(() =>
      expect(app.fetch.calls).toContain(
        `PATCH /admin/message-reports/${MESSAGE}/seen`,
      ),
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Dismiss reports" }),
    );
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(app.fetch.calls).toContain(
      `DELETE /admin/message-reports/${MESSAGE}`,
    );
  });

  it("does not load the message report when its flag is off", async () => {
    setup({}, { messageReports: false });
    signInAsAdmin();
    await render(<MessageReportScreen reportId={MESSAGE} />, {
      wrapper: Providers,
    });

    expect(
      screen.queryByRole("button", { name: "Dismiss reports" }),
    ).toBeNull();
    expect(app.fetch.calls).not.toContain(
      `GET /admin/message-reports/${MESSAGE}`,
    );
  });
});

describe("moderation badge", () => {
  const routes = {
    "GET /admin/reports": { status: 200, body: { reports: [listingGroup] } },
    "GET /admin/user-reports": { status: 200, body: { reports: [userGroup] } },
    "GET /admin/message-reports": {
      status: 200,
      body: { reports: [messageGroup] },
    },
  };

  it("stays at zero without fetching for a non-admin", async () => {
    setup(routes, { messageReports: true });
    const { result } = await renderHook(() => useModerationBadgeCount(), {
      wrapper: Providers,
    });

    expect(result.current).toBe(0);
    expect(app.fetch.calls.some((call) => call.includes("/admin/"))).toBe(
      false,
    );
  });

  it("counts listing and user reports but skips messages when the flag is off", async () => {
    setup(routes, { messageReports: false });
    signInAsAdmin();
    const { result } = await renderHook(() => useModerationBadgeCount(), {
      wrapper: Providers,
    });

    await waitFor(() => expect(result.current).toBe(3));
    expect(app.fetch.calls).not.toContain("GET /admin/message-reports");
  });

  it("adds unseen message reports when the flag is on", async () => {
    setup(routes, { messageReports: true });
    signInAsAdmin();
    const { result } = await renderHook(() => useModerationBadgeCount(), {
      wrapper: Providers,
    });

    await waitFor(() => expect(result.current).toBe(4));
  });
});
