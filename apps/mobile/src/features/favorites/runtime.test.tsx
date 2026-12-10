import { ApiClientProvider } from "@marketplace/api-client/query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { Pressable, Text } from "react-native";
import { AppDataContext } from "@/data/context";
import {
  createTestAppData,
  type FakeRoute,
  type TestAppData,
} from "@/data/testing";
import { FavoritesRuntime } from "./components/FavoritesRuntime";
import { useFavoriteToggle } from "./hooks/useFavorite";
import { useFavoriteListings } from "./hooks/useFavoriteListings";
import {
  clearPendingFavorite,
  FAVORITE_INTENT_TTL_MS,
  hasPendingFavorite,
  setPendingFavorite,
  takePendingFavorite,
} from "./model/intent";

type Status = "restoring" | "signedOut" | "signedIn";

let mockStatus: Status = "signedOut";
let mockPathname = "/listings";
const mockRequireAuth = jest.fn(async () => false);
const mockShowToast = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => mockPathname,
}));

jest.mock("@/features/session", () => ({
  LOGIN_PATH: "/login",
  REGISTER_PATH: "/register",
  useSession: () => ({ status: mockStatus, user: null, isAdmin: false }),
  useRequireAuth: () => mockRequireAuth,
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

jest.mock("@/ui/overlay/store", () => ({
  ...jest.requireActual("@/ui/overlay/store"),
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

const lampId = "00000000-0000-4000-8002-000000000011";
const otherId = "00000000-0000-4000-8002-000000000012";

let app: TestAppData;
let favoriteIds: string[];

function Providers({ children }: { children: ReactNode }) {
  return (
    <AppDataContext value={app.data}>
      <ApiClientProvider client={app.data.api}>
        <QueryClientProvider client={app.data.queryClient}>
          <FavoritesRuntime>{children}</FavoritesRuntime>
        </QueryClientProvider>
      </ApiClientProvider>
    </AppDataContext>
  );
}

function Heart({ listingId }: { listingId: string }) {
  const toggle = useFavoriteToggle(listingId);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        toggle(true);
      }}
    >
      <Text>Favorite</Text>
    </Pressable>
  );
}

function posts(id: string): number {
  return app.fetch.calls.filter((call) => call === `POST /favorites/${id}`)
    .length;
}

async function tapHeartAsGuest(rerender: (ui: ReactElement) => unknown) {
  await fireEvent.press(screen.getByRole("button", { name: "Favorite" }));
  await waitFor(() => expect(mockRequireAuth).toHaveBeenCalled());
  mockPathname = "/login";
  await rerender(<Heart listingId={lampId} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  clearPendingFavorite();
  mockStatus = "signedOut";
  mockPathname = "/listings";
  favoriteIds = [];
  app = createTestAppData({
    routes: {
      "GET /favorites": () => ({
        status: 200,
        body: { listingIds: favoriteIds },
      }),
      [`POST /favorites/${lampId}`]: () => {
        favoriteIds = [...favoriteIds, lampId];
        return { status: 201 };
      },
    },
  });
});

afterEach(() => app.data.queryClient.clear());

describe("pending favorite intent", () => {
  it("is taken once and expires after its time to live", () => {
    setPendingFavorite(lampId, 1_000);
    expect(takePendingFavorite(2_000)).toBe(lampId);
    expect(takePendingFavorite(2_000)).toBeNull();
    setPendingFavorite(lampId, 1_000);
    expect(takePendingFavorite(1_000 + FAVORITE_INTENT_TTL_MS + 1)).toBeNull();
    expect(hasPendingFavorite()).toBe(false);
  });
});

describe("FavoritesRuntime", () => {
  it("applies a guest's favorite once after they sign in from that flow", async () => {
    const view = await render(<Heart listingId={lampId} />, {
      wrapper: Providers,
    });
    await tapHeartAsGuest(view.rerender);
    expect(hasPendingFavorite()).toBe(true);
    mockStatus = "signedIn";
    await view.rerender(<Heart listingId={lampId} />);
    mockPathname = `/listings/${lampId}`;
    await view.rerender(<Heart listingId={lampId} />);
    await waitFor(() => expect(posts(lampId)).toBe(1));
    expect(mockShowToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Added to favorites." }),
    );
    await view.rerender(<Heart listingId={lampId} />);
    expect(posts(lampId)).toBe(1);
    expect(hasPendingFavorite()).toBe(false);
  });

  it("drops the intent when the sign-in sheet closes without signing in", async () => {
    const view = await render(<Heart listingId={lampId} />, {
      wrapper: Providers,
    });
    await tapHeartAsGuest(view.rerender);
    mockPathname = "/listings";
    await view.rerender(<Heart listingId={lampId} />);
    expect(hasPendingFavorite()).toBe(false);
    mockStatus = "signedIn";
    await view.rerender(<Heart listingId={lampId} />);
    await act(async () => undefined);
    expect(posts(lampId)).toBe(0);
  });

  it("never applies an intent to a session restored at launch", async () => {
    mockStatus = "restoring";
    const view = await render(<Heart listingId={lampId} />, {
      wrapper: Providers,
    });
    setPendingFavorite(lampId);
    mockStatus = "signedIn";
    await view.rerender(<Heart listingId={lampId} />);
    await act(async () => undefined);
    expect(posts(lampId)).toBe(0);
    expect(hasPendingFavorite()).toBe(false);
  });

  it("clears the intent on sign-out", async () => {
    mockStatus = "signedIn";
    const view = await render(<Heart listingId={lampId} />, {
      wrapper: Providers,
    });
    setPendingFavorite(lampId);
    mockStatus = "signedOut";
    await view.rerender(<Heart listingId={lampId} />);
    expect(hasPendingFavorite()).toBe(false);
  });

  it("ignores an expired intent", async () => {
    const view = await render(<Heart listingId={lampId} />, {
      wrapper: Providers,
    });
    setPendingFavorite(lampId, Date.now() - FAVORITE_INTENT_TTL_MS - 1);
    mockStatus = "signedIn";
    await view.rerender(<Heart listingId={lampId} />);
    await act(async () => undefined);
    expect(posts(lampId)).toBe(0);
  });

  it("says the listing is no longer available when it was deleted", async () => {
    mockStatus = "signedIn";
    app = createTestAppData({
      routes: {
        "GET /favorites": { status: 200, body: { listingIds: [] } },
        [`POST /favorites/${otherId}`]: {
          status: 500,
          body: { error: "Internal server error" },
        },
        [`GET /listings/${otherId}`]: {
          status: 404,
          body: { error: "Not found" },
        },
      },
    });
    await render(<Heart listingId={otherId} />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole("button", { name: "Favorite" }));
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            "This listing is no longer available. It may have been sold or removed.",
        }),
      ),
    );
  });
});

describe("useFavoriteListings", () => {
  it("loads one more chunk at a time while a chunk is in flight", async () => {
    mockStatus = "signedIn";
    const ids = Array.from(
      { length: 45 },
      (_, index) =>
        `00000000-0000-4000-8002-${String(index + 100).padStart(12, "0")}`,
    );
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let chunkCalls = 0;
    app = createTestAppData({
      routes: {
        "GET /favorites": { status: 200, body: { listingIds: ids } },
        "GET /listings": async (): Promise<FakeRoute> => {
          chunkCalls += 1;
          if (chunkCalls > 1) await held;
          return { status: 200, body: { listings: [], total: 0 } };
        },
      },
    });
    const { result } = await renderHook(() => useFavoriteListings(), {
      wrapper: Providers,
    });
    await waitFor(() => expect(result.current.query.status).toBe("success"));
    await act(async () => {
      result.current.loadMore();
      result.current.loadMore();
    });
    await waitFor(() => expect(chunkCalls).toBe(2));
    await act(async () => {
      result.current.loadMore();
    });
    expect(chunkCalls).toBe(2);
    await act(async () => release());
  });
});
