import { queryKeys } from "@marketplace/api-client/query";
import { createDefaultConfig } from "@marketplace/shared/planned";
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
import { createTestAppData, type TestAppData } from "@/data/testing";
import { Text } from "@/ui";
import { AdminOnly } from "./components/AdminOnly";
import { RootErrorBoundary } from "./components/RootErrorBoundary";
import { SessionGate } from "./components/SessionGate";
import { SessionProvider } from "./components/SessionProvider";
import { SignedInOnly } from "./components/SignedInOnly";
import { useRequireAuth } from "./hooks/useRequireAuth";
import { useSession, useSessionReady } from "./hooks/useSession";
import { setCurrentPath } from "./model/currentPath";
import { resetSessionStore, sessionStore } from "./model/sessionStore";

const mockPush = jest.fn();
let mockPathname = "/listings/abc";

const mockHideSplash = jest.fn(() => Promise.resolve());

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname,
  SplashScreen: { hideAsync: () => mockHideSplash() },
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let app: TestAppData;

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <AppDataContext value={app.data}>
        <QueryClientProvider client={app.data.queryClient}>
          {children}
        </QueryClientProvider>
      </AppDataContext>
    </SafeAreaProvider>
  );
}

const user = {
  id: "11111111-1111-4111-8111-111111111111",
  role: "user" as const,
  name: "Ana",
  avatarUrl: null,
};

beforeEach(() => {
  resetSessionStore();
  mockPush.mockClear();
  mockPathname = "/listings/abc";
  app = createTestAppData();
});

afterEach(() => app.data.queryClient.clear());

describe("useRequireAuth", () => {
  it("routes a guest to login with the current path as returnTo", async () => {
    setCurrentPath(mockPathname);
    sessionStore.setState({ status: "signedOut" });
    const { result } = await renderHook(() => useRequireAuth());

    await expect(result.current()).resolves.toBe(false);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/login",
      params: { returnTo: "/listings/abc" },
    });
  });

  it("prefers an explicit returnTo and rejects unsafe ones", async () => {
    sessionStore.setState({ status: "signedOut" });
    const { result } = await renderHook(() => useRequireAuth());

    await result.current({ returnTo: "/messages/l1/u2" });
    await result.current({ returnTo: "https://evil.test" });

    expect(mockPush).toHaveBeenNthCalledWith(1, {
      pathname: "/login",
      params: { returnTo: "/messages/l1/u2" },
    });
    expect(mockPush).toHaveBeenNthCalledWith(2, {
      pathname: "/login",
      params: { returnTo: "/listings/abc" },
    });
  });

  it("resolves true for a signed-in user", async () => {
    sessionStore.setState({ status: "signedIn", user });
    const { result } = await renderHook(() => useRequireAuth());

    await expect(result.current()).resolves.toBe(true);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("waits for the restore to finish", async () => {
    const { result } = await renderHook(() => useRequireAuth());
    const pending = result.current();
    sessionStore.setState({ status: "signedIn", user });

    await expect(pending).resolves.toBe(true);
  });
});

describe("useSession and SignedInOnly", () => {
  it("exposes the admin flag only for signed-in admins", async () => {
    sessionStore.setState({
      status: "signedIn",
      user: { ...user, role: "admin" },
    });
    const { result } = await renderHook(() => useSession());

    expect(result.current.isAdmin).toBe(true);
  });

  it("renders the fallback for guests", async () => {
    sessionStore.setState({ status: "signedOut" });
    await render(
      <SignedInOnly fallback={<Text>guest</Text>}>
        <Text>member</Text>
      </SignedInOnly>,
    );

    expect(screen.getByText("guest")).toBeOnTheScreen();
    expect(screen.queryByText("member")).toBeNull();
  });
});

describe("SessionGate", () => {
  function setConfig(minSupportedAppVersion: string) {
    app.data.queryClient.setQueryData(queryKeys.config(), {
      ...createDefaultConfig(),
      minSupportedAppVersion,
    });
  }

  it("shows the update-required screen below the minimum version", async () => {
    setConfig("2.0.0");
    sessionStore.setState({ status: "banned", user });
    await render(
      <SessionGate>
        <Text>tabs</Text>
      </SessionGate>,
      { wrapper: Providers },
    );

    expect(screen.getByText("Update required")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Update" })).toBeOnTheScreen();
    expect(screen.queryByText("tabs")).toBeNull();
  });

  it("shows the suspended screen for a banned user", async () => {
    setConfig("1.0.0");
    sessionStore.setState({ status: "banned", user });
    await render(
      <SessionGate>
        <Text>tabs</Text>
      </SessionGate>,
      { wrapper: Providers },
    );

    expect(screen.getByText("Your account is suspended.")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Contact support" }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Log out" })).toBeOnTheScreen();
  });

  it("renders the app for a supported version", async () => {
    setConfig("0.9.0");
    sessionStore.setState({ status: "signedIn", user });
    await render(
      <SessionGate>
        <Text>tabs</Text>
      </SessionGate>,
      { wrapper: Providers },
    );

    expect(screen.getByText("tabs")).toBeOnTheScreen();
  });
});

describe("SessionProvider", () => {
  it("reports ready after restoring a guest and redirects on session expiry", async () => {
    const onReady = jest.fn();
    await render(
      <SessionProvider onReady={onReady}>
        <Text>app</Text>
      </SessionProvider>,
      { wrapper: Providers },
    );

    await waitFor(() => expect(onReady).toHaveBeenCalled());
    expect(sessionStore.getState().status).toBe("signedOut");

    mockPathname = "/favorites";
    await act(async () => {
      sessionStore.setState({ status: "signedIn", user });
      app.data.authEvents.emit("sessionExpired");
    });

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/login",
        params: { returnTo: "/favorites" },
      }),
    );
    expect(sessionStore.getState()).toMatchObject({
      status: "signedOut",
      notice: null,
    });
  });
});

describe("AdminOnly and useSessionReady", () => {
  it("shows admin content only to signed-in admins", async () => {
    sessionStore.setState({ status: "signedIn", user });
    await render(
      <AdminOnly fallback={<Text>member</Text>}>
        <Text>moderation</Text>
      </AdminOnly>,
    );
    expect(screen.getByText("member")).toBeOnTheScreen();

    await act(async () => {
      sessionStore.setState({ user: { ...user, role: "admin" } });
    });
    expect(screen.getByText("moderation")).toBeOnTheScreen();
  });

  it("follows the ready flag", async () => {
    const { result } = await renderHook(() => useSessionReady());
    expect(result.current).toBe(false);

    await act(async () => {
      sessionStore.setState({ ready: true });
    });
    expect(result.current).toBe(true);
  });
});

describe("RootErrorBoundary", () => {
  it("hides the splash and offers a retry", async () => {
    const retry = jest.fn(() => Promise.resolve());
    await render(<RootErrorBoundary error={new Error("boom")} retry={retry} />);

    expect(mockHideSplash).toHaveBeenCalled();
    expect(screen.getByText("Something went wrong")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });
});
