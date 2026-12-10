import { ApiClientProvider, queryKeys } from "@marketplace/api-client/query";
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
import { useBlockUser } from "./hooks/useBlocks";
import { hideBlockedUser } from "./model/blockCache";
import { ModerationScreen } from "./screens/ModerationScreen";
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

function setup(
  routes: Record<string, FakeRoute> = {},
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

  it.each([
    ["offers to block the seller", SELLER, true],
    ["does not offer to block yourself", ME, false],
  ])("after a listing report %s", async (_label, sellerId, offered) => {
    setup(
      {
        [`POST /listings/${LISTING}/reports`]: { status: 201 },
        "GET /users/me/blocks": { status: 200, body: { users: [] } },
      },
      { userBlocking: true },
    );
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
    await render(
      <ReportSheetScreen kind="listing" id={LISTING} onDismiss={jest.fn()} />,
      { wrapper: Providers },
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Scam or fraud" }));
    await fireEvent.press(screen.getByRole("button", { name: "Submit" }));

    expect(
      await screen.findByText("Thanks. We'll review this listing."),
    ).toBeOnTheScreen();
    await waitFor(() =>
      expect(app.fetch.calls).toContain("GET /users/me/blocks"),
    );
    expect(screen.queryByRole("button", { name: "Block Maria" }) !== null).toBe(
      offered,
    );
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
