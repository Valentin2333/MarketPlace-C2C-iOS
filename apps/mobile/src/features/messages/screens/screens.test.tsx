import { applyRealtimeEvent, queryKeys } from "@marketplace/api-client/query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { RealtimeContextPatch } from "@/data";
import type { TestAppData } from "@/data/testing";
import {
  conversation,
  createMessagesApp,
  listingId,
  me,
  message,
  otherId,
  type Routes,
  TestProviders,
} from "../testing";
import { InboxScreen } from "./InboxScreen";
import { ThreadScreen } from "./ThreadScreen";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRequireAuth = jest.fn(async () => false);
let mockSession: {
  status: "restoring" | "signedOut" | "signedIn" | "banned";
  user: { id: string; role: "user"; name: string; avatarUrl: null } | null;
  isAdmin: boolean;
};

jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      navigate: mockPush,
      back: jest.fn(),
    }),
    useFocusEffect: (effect: () => undefined | (() => void)) =>
      useEffect(effect, [effect]),
    Stack: { Screen: () => null },
  };
});

jest.mock("expo-router/react-navigation", () => ({
  useHeaderHeight: () => 0,
}));

jest.mock("react-native-gesture-handler/ReanimatedSwipeable", () => ({
  __esModule: true,
  default: ({ children }: { children: unknown }) => children,
}));

jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn(async () => true),
}));

let mockFallback = { polling: false, reconnecting: false };

