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
import type { ReactElement } from "react";
import { createTestAppData, type TestAppData, testUser } from "@/data/testing";
import { haptics } from "@/platform/haptics";
import { confirm, showActionMenu, showToast } from "@/ui";
import { TestProviders } from "../testing/TestProviders";
import { DeleteAccountScreen } from "./DeleteAccountScreen";
import { EditProfileScreen } from "./EditProfileScreen";
import { ProfileScreen } from "./ProfileScreen";
import { SettingsScreen } from "./SettingsScreen";

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};
const mockActions = {
  signIn: jest.fn(async () => undefined),
  signOut: jest.fn(async () => undefined),
  markBanned: jest.fn(),
  updateUser: jest.fn(async () => undefined),
};
const mockSession: {
  status: string;
  user: unknown;
  isAdmin: boolean;
} = { status: "signedOut", user: null, isAdmin: false };

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  Stack: { Screen: () => null },
}));

jest.mock("@/features/session", () => ({
  ...jest.requireActual("@/features/session"),
  useSession: () => mockSession,
  useAuthActions: () => mockActions,
}));

jest.mock("@/platform/network", () => ({
  useIsOnline: jest.fn(() => true),
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

const mockPreparedSize = { value: 1000 };

jest.mock("@/platform/images", () => ({
  CameraUnavailableError: class extends Error {},
  IMAGE_PROFILES: {
    avatar: { maxDimension: 1024, quality: 0.8, maxBytes: 5242880 },
  },
  isCameraAvailable: () => false,
  pickFromLibrary: async () => [
    {
      uri: "file:///original.heic",
      width: 4000,
      height: 3000,
      mimeType: "image/heic",
      fileSize: 9000000,
      fileName: "IMG_1.heic",
    },
  ],
  takePhoto: async () => null,
  preparePhoto: jest.fn(async () => ({
    uri: "file:///avatar.jpg",
    width: 1024,
    height: 768,
    size: mockPreparedSize.value,
  })),
}));

jest.mock("@/platform/permissions", () => ({
  cameraAccess: async () => "granted",
  requestCameraAccess: async () => "granted",
  openAppSettings: async () => undefined,
}));

jest.mock("@/ui", () => ({
  ...jest.requireActual("@/ui"),
  confirm: jest.fn(async () => true),
  showActionMenu: jest.fn(),
  showToast: jest.fn(),
}));

let app: TestAppData;

async function show(
  ui: ReactElement,
  routes: Parameters<typeof createTestAppData>[0] = {},
  features: Partial<ConfigFeatures> = {},
) {
  app = createTestAppData(routes);
  app.data.queryClient.setQueryData(
    queryKeys.config(),
    createDefaultConfig({ features }),
  );
  const defaults = app.data.queryClient.getDefaultOptions();
  app.data.queryClient.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retry: false },
  });
  return await render(<TestProviders data={app.data}>{ui}</TestProviders>);
}

function signIn(role: "user" | "admin" = "user") {
  mockSession.status = "signedIn";
  mockSession.user = { ...testUser, role };
  mockSession.isAdmin = role === "admin";
}

