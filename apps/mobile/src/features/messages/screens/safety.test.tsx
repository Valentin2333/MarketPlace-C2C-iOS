import { queryKeys } from "@marketplace/api-client/query";
import {
  type ConfigFeatures,
  createDefaultConfig,
} from "@marketplace/shared/planned";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactNode } from "react";
import type { TestAppData } from "@/data/testing";
import type { MenuAction } from "@/ui";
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
const mockRequireAuth = jest.fn(async (_options?: unknown) => true);
const mockConfirm = jest.fn(async (_options: unknown) => true);
const mockShowActionMenu = jest.fn(
  (_options: { title?: string; actions: readonly MenuAction[] }) => undefined,
);
const mockSession = {
  status: "signedIn" as const,
  user: { id: me.id, role: "user", name: "Ana", avatarUrl: null },
  isAdmin: false,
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
    Stack: {
      Screen: ({ options }: { options?: { headerRight?: () => ReactNode } }) =>
        options?.headerRight?.() ?? null,
    },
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

jest.mock("../hooks/useEnvironment", () => ({
  ...jest.requireActual("../hooks/useEnvironment"),
  useRealtimeFallback: () => ({ polling: false, reconnecting: false }),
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

jest.mock("@/ui/overlay/dialogs", () => ({
  ...jest.requireActual("@/ui/overlay/dialogs"),
  confirm: (options: unknown) => mockConfirm(options),
  showActionMenu: (options: {
    title?: string;
    actions: readonly MenuAction[];
  }) => mockShowActionMenu(options),
}));

const threadPath = `/messages/${listingId}/${otherId}`;

const incoming = message(
  1,
  "other",
  "Is the bike still available?",
  "2026-12-09T10:00:00.000Z",
);
const outgoing = message(2, "me", "Yes, it is.", "2026-12-09T10:05:00.000Z");

const blockedEntry = {
  id: otherId,
  name: "Maria Seller",
  avatarUrl: null,
  blockedAt: "2026-12-01T00:00:00.000Z",
};

const baseRoutes: Routes = {
  [`GET /users/${otherId}`]: {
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
  [`GET /listings/${listingId}`]: {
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
  [`GET ${threadPath}`]: {
    status: 200,
    body: { messages: [incoming, outgoing] },
  },
  [`PATCH ${threadPath}/read`]: { status: 204 },
  "GET /messages/conversations": { status: 200, body: { conversations: [] } },
  "GET /messages/unread": { status: 200, body: { unread: [] } },
  "GET /users/me/blocks": { status: 200, body: { users: [] } },
};

let app: TestAppData;

async function renderThread(
  features: Partial<ConfigFeatures>,
  routes: Routes = {},
) {
  app = createMessagesApp({ ...baseRoutes, ...routes });
  app.data.queryClient.setQueryData(
    queryKeys.config(),
    createDefaultConfig({ features }),
  );
  await render(
    <TestProviders app={app}>
      <ThreadScreen params={{ listingId, otherId }} />
    </TestProviders>,
  );
  await screen.findByText("Is the bike still available?");
}

function lastMenu(): MenuAction[] {
  const call = mockShowActionMenu.mock.calls.at(-1);
  return [...(call?.[0].actions ?? [])];
}

function labels(actions: readonly MenuAction[]): string[] {
  return actions.map((action) => action.label);
}

async function bubbleMenu(label: RegExp): Promise<MenuAction[]> {
  await fireEvent(screen.getByLabelText(label), "longPress");
  return lastMenu();
}

async function headerMenu(): Promise<MenuAction[]> {
  await fireEvent.press(
    screen.getByRole("button", { name: "Conversation actions" }),
  );
  return lastMenu();
}

async function choose(actions: readonly MenuAction[], label: string) {
  const action = actions.find((item) => item.label === label);
  if (!action) throw new Error(`No menu action ${label}`);
  await act(async () => {
    await action.onPress();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => app?.data.queryClient.clear());

describe("Thread message reports", () => {
  it("offers Report on incoming messages when message reports are on", async () => {
    await renderThread({ messageReports: true });
    const actions = await bubbleMenu(/^Maria Seller, .+: Is the bike/);
    expect(labels(actions)).toContain("Report");
    await choose(actions, "Report");
    expect(mockPush).toHaveBeenCalledWith(
      `/report/message/${incoming.id}?listingId=${listingId}&otherId=${otherId}`,
    );
  });

  it("never offers Report on your own messages", async () => {
    await renderThread({ messageReports: true });
    const actions = await bubbleMenu(/^You, .+: Yes, it is\./);
    expect(labels(actions)).not.toContain("Report");
  });

  it("hides Report while message reports are off", async () => {
    await renderThread({ messageReports: false });
    const actions = await bubbleMenu(/^Maria Seller, .+: Is the bike/);
    expect(labels(actions)).not.toContain("Report");
  });
});

describe("Thread blocking", () => {
  it("leaves Block out of the header menu while blocking is off", async () => {
    await renderThread({ userBlocking: false });
    const actions = await headerMenu();
    expect(labels(actions)).toEqual([
      "View listing",
      "View profile",
      "Report user",
      "Delete chat",
    ]);
    expect(app.fetch.calls).not.toContain("GET /users/me/blocks");
  });

  it("reports the user from the header menu", async () => {
    await renderThread({ userBlocking: true });
    await choose(await headerMenu(), "Report user");
    expect(mockPush).toHaveBeenCalledWith(`/report/user/${otherId}`);
  });

  it("blocks after a confirm and disables the composer", async () => {
    let blocked = false;
    await renderThread(
      { userBlocking: true },
      {
        "GET /users/me/blocks": () => ({
          status: 200,
          body: { users: blocked ? [blockedEntry] : [] },
        }),
        [`POST /users/${otherId}/block`]: () => {
          blocked = true;
          return { status: 204 };
        },
      },
    );
    await waitFor(() =>
      expect(app.fetch.calls).toContain("GET /users/me/blocks"),
    );
    const actions = await headerMenu();
    expect(labels(actions)).toContain("Block user");
    await choose(actions, "Block user");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Block Maria Seller?" }),
    );
    expect(app.fetch.calls).toContain(`POST /users/${otherId}/block`);
    expect(await screen.findByTestId("blocked-banner")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("shows the blocked state up front and restores the composer on unblock", async () => {
    let blocked = true;
    await renderThread(
      { userBlocking: true },
      {
        "GET /users/me/blocks": () => ({
          status: 200,
          body: { users: blocked ? [blockedEntry] : [] },
        }),
        [`DELETE /users/${otherId}/block`]: () => {
          blocked = false;
          return { status: 204 };
        },
      },
    );
    expect(await screen.findByTestId("blocked-banner")).toBeOnTheScreen();
    expect(screen.getByLabelText("Message").props.editable).toBe(false);

    const actions = await headerMenu();
    expect(labels(actions)).toContain("Unblock");
    expect(labels(actions)).not.toContain("Block user");
    await choose(actions, "Unblock");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Unblock Maria Seller?" }),
    );
    await waitFor(() =>
      expect(screen.queryByTestId("blocked-banner")).toBeNull(),
    );
    expect(screen.getByLabelText("Message").props.editable).not.toBe(false);
  });

  it("restores the composer after a USER_BLOCKED refusal once the user is unblocked", async () => {
    let blocked = false;
    await renderThread(
      { userBlocking: true },
      {
        [`POST ${threadPath}`]: {
          status: 403,
          body: {
            error: "You can't message this user.",
            code: "USER_BLOCKED",
          },
        },
        "GET /users/me/blocks": () => ({
          status: 200,
          body: { users: blocked ? [blockedEntry] : [] },
        }),
        [`POST /users/${otherId}/block`]: () => {
          blocked = true;
          return { status: 204 };
        },
        [`DELETE /users/${otherId}/block`]: () => {
          blocked = false;
          return { status: 204 };
        },
      },
    );
    await fireEvent.changeText(screen.getByLabelText("Message"), "Hi");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByTestId("blocked-banner")).toBeOnTheScreen();

    await choose(await headerMenu(), "Block user");
    await waitFor(async () => {
      expect(labels(await headerMenu())).toContain("Unblock");
    });
    await choose(await headerMenu(), "Unblock");
    await waitFor(() =>
      expect(screen.queryByTestId("blocked-banner")).toBeNull(),
    );
    expect(screen.getByLabelText("Message").props.editable).not.toBe(false);
  });
});

describe("Inbox long-press blocking", () => {
  const rowLabel =
    "Maria Seller, Road bike, Is it still available?, Now, 2 unread";

  async function renderInbox(
    features: Partial<ConfigFeatures>,
    routes: Routes = {},
  ) {
    app = createMessagesApp({
      ...baseRoutes,
      "GET /messages/conversations": {
        status: 200,
        body: { conversations: [conversation()] },
      },
      ...routes,
    });
    app.data.queryClient.setQueryData(
      queryKeys.config(),
      createDefaultConfig({ features }),
    );
    await render(
      <TestProviders app={app}>
        <InboxScreen />
      </TestProviders>,
    );
    await screen.findByLabelText(rowLabel);
  }

  async function rowMenu(): Promise<MenuAction[]> {
    await fireEvent(screen.getByLabelText(rowLabel), "longPress");
    return lastMenu();
  }

  it("offers Block next to Report user and blocks after a confirm", async () => {
    await renderInbox(
      { userBlocking: true },
      { [`POST /users/${otherId}/block`]: { status: 204 } },
    );
    await waitFor(() =>
      expect(app.fetch.calls).toContain("GET /users/me/blocks"),
    );
    const actions = await rowMenu();
    expect(labels(actions)).toEqual([
      "View listing",
      "View profile",
      "Report user",
      "Block",
      "Delete chat",
    ]);
    await choose(actions, "Report user");
    expect(mockPush).toHaveBeenCalledWith(`/report/user/${otherId}`);
    await choose(actions, "Block");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Block Maria Seller?" }),
    );
    expect(app.fetch.calls).toContain(`POST /users/${otherId}/block`);
  });

  it("offers Unblock with a confirm for a blocked person", async () => {
    await renderInbox(
      { userBlocking: true },
      {
        "GET /users/me/blocks": {
          status: 200,
          body: { users: [blockedEntry] },
        },
        [`DELETE /users/${otherId}/block`]: { status: 204 },
      },
    );
    await waitFor(async () => {
      expect(labels(await rowMenu())).toContain("Unblock");
    });
    await choose(await rowMenu(), "Unblock");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Unblock Maria Seller?" }),
    );
    expect(app.fetch.calls).toContain(`DELETE /users/${otherId}/block`);
  });

  it("leaves Block out while blocking is off", async () => {
    await renderInbox({ userBlocking: false });
    const actions = await rowMenu();
    expect(labels(actions)).not.toContain("Block");
    expect(labels(actions)).toContain("Report user");
  });
});