jest.mock("../hooks/useEnvironment", () => ({
  ...jest.requireActual("../hooks/useEnvironment"),
  THREAD_POLL_MS: 150,
  useRealtimeFallback: () => mockFallback,
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

jest.mock("@/platform/app-state", () => ({
  currentAppState: () => "active",
  subscribeToAppState: () => () => undefined,
}));

jest.mock("@/features/session", () => ({
  useSession: () => mockSession,
  useRequireAuth: () => mockRequireAuth,
  REGISTER_PATH: "/register",
}));

const threadPath = `/messages/${listingId}/${otherId}`;

const baseThreadRoutes: Routes = {
  "GET /users/22222222-2222-4222-8222-222222222222": {
    status: 200,
    body: {
      user: {
        id: otherId,
        name: "Maria Seller",
        city: "Plovdiv",
        avatarUrl: null,
        role: "user",
      },
    },
  },
  "GET /listings/33333333-3333-4333-8333-333333333333": {
    status: 200,
    body: {
      listing: {
        id: listingId,
        title: "Road bike",
        description: null,
        price: 120,
        city: "Sofia",
        created_at: "2026-12-01T10:00:00.000Z",
        categoryId: null,
        category: null,
        seller: null,
        images: [],
      },
    },
  },
  [`PATCH ${threadPath}/read`]: { status: 204 },
  "GET /messages/conversations": { status: 200, body: { conversations: [] } },
  "GET /messages/unread": { status: 200, body: { unread: [] } },
};

let app: TestAppData;

function signIn() {
  mockSession = {
    status: "signedIn",
    user: { id: me.id, role: "user", name: me.name ?? "Ana", avatarUrl: null },
    isAdmin: false,
  };
}

beforeEach(() => {
  mockFallback = { polling: false, reconnecting: false };
  mockPush.mockClear();
  mockReplace.mockClear();
  mockRequireAuth.mockClear();
  signIn();
});

afterEach(() => app?.data.queryClient.clear());

async function renderInbox(routes: Routes) {
  app = createMessagesApp(routes);
  await render(
    <TestProviders app={app}>
      <InboxScreen />
    </TestProviders>,
  );
}

async function renderThread(
  routes: Routes,
  prepare?: (app: TestAppData) => void,
) {
  app = createMessagesApp({ ...baseThreadRoutes, ...routes });
  prepare?.(app);
  await render(
    <TestProviders app={app}>
      <ThreadScreen params={{ listingId, otherId }} />
    </TestProviders>,
  );
}

describe("InboxScreen", () => {
  it("lists conversations with the listing, preview and unread state", async () => {
    await renderInbox({
      "GET /messages/conversations": {
        status: 200,
        body: {
          conversations: [
            conversation(),
            conversation({
              listingId: "55555555-5555-4555-8555-555555555555",
              lastBody: "See you then",
              lastFromMe: true,
              unread: 0,
              listing: null,
              other: null,
            }),
          ],
        },
      },
    });

    expect(
      await screen.findByLabelText(
        "Maria Seller, Now, Road bike, Is it still available?, 2 unread",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        /^Unknown user, .+, Listing unavailable, You: See you then$/,
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByLabelText(
        "Maria Seller, Now, Road bike, Is it still available?, 2 unread",
      ),
    );
    expect(mockPush).toHaveBeenCalledWith(threadPath);
  });

  it("shows the empty state", async () => {
    await renderInbox({
      "GET /messages/conversations": {
        status: 200,
        body: { conversations: [] },
      },
    });
    expect(
      await screen.findByText("You don't have any conversations yet."),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Browse listings" }),
    ).toBeOnTheScreen();
  });

  it("asks guests to log in", async () => {
    mockSession = { status: "signedOut", user: null, isAdmin: false };
    await renderInbox({});
    expect(screen.getByText("Log in to see your messages.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(mockRequireAuth).toHaveBeenCalledWith({ returnTo: "/messages" });
  });

  it("shows an error state with retry when loading fails", async () => {
    await renderInbox({
      "GET /messages/conversations": { status: 400, body: { error: "Nope" } },
    });
    expect(await screen.findByTestId("error-state")).toBeOnTheScreen();
  });
});

describe("ThreadScreen", () => {
  const history = [
    message(
      1,
      "other",
      "Is the bike still available?",
      "2026-12-09T10:00:00.000Z",
    ),
    message(
      2,
      "me",
      "Yes, it is.",
      "2026-12-09T10:05:00.000Z",
      "2026-12-09T10:06:00.000Z",
    ),
  ];

  it("renders the history with VoiceOver labels and marks the thread read", async () => {
    await renderThread({
      [`GET ${threadPath}`]: { status: 200, body: { messages: history } },
    });

    expect(
      await screen.findByText("Is the bike still available?"),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        /^Maria Seller, .+: Is the bike still available\?$/,
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/^You, .+: Yes, it is\., Seen$/),
    ).toBeOnTheScreen();
    expect(await screen.findByText("Road bike")).toBeOnTheScreen();
    await waitFor(() =>
      expect(app.fetch.calls).toContain(`PATCH ${threadPath}/read`),
    );
  });

  it("enables Send only for non-empty text", async () => {
    await renderThread({
      [`GET ${threadPath}`]: { status: 200, body: { messages: history } },
    });
    await screen.findByText("Yes, it is.");
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Message"), "   ");
    expect(send).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Message"), "Hello");
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  });

  it("shows the optimistic bubble, then the server message", async () => {
    let answer: (() => void) | undefined;
    await renderThread({
      [`GET ${threadPath}`]: { status: 200, body: { messages: history } },
      [`POST ${threadPath}`]: () =>
        new Promise((resolve) => {
          answer = () =>
            resolve({
              status: 201,
              body: {
                message: message(
                  3,
                  "me",
                  "Can I come at 6?",
                  new Date().toISOString(),
                ),
              },
            });
        }),
    });
    await screen.findByText("Yes, it is.");

    await fireEvent.changeText(
      screen.getByLabelText("Message"),
      "Can I come at 6?",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByLabelText(/^You, .+: Can I come at 6\?, Sending…$/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Message").props.value).toBe("");

    await waitFor(() => expect(answer).toBeDefined());
    await act(async () => answer?.());
    await waitFor(() =>
      expect(
        screen.getByLabelText(/^You, .+: Can I come at 6\?, Sent$/),
      ).toBeOnTheScreen(),
    );
    expect(
      screen.queryByText(/Sending…/, { includeHiddenElements: true }),
    ).toBeNull();
  });

  it("rolls a failed send back to a retryable bubble", async () => {
    await renderThread({
      [`GET ${threadPath}`]: { status: 200, body: { messages: history } },
      [`POST ${threadPath}`]: { status: 500, body: { error: "Boom" } },
    });
    await screen.findByText("Yes, it is.");

    await fireEvent.changeText(screen.getByLabelText("Message"), "Hello?");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));

    const bubble = await screen.findByLabelText(
      /^You, .+: Hello\?, Not delivered$/,
    );
    expect(
      screen.getByText(/Not sent\. Tap to retry\./, {
        includeHiddenElements: true,
      }),
    ).toBeOnTheScreen();
    expect(bubble).toBeOnTheScreen();
    expect(bubble.props.accessibilityHint).toBe("Double-tap to retry");
    expect(
      screen.getByLabelText(/^You, .+: Yes, it is\., Seen$/),
    ).toBeOnTheScreen();
  });

  it("shows the empty thread copy", async () => {
    await renderThread({
      [`GET ${threadPath}`]: { status: 200, body: { messages: [] } },
    });
    expect(
      await screen.findByText("No messages yet. Say hello 👋"),
    ).toBeOnTheScreen();
  });

  it("disables the composer when the pair is blocked", async () => {
    app = createMessagesApp({
      ...baseThreadRoutes,
      [`GET ${threadPath}`]: { status: 200, body: { messages: [] } },
    });
    app.data.queryClient.setQueryData(queryKeys.blocks(), {
      users: [
        {
          id: otherId,
          name: "Maria Seller",
          avatarUrl: null,
          blockedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
    });
    await render(
      <TestProviders app={app}>
        <ThreadScreen params={{ listingId, otherId }} />
      </TestProviders>,
    );

    expect(await screen.findByTestId("blocked-banner")).toBeOnTheScreen();
    expect(
      screen.getAllByText("You can't message this person.").length,
    ).toBeGreaterThan(0);
    expect(screen.getByLabelText("Message").props.editable).toBe(false);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("switches to the blocked state when the server refuses with USER_BLOCKED", async () => {
    await renderThread({
      [`GET ${threadPath}`]: { status: 200, body: { messages: history } },
      [`POST ${threadPath}`]: {
        status: 403,
        body: { error: "You can't message this user.", code: "USER_BLOCKED" },
      },
    });
    await screen.findByText("Yes, it is.");
    await fireEvent.changeText(screen.getByLabelText("Message"), "Hi");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByTestId("blocked-banner")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(screen.queryByText("Hi")).toBeNull();
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
  });

  it("loads older messages when scrolling to the top", async () => {
    const older = message(
      0,
      "other",
      "Hello there",
      "2026-12-08T09:00:00.000Z",
    );
    let calls = 0;
    await renderThread({
      [`GET ${threadPath}`]: () => {
        calls += 1;
        return calls === 1
          ? { status: 200, body: { messages: history, nextCursor: "c1" } }
          : { status: 200, body: { messages: [older], nextCursor: null } };
      },
    });

    expect(await screen.findByText("Yes, it is.")).toBeOnTheScreen();
    expect(screen.queryByText("Hello there")).toBeNull();
    await waitFor(async () => {
      await fireEvent(screen.getByTestId("thread-list"), "endReached");
      expect(screen.getByText("Hello there")).toBeOnTheScreen();
    });
    expect(screen.getByText("Yes, it is.")).toBeOnTheScreen();
  });

  it("keeps the composer disabled until the thread has loaded", async () => {
    await renderThread({
      [`GET ${threadPath}`]: () => new Promise(() => undefined),
    });
    await fireEvent.changeText(screen.getByLabelText("Message"), "Hello");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("marks read once per incoming message, also when it arrives live", async () => {
    const contexts: RealtimeContextPatch[] = [];
    await renderThread(
      { [`GET ${threadPath}`]: { status: 200, body: { messages: history } } },
      (created) => {
        const original = created.data.realtime.setContext;
        jest
          .spyOn(created.data.realtime, "setContext")
          .mockImplementation((patch) => {
            contexts.push(patch);
            original(patch);
          });
      },
    );
    const patches = () =>
      app.fetch.calls.filter((call) => call === `PATCH ${threadPath}/read`)
        .length;
    await screen.findByText("Yes, it is.");
    await waitFor(() => expect(patches()).toBe(1));

    const focused = contexts.findLast((patch) => patch.focusedThread);
    expect(focused?.focusedThread).toEqual({ listingId, otherId });
    await act(async () => {
      applyRealtimeEvent(
        app.data.queryClient,
        {
          event: "message:new",
          payload: {
            listingId,
            message: message(
              5,
              "other",
              "Still there?",
              new Date().toISOString(),
            ),
          },
        },
        { ...focused, meId: me.id, isAdmin: false },
      );
    });
    expect(await screen.findByText("Still there?")).toBeOnTheScreen();
    await waitFor(() => expect(patches()).toBe(2));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(patches()).toBe(2);
  });

  it("does not mark read when nothing came from the other person", async () => {
    await renderThread({
      [`GET ${threadPath}`]: {
        status: 200,
        body: { messages: [history[1]] },
      },
    });
    await screen.findByText("Yes, it is.");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(app.fetch.calls).not.toContain(`PATCH ${threadPath}/read`);
  });

  it("keeps a live message that arrives during the first load", async () => {
    let answer: (() => void) | undefined;
    await renderThread({
      [`GET ${threadPath}`]: () =>
        new Promise((resolve) => {
          answer = () => resolve({ status: 200, body: { messages: history } });
        }),
    });
    await waitFor(() => expect(answer).toBeDefined());
    await act(async () => {
      applyRealtimeEvent(
        app.data.queryClient,
        {
          event: "message:new",
          payload: {
            listingId,
            message: message(
              6,
              "other",
              "Are you there?",
              "2026-12-09T10:07:00.000Z",
            ),
          },
        },
        { meId: me.id, isAdmin: false },
      );
    });
    await act(async () => answer?.());
    expect(await screen.findByText("Are you there?")).toBeOnTheScreen();
    expect(screen.getByText("Yes, it is.")).toBeOnTheScreen();
  });

  it("polls only the newest page, once per tick, after older pages load", async () => {
    const older = message(
      0,
      "other",
      "Hello there",
      "2026-12-08T09:00:00.000Z",
    );
    let calls = 0;
    await renderThread({
      [`GET ${threadPath}`]: () => {
        calls += 1;
        return calls === 2
          ? { status: 200, body: { messages: [older], nextCursor: null } }
          : { status: 200, body: { messages: history, nextCursor: "c1" } };
      },
    });
    await screen.findByText("Yes, it is.");
    await fireEvent(screen.getByTestId("thread-list"), "endReached");
    await screen.findByText("Hello there");
    expect(calls).toBe(2);

    mockFallback = { polling: true, reconnecting: false };
    await screen.rerender(
      <TestProviders app={app}>
        <ThreadScreen params={{ listingId, otherId }} />
      </TestProviders>,
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    mockFallback = { polling: false, reconnecting: false };
    const ticks = calls - 2;
    expect(ticks).toBeGreaterThanOrEqual(2);
    expect(ticks).toBeLessThanOrEqual(4);
    expect(screen.getByText("Hello there")).toBeOnTheScreen();
  });

  it("rejects malformed ids with a not-found state", async () => {
    app = createMessagesApp({});
    await render(
      <TestProviders app={app}>
        <ThreadScreen params={{ listingId: "x", otherId: "y" }} />
      </TestProviders>,
    );
    expect(screen.getByText("Chat not found")).toBeOnTheScreen();
  });

  it("sends a guest to log in", async () => {
    mockSession = { status: "signedOut", user: null, isAdmin: false };
    app = createMessagesApp({});
    await render(
      <TestProviders app={app}>
        <ThreadScreen params={{ listingId, otherId }} />
      </TestProviders>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(mockRequireAuth).toHaveBeenCalled();
  });
});