async function press(testID: string) {
  await act(async () => {
    await fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.status = "signedOut";
  mockSession.user = null;
  mockSession.isAdmin = false;
});

afterEach(() => app?.data.queryClient.clear());

describe("ProfileScreen", () => {
  it("shows the guest card with log in and create account", async () => {
    await show(<ProfileScreen />);
    expect(screen.getByTestId("guest-card")).toBeTruthy();
    await fireEvent.press(screen.getByText("Create account"));
    expect(mockRouter.push).toHaveBeenCalledWith("/register");
  });

  it("shows the cached user and hides moderation for non-admins", async () => {
    signIn();
    await show(<ProfileScreen />, {
      routes: { "GET /auth/me": { status: 200, body: { user: testUser } } },
    });
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("ana@example.com")).toBeTruthy();
    expect(screen.queryByTestId("moderation-row")).toBeNull();
  });

  it("shows a retry banner when the profile can't refresh", async () => {
    signIn();
    await show(<ProfileScreen />, {
      routes: { "GET /auth/me": { status: 500, body: { error: "boom" } } },
    });
    expect(await screen.findByTestId("me-error")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
  });

  it("shows the moderation entry with open counts for admins", async () => {
    signIn("admin");
    await show(<ProfileScreen />, {
      routes: {
        "GET /auth/me": {
          status: 200,
          body: { user: { ...testUser, role: "admin" } },
        },
        "GET /admin/reports": {
          status: 200,
          body: {
            reports: [
              {
                listingId: "22222222-2222-4222-8222-222222222222",
                listingTitle: "Bike",
                count: 3,
                unseenCount: 2,
                reasons: ["spam"],
                lastReportedAt: "2026-12-01T10:00:00.000Z",
              },
            ],
          },
        },
        "GET /admin/user-reports": { status: 200, body: { reports: [] } },
      },
    });
    const row = await screen.findByTestId("moderation-row");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Moderation, 2 open" }),
      ).toBeTruthy(),
    );
    await fireEvent.press(row);
    expect(mockRouter.push).toHaveBeenCalledWith("/admin");
  });

  it("asks before logging out", async () => {
    signIn();
    await show(<ProfileScreen />);
    await fireEvent.press(screen.getByText("Log out"));
    expect(showActionMenu).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Log out?" }),
    );
    const [options] = jest.mocked(showActionMenu).mock.calls[0] ?? [];
    await act(async () => {
      options?.actions[0]?.onPress();
    });
    await waitFor(() => expect(mockActions.signOut).toHaveBeenCalled());
    expect(mockRouter.replace).toHaveBeenCalledWith("/listings");
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "You're logged out." }),
    );
  });
});

describe("sign out failure", () => {
  it("still leaves, tells the user and doesn't reject", async () => {
    signIn();
    mockActions.signOut.mockRejectedValueOnce(new Error("offline"));
    await show(<ProfileScreen />);
    await fireEvent.press(screen.getByText("Log out"));
    const [options] = jest.mocked(showActionMenu).mock.calls[0] ?? [];
    await act(async () => {
      options?.actions[0]?.onPress();
    });

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/listings"),
    );
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringMatching(/logged out on this device/),
      }),
    );
  });
});

