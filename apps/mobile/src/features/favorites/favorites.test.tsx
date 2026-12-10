import { ApiClientProvider } from "@marketplace/api-client/query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppDataContext } from "@/data/context";
import { createTestAppData, type TestAppData } from "@/data/testing";
import { FavoritesRuntime } from "./components/FavoritesRuntime";
import { FavoritesScreen } from "./screens/FavoritesScreen";

const mockRouter = { push: jest.fn(), navigate: jest.fn() };
const mockRequireAuth = jest.fn(async () => false);
let mockStatus: "restoring" | "signedOut" | "signedIn" = "signedOut";
const mockShowToast = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  usePathname: () => "/favorites",
  useFocusEffect: () => undefined,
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

jest.mock("@/platform/share", () => ({
  shareLink: jest.fn(async () => "shared"),
}));

jest.mock("@/ui/overlay/store", () => ({
  ...jest.requireActual("@/ui/overlay/store"),
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

const guitarId = "00000000-0000-4000-8002-000000000005";
const lampId = "00000000-0000-4000-8002-000000000011";

const listings = [
  {
    id: lampId,
    title: "Laptop stand",
    price: 20,
    city: "Plovdiv",
    created_at: "2026-01-01T10:00:00.000Z",
    images: [],
  },
  {
    id: guitarId,
    title: "Acoustic guitar",
    price: 150,
    city: "Sofia",
    created_at: "2026-01-02T10:00:00.000Z",
    images: [],
  },
];

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let app: TestAppData;
let favoriteIds: string[];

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

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus = "signedOut";
  favoriteIds = [guitarId, lampId];
  app = createTestAppData({
    routes: {
      "GET /favorites": () => ({
        status: 200,
        body: { listingIds: favoriteIds },
      }),
      "GET /listings": { status: 200, body: { listings, total: 2 } },
      [`DELETE /favorites/${guitarId}`]: () => {
        favoriteIds = favoriteIds.filter((id) => id !== guitarId);
        return { status: 204 };
      },
    },
  });
});

afterEach(() => app.data.queryClient.clear());

describe("FavoritesScreen", () => {
  it("asks a guest to log in and returns to Favorites", async () => {
    await render(<FavoritesScreen />, { wrapper: Providers });
    expect(screen.getByText("Save listings you like")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(mockRequireAuth).toHaveBeenCalledWith({ returnTo: "/favorites" });
    expect(app.fetch.calls).not.toContain("GET /favorites");
  });

  it("lists saved listings in favorites order", async () => {
    mockStatus = "signedIn";
    await render(<FavoritesScreen />, { wrapper: Providers });
    expect(await screen.findByText("2 saved listings")).toBeOnTheScreen();
    const cards = screen.getAllByRole("button", {
      name: /^(Acoustic guitar|Laptop stand), /,
    });
    expect(cards.map((card) => card.props.accessibilityLabel)).toEqual([
      "Acoustic guitar, €150.00, Sofia",
      "Laptop stand, €20.00, Plovdiv",
    ]);
  });

  it("removes an unfavorited listing and offers Undo", async () => {
    mockStatus = "signedIn";
    await render(<FavoritesScreen />, { wrapper: Providers });
    fireEvent.press(
      await screen.findByRole("button", {
        name: "Remove from favorites, Acoustic guitar",
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", {
          name: "Acoustic guitar, €150.00, Sofia",
        }),
      ).toBeNull(),
    );
    expect(mockShowToast).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Removed from favorites.",
        action: expect.objectContaining({ label: "Undo" }),
      }),
    );
    await waitFor(() =>
      expect(app.fetch.calls).toContain(`DELETE /favorites/${guitarId}`),
    );
  });

  it("lets the user remove saved listings that are no longer available", async () => {
    mockStatus = "signedIn";
    const goneId = "00000000-0000-4000-8002-0000000000aa";
    favoriteIds = [guitarId, goneId, lampId];
    app = createTestAppData({
      routes: {
        "GET /favorites": () => ({
          status: 200,
          body: { listingIds: favoriteIds },
        }),
        "GET /listings": { status: 200, body: { listings, total: 2 } },
        [`DELETE /favorites/${goneId}`]: () => {
          favoriteIds = favoriteIds.filter((id) => id !== goneId);
          return { status: 204 };
        },
      },
    });
    await render(<FavoritesScreen />, { wrapper: Providers });
    expect(
      await screen.findByText("1 saved listing is no longer available."),
    ).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole("button", { name: "Remove unavailable" }),
    );
    await waitFor(() =>
      expect(app.fetch.calls).toContain(`DELETE /favorites/${goneId}`),
    );
    await waitFor(() =>
      expect(screen.queryByTestId("favorites-unavailable")).toBeNull(),
    );
    expect(mockShowToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Removed unavailable listings." }),
    );
  });

  it("shows the empty state with a way back to Browse", async () => {
    mockStatus = "signedIn";
    favoriteIds = [];
    await render(<FavoritesScreen />, { wrapper: Providers });
    expect(await screen.findByText("No favorites yet")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Browse listings" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("/listings");
  });
});
