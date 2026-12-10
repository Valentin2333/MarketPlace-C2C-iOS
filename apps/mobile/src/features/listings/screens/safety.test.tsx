import { ApiClientProvider, queryKeys } from "@marketplace/api-client/query";
import {
  type ConfigFeatures,
  createDefaultConfig,
} from "@marketplace/shared/planned";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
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
import { FavoritesRuntime } from "@/features/favorites";
import type { MenuAction } from "@/ui";
import { ListingDetailScreen } from "./ListingDetailScreen";
import { PublicProfileRoute, PublicProfileScreen } from "./PublicProfileScreen";

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  navigate: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  setParams: jest.fn(),
};
let mockParams: Record<string, string> = {};
const mockRequireAuth = jest.fn(async (_options?: unknown) => false);
const mockShowActionMenu = jest.fn(
  (_options: { title?: string; actions: readonly MenuAction[] }) => undefined,
);
const mockConfirm = jest.fn(async (_options: unknown) => true);
let mockSession: {
  status: "signedOut" | "signedIn";
  user: { id: string; role: string; name: string; avatarUrl: null } | null;
  isAdmin: boolean;
} = { status: "signedOut", user: null, isAdmin: false };

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  usePathname: () => "/listings",
  Stack: {
    Screen: ({ options }: { options?: { headerRight?: () => ReactNode } }) =>
      options?.headerRight?.() ?? null,
  },
}));