describe("EditProfileScreen", () => {
  const saved = {
    id: testUser.id,
    name: "Ana Petrova",
    city: "Plovdiv",
    avatarUrl: null,
    role: "user",
  };

  it("asks a guest to log in", async () => {
    await show(<EditProfileScreen />);
    expect(screen.getByTestId("signed-out")).toBeTruthy();
  });

  it("saves the name and city", async () => {
    signIn();
    await show(<EditProfileScreen />, {
      routes: { "PATCH /users/me": { status: 200, body: { user: saved } } },
    });
    await act(async () => {
      fireEvent.changeText(screen.getByLabelText("Name"), "Ana Petrova");
      fireEvent.changeText(screen.getByLabelText("City"), "Plovdiv");
    });
    await press("edit-save");

    await waitFor(() =>
      expect(mockActions.updateUser).toHaveBeenCalledWith({
        name: "Ana Petrova",
        city: "Plovdiv",
        avatarUrl: null,
      }),
    );
    expect(haptics.notify).toHaveBeenCalledWith("success");
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("uploads a new photo before saving", async () => {
    signIn();
    const url = "https://cdn.test/avatar.jpg";
    await show(<EditProfileScreen />, {
      routes: {
        "POST /uploads": { status: 201, body: { url } },
        "PATCH /users/me": {
          status: 200,
          body: { user: { ...saved, avatarUrl: url } },
        },
      },
    });
    await press("avatar-button");
    await press("edit-save");

    await waitFor(() =>
      expect(mockActions.updateUser).toHaveBeenCalledWith(
        expect.objectContaining({ avatarUrl: url }),
      ),
    );
    expect(app.fetch.calls).toEqual(
      expect.arrayContaining(["POST /uploads", "PATCH /users/me"]),
    );
  });

  it("resizes the photo with the avatar profile and rejects one still too large", async () => {
    signIn();
    const images = jest.requireMock("@/platform/images") as {
      preparePhoto: jest.Mock;
    };
    mockPreparedSize.value = 6 * 1024 * 1024;
    await show(<EditProfileScreen />);
    await press("avatar-button");

    expect(images.preparePhoto).toHaveBeenCalledWith(
      expect.objectContaining({ width: 4000, height: 3000 }),
      expect.objectContaining({ maxDimension: 1024 }),
    );
    expect(await screen.findByTestId("form-banner")).toHaveTextContent(
      /too large/,
    );
    await press("edit-save");
    expect(app.fetch.calls).not.toContain("POST /uploads");
    mockPreparedSize.value = 1000;
  });

  it("keeps the form and shows an error when saving fails", async () => {
    signIn();
    await show(<EditProfileScreen />, {
      routes: { "PATCH /users/me": { status: 500, body: { error: "boom" } } },
    });
    await press("edit-save");

    expect(await screen.findByTestId("form-banner")).toBeTruthy();
    expect(haptics.notify).toHaveBeenCalledWith("error");
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("disables saving while offline", async () => {
    signIn();
    const online = jest.requireMock("@/platform/network") as {
      useIsOnline: jest.Mock;
    };
    online.useIsOnline.mockReturnValue(false);
    await show(<EditProfileScreen />);
    expect(screen.getByTestId("edit-save")).toBeDisabled();
    online.useIsOnline.mockReturnValue(true);
  });
});

describe("SettingsScreen", () => {
  it("emails a reset link after confirming", async () => {
    signIn();
    await show(<SettingsScreen />, {
      routes: {
        "GET /auth/me": { status: 200, body: { user: testUser } },
        "POST /auth/password-reset/request": { status: 204 },
      },
    });
    await press("change-password");

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("ana@example.com"),
      }),
    );
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Check your email for a reset link.",
        }),
      ),
    );
  });

  it("hides Blocked users while blocking is off", async () => {
    signIn();
    await show(<SettingsScreen />, {}, { userBlocking: false });
    expect(screen.getByTestId("delete-account-row")).toBeTruthy();
    expect(screen.queryByTestId("blocked-users-row")).toBeNull();
  });

  it("opens Blocked users when blocking is on", async () => {
    signIn();
    await show(<SettingsScreen />, {}, { userBlocking: true });
    const row = await screen.findByRole("button", { name: "Blocked users" });
    await fireEvent.press(row);
    expect(mockRouter.push).toHaveBeenCalledWith("/settings/blocked");
  });

  it("opens delete account", async () => {
    signIn();
    await show(<SettingsScreen />);
    await press("delete-account-row");
    expect(mockRouter.push).toHaveBeenCalledWith("/settings/delete-account");
  });
});

describe("DeleteAccountScreen", () => {
  it("deletes only after typing DELETE", async () => {
    signIn();
    await show(<DeleteAccountScreen />, {
      routes: { "DELETE /users/me": { status: 204 } },
    });
    expect(screen.getByTestId("delete-submit")).toBeDisabled();

    await act(async () => {
      fireEvent.changeText(screen.getByTestId("delete-confirm"), "DELETE");
    });
    await press("delete-submit");

    await waitFor(() => expect(mockActions.signOut).toHaveBeenCalled());
    expect(app.fetch.calls).toContain("DELETE /users/me");
    expect(mockRouter.replace).toHaveBeenCalledWith("/listings");
  });

  it("explains when deletion fails", async () => {
    signIn();
    await show(<DeleteAccountScreen />, {
      routes: { "DELETE /users/me": { status: 500, body: { error: "boom" } } },
    });
    await act(async () => {
      fireEvent.changeText(screen.getByTestId("delete-confirm"), "DELETE");
    });
    await press("delete-submit");

    expect(await screen.findByTestId("form-banner")).toHaveTextContent(
      /couldn't delete your account/,
    );
    expect(mockActions.signOut).not.toHaveBeenCalled();
  });
});
