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
import { BrowseScreen } from "./BrowseScreen";
import { ListingDetailScreen } from "./ListingDetailScreen";

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  navigate: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  setParams: jest.fn(),
};
let mockParams: Record<string, string> = {};
const mockRequireAuth = jest.fn(async () => false);
let mockSession: {
  status: "signedOut" | "signedIn";
  user: { id: string } | null;
  isAdmin: boolean;
} = { status: "signedOut", user: null, isAdmin: false };

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  usePathname: () => "/listings",
  Stack: { Screen: () => null },
}));

jest.mock("@/features/session", () => ({
  useSession: () => mockSession,
  useRequireAuth: () => mockRequireAuth,
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

jest.mock("@/platform/share", () => ({
  shareLink: jest.fn(async () => "shared"),
}));

const sellerId = "00000000-0000-4000-8001-000000000002";
const bikeId = "00000000-0000-4000-8002-000000000001";
const tableId = "00000000-0000-4000-8002-000000000004";

const summaries = [
  {
    id: bikeId,
    title: "City bike",
    price: 180,
    city: "Plovdiv",
    created_at: "2026-01-02T10:00:00.000Z",
    images: [{ url: "https://img.test/bike.jpg", position: 0 }],
  },
  {
    id: tableId,
    title: "Oak dining table",
    price: null,
    city: null,
    created_at: "2026-01-01T10:00:00.000Z",
    images: [],
  },
];

const detail = {
  id: bikeId,
  title: "City bike",
  description: "A sturdy bike.",
  price: 180,
  city: "Plovdiv",
  created_at: "2026-01-02T10:00:00.000Z",
  categoryId: 3,
  category: { name: "Bikes" },
  seller: { id: sellerId, name: "Maria Seller", avatarUrl: null },
  images: [
    { id: "00000000-0000-4000-8003-000000000001", url: "a", position: 0 },
    { id: "00000000-0000-4000-8003-000000000002", url: "b", position: 1 },
  ],
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let app: TestAppData;

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <AppDataContext value={app.data}>
        <ApiClientProvider client={app.data.api}>
          <QueryClientProvider client={app.data.queryClient}>
            {children}
          </QueryClientProvider>
        </ApiClientProvider>
      </AppDataContext>
    </SafeAreaProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockSession = { status: "signedOut", user: null, isAdmin: false };
  app = createTestAppData({
    routes: {
      "GET /listings": {
        status: 200,
        body: { listings: summaries, total: 2 },
      },
      "GET /categories": {
        status: 200,
        body: { categories: [{ id: 3, name: "Bikes", slug: "bikes" }] },
      },
      [`GET /listings/${bikeId}`]: { status: 200, body: { listing: detail } },
    },
  });
});

afterEach(() => app.data.queryClient.clear());

describe("BrowseScreen", () => {
  it("shows the feed with the total and labelled cards", async () => {
    await render(<BrowseScreen />, { wrapper: Providers });
    expect(await screen.findByText("2 listings")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "City bike, €180.00, Plovdiv" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", {
        name: "Oak dining table, Price on request",
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Add to favorites, City bike" }),
    ).toBeOnTheScreen();
  });

  it("debounces the search into the URL params", async () => {
    await render(<BrowseScreen />, { wrapper: Providers });
    await screen.findByText("2 listings");
    fireEvent.changeText(screen.getByRole("searchbox"), "bike");
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mockRouter.setParams).toHaveBeenCalledWith(
        expect.objectContaining({ q: "bike" }),
      ),
    );
  });

  it("shows active filter chips from the URL and clears them", async () => {
    mockParams = { category: "3", min: "50" };
    await render(<BrowseScreen />, { wrapper: Providers });
    expect(
      await screen.findByRole("button", { name: "Remove filter Bikes" }),
    ).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Clear all" }));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: undefined, min: undefined }),
    );
  });

  it("opens a listing from its card", async () => {
    await render(<BrowseScreen />, { wrapper: Providers });
    fireEvent.press(
      await screen.findByRole("button", {
        name: "City bike, €180.00, Plovdiv",
      }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(`/listings/${bikeId}`);
  });
});

describe("ListingDetailScreen", () => {
  it("renders the listing with photos, price and seller", async () => {
    await render(<ListingDetailScreen id={bikeId} />, { wrapper: Providers });
    expect(
      await screen.findByRole("header", { name: "City bike" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("€180.00")).toBeOnTheScreen();
    expect(screen.getByText("Bikes")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Photo 2 of 2, City bike" }),
    ).toBeOnTheScreen();
    fireEvent.press(
      screen.getByRole("button", { name: "Seller, Maria Seller" }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(`/profile/${sellerId}`);
  });

  it("sends a guest to log in with a favorite return path", async () => {
    await render(<ListingDetailScreen id={bikeId} />, { wrapper: Providers });
    fireEvent.press(
      await screen.findByRole("button", {
        name: "Add to favorites, City bike",
      }),
    );
    await waitFor(() =>
      expect(mockRequireAuth).toHaveBeenCalledWith({
        returnTo: `/listings/${bikeId}?favorite=1`,
      }),
    );
  });

  it("gates Message seller behind sign-in", async () => {
    await render(<ListingDetailScreen id={bikeId} />, { wrapper: Providers });
    fireEvent.press(
      await screen.findByRole("button", { name: "Message seller" }),
    );
    await waitFor(() => expect(mockRequireAuth).toHaveBeenCalled());
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("shows the owner Edit listing instead of Message seller", async () => {
    mockSession = {
      status: "signedIn",
      user: { id: sellerId },
      isAdmin: false,
    };
    await render(<ListingDetailScreen id={bikeId} />, { wrapper: Providers });
    expect(
      await screen.findByRole("button", { name: "Edit listing" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Message seller" })).toBeNull();
  });

  it("shows the gone state for a malformed id without calling the API", async () => {
    await render(<ListingDetailScreen id={null} />, { wrapper: Providers });
    expect(screen.getByText("Listing unavailable")).toBeOnTheScreen();
    expect(app.fetch.calls).not.toContain(
      expect.stringContaining("/listings/"),
    );
  });

  it("shows the gone state when the listing no longer exists", async () => {
    await render(
      <ListingDetailScreen id="00000000-0000-4000-8002-0000000000ff" />,
      { wrapper: Providers },
    );
    expect(await screen.findByText("Listing unavailable")).toBeOnTheScreen();
  });
});