jest.mock("@/features/session", () => ({
  LOGIN_PATH: "/login",
  REGISTER_PATH: "/register",
  useSession: () => mockSession,
  useRequireAuth: () => mockRequireAuth,
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

jest.mock("@/platform/share", () => ({
  shareLink: jest.fn(async () => "shared"),
}));

jest.mock("../components/ZoomableImage", () => ({
  ZoomableImage: () => null,
}));

jest.mock("@/ui/overlay/dialogs", () => ({
  ...jest.requireActual("@/ui/overlay/dialogs"),
  confirm: (options: unknown) => mockConfirm(options),
  showActionMenu: (options: {
    title?: string;
    actions: readonly MenuAction[];
  }) => mockShowActionMenu(options),
}));

const meId = "00000000-0000-4000-8001-000000000001";
const sellerId = "00000000-0000-4000-8001-000000000002";
const listingId = "00000000-0000-4000-8002-000000000001";

const detail = {
  id: listingId,
  title: "City bike",
  description: "A sturdy bike.",
  price: 180,
  city: "Plovdiv",
  created_at: "2026-01-02T10:00:00.000Z",
  categoryId: null,
  category: null,
  seller: { id: sellerId, name: "Maria Seller", avatarUrl: null },
  images: [],
};

const sellerProfile = {
  id: sellerId,
  name: "Maria Seller",
  city: "Plovdiv",
  avatarUrl: null,
  role: "user",
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let app: TestAppData;

function setup(
  features: Partial<ConfigFeatures> = {},
  routes: Record<string, FakeRoute> = {},
) {
  app = createTestAppData({
    routes: {
      [`GET /listings/${listingId}`]: {
        status: 200,
        body: { listing: detail },
      },
      [`GET /users/${sellerId}`]: {
        status: 200,
        body: { user: sellerProfile },
      },
      "GET /users/me/blocks": { status: 200, body: { users: [] } },
      "GET /favorites": { status: 200, body: { favorites: [] } },
      ...routes,
    },
  });
  app.data.queryClient.setQueryData(
    queryKeys.config(),
    createDefaultConfig({ features }),
  );
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <AppDataContext value={app.data}>
        <ApiClientProvider client={app.data.api}>
          <QueryClientProvider client={app.data.queryClient}>
            <FavoritesRuntime>{children}</FavoritesRuntime>
          </QueryClientProvider>
        </ApiClientProvider>
      </AppDataContext>
    </SafeAreaProvider>
  );
}

function signIn(id: string, admin = false) {
  mockSession = {
    status: "signedIn",
    user: { id, role: admin ? "admin" : "user", name: "Ana", avatarUrl: null },
    isAdmin: admin,
  };
}

async function openMenu(): Promise<MenuAction[]> {
  await fireEvent.press(
    await screen.findByRole("button", { name: "More actions" }),
  );
  const call = mockShowActionMenu.mock.calls.at(-1);
  return [...(call?.[0].actions ?? [])];
}

function labels(actions: readonly MenuAction[]): string[] {
  return actions.map((action) => action.label);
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
  mockRequireAuth.mockImplementation(async () => false);
  mockParams = {};
  mockSession = { status: "signedOut", user: null, isAdmin: false };
});

afterEach(() => app.data.queryClient.clear());

describe("Listing detail report entry", () => {
  it("lets a signed-in buyer report the listing", async () => {
    signIn(meId);
    mockRequireAuth.mockResolvedValueOnce(true);
    setup();
    await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    const actions = await openMenu();
    expect(labels(actions)).toEqual(["Report listing"]);
    await choose(actions, "Report listing");
    expect(mockRouter.push).toHaveBeenCalledWith(
      `/report/listing/${listingId}`,
    );
  });

  it("sends a guest through log in before reporting", async () => {
    setup();
    await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    const actions = await openMenu();
    await choose(actions, "Report listing");
    expect(mockRequireAuth).toHaveBeenCalledWith({
      returnTo: `/listings/${listingId}`,
    });
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("hides Report listing from the owner", async () => {
    signIn(sellerId);
    setup();
    await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    const actions = await openMenu();
    expect(labels(actions)).not.toContain("Report listing");
    expect(labels(actions)).toEqual(["Share", "Edit", "Delete"]);
  });
});

describe("Listing detail block entry", () => {
  it("blocks the seller after a confirm", async () => {
    signIn(meId);
    mockRequireAuth.mockResolvedValue(true);
    setup(
      { userBlocking: true },
      { [`POST /users/${sellerId}/block`]: { status: 204 } },
    );
    await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    await waitFor(() =>
      expect(app.fetch.calls).toContain("GET /users/me/blocks"),
    );
    const actions = await openMenu();
    expect(labels(actions)).toEqual(["Report listing", "Block seller"]);
    await choose(actions, "Block seller");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Block Maria Seller?" }),
    );
    expect(app.fetch.calls).toContain(`POST /users/${sellerId}/block`);
  });

  it("offers Unblock seller when the seller is already blocked", async () => {
    signIn(meId);
    mockRequireAuth.mockResolvedValue(true);
    setup(
      { userBlocking: true },
      {
        "GET /users/me/blocks": {
          status: 200,
          body: {
            users: [
              {
                id: sellerId,
                name: "Maria Seller",
                avatarUrl: null,
                blockedAt: "2026-12-01T00:00:00.000Z",
              },
            ],
          },
        },
        [`DELETE /users/${sellerId}/block`]: { status: 204 },
      },
    );
    await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    await waitFor(async () => {
      expect(labels(await openMenu())).toEqual([
        "Report listing",
        "Unblock seller",
      ]);
    });
    await choose(await openMenu(), "Unblock seller");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Unblock Maria Seller?" }),
    );
    expect(app.fetch.calls).toContain(`DELETE /users/${sellerId}/block`);
  });

  it("sends a guest through log in before blocking", async () => {
    setup({ userBlocking: true });
    await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    const actions = await openMenu();
    await choose(actions, "Block seller");
    expect(mockRequireAuth).toHaveBeenCalled();
    expect(mockConfirm).not.toHaveBeenCalled();
    expect(app.fetch.calls).not.toContain(`POST /users/${sellerId}/block`);
  });

  it("hides Block seller while blocking is off and from the owner", async () => {
    signIn(meId);
    setup({ userBlocking: false });
    const view = await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    expect(labels(await openMenu())).not.toContain("Block seller");
    await view.unmount();
    app.data.queryClient.clear();
    signIn(sellerId);
    setup({ userBlocking: true });
    await render(<ListingDetailScreen id={listingId} />, {
      wrapper: Providers,
    });
    const owner = labels(await openMenu());
    expect(owner).not.toContain("Block seller");
    expect(owner).not.toContain("Unblock seller");
  });
});

describe("Public profile menu", () => {
  it("offers Report user and Block when blocking is on", async () => {
    signIn(meId);
    mockRequireAuth.mockResolvedValue(true);
    setup(
      { userBlocking: true },
      { [`POST /users/${sellerId}/block`]: { status: 204 } },
    );
    await render(<PublicProfileScreen id={sellerId} />, {
      wrapper: Providers,
    });
    await waitFor(() =>
      expect(app.fetch.calls).toContain("GET /users/me/blocks"),
    );
    const actions = await openMenu();
    expect(labels(actions)).toEqual(["Report user", "Block"]);

    await choose(actions, "Report user");
    expect(mockRouter.push).toHaveBeenCalledWith(`/report/user/${sellerId}`);

    await choose(actions, "Block");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Block Maria Seller?" }),
    );
    expect(app.fetch.calls).toContain(`POST /users/${sellerId}/block`);
  });

  it("offers Unblock for someone already blocked", async () => {
    signIn(meId);
    mockRequireAuth.mockResolvedValue(true);
    setup(
      { userBlocking: true },
      {
        "GET /users/me/blocks": {
          status: 200,
          body: {
            users: [
              {
                id: sellerId,
                name: "Maria Seller",
                avatarUrl: null,
                blockedAt: "2026-12-01T00:00:00.000Z",
              },
            ],
          },
        },
        [`DELETE /users/${sellerId}/block`]: { status: 204 },
      },
    );
    await render(<PublicProfileScreen id={sellerId} />, {
      wrapper: Providers,
    });
    await waitFor(async () => {
      const actions = await openMenu();
      expect(labels(actions)).toEqual(["Report user", "Unblock"]);
    });
    const actions = await openMenu();
    await choose(actions, "Unblock");
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Unblock Maria Seller?" }),
    );
    expect(app.fetch.calls).toContain(`DELETE /users/${sellerId}/block`);
  });

  it("leaves Block out when blocking is off", async () => {
    signIn(meId);
    setup({ userBlocking: false });
    await render(<PublicProfileScreen id={sellerId} />, {
      wrapper: Providers,
    });
    const actions = await openMenu();
    expect(labels(actions)).toEqual(["Report user"]);
    expect(app.fetch.calls).not.toContain("GET /users/me/blocks");
  });

  it("shows your own public profile without the menu", async () => {
    signIn(sellerId);
    setup({ userBlocking: true });
    await render(<PublicProfileScreen id={sellerId} />, {
      wrapper: Providers,
    });
    expect(
      await screen.findByRole("header", { name: "Maria Seller" }),
    ).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull();
  });

  it("shows the admin ban control from the route", async () => {
    signIn(meId, true);
    mockParams = { id: sellerId };
    setup();
    await render(<PublicProfileRoute />, { wrapper: Providers });
    expect(
      await screen.findByRole("button", { name: "Ban user" }),
    ).toBeOnTheScreen();
  });

  it("keeps the ban control away from regular users", async () => {
    signIn(meId);
    mockParams = { id: sellerId };
    setup();
    await render(<PublicProfileRoute />, { wrapper: Providers });
    await screen.findByRole("button", { name: "More actions" });
    expect(screen.queryByRole("button", { name: "Ban user" })).toBeNull();
  });
});
