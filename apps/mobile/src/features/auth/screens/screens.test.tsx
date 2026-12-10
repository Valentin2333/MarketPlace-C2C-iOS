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
import { TestProviders } from "../testing/TestProviders";
import { CheckEmailScreen } from "./CheckEmailScreen";
import { ForgotPasswordScreen } from "./ForgotPasswordScreen";
import { LoginScreen } from "./LoginScreen";
import { RegisterScreen } from "./RegisterScreen";
import { ResetPasswordScreen } from "./ResetPasswordScreen";
import { VerifyEmailScreen } from "./VerifyEmailScreen";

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
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));

jest.mock("@/features/session", () => ({
  ...jest.requireActual("@/features/session"),
  useSession: () => mockSession,
  useAuthActions: () => mockActions,
}));

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

jest.mock("@/platform/google-auth", () => ({
  googleClientIdFor: () => undefined,
  useGoogleIdToken: () => ({
    ready: false,
    signIn: async () => ({ type: "cancel" }),
  }),
}));

jest.mock("@/platform/apple-auth", () => ({
  appleAuth: {
    isAvailable: async () => false,
    signIn: async () => ({ type: "cancel" }),
    Button: null,
  },
}));

jest.mock("react-native-webview", () => {
  const { View } = jest.requireActual("react-native");
  return { WebView: View };
});

const token = "b".repeat(64);
const session = {
  user: testUser,
  accessToken: "access",
  refreshToken: "refresh",
};

let app: TestAppData;

async function show(
  ui: ReactElement,
  routes: Parameters<typeof createTestAppData>[0] = {},
) {
  app = createTestAppData(routes);
  return await render(<TestProviders data={app.data}>{ui}</TestProviders>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.status = "signedOut";
  mockSession.user = null;
});

afterEach(() => app?.data.queryClient.clear());

async function fill(label: string, value: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(label), value);
  });
}

async function press(testID: string) {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

describe("LoginScreen", () => {
  it("signs in and returns to the requested screen", async () => {
    await show(<LoginScreen returnTo="/favorites" email={null} />, {
      routes: { "POST /auth/login": { status: 200, body: session } },
    });
    await fill("Email", "ana@example.com");
    await fill("Password", "Secret-pass-1");
    await press("login-submit");

    await waitFor(() =>
      expect(mockActions.signIn).toHaveBeenCalledWith(null, testUser),
    );
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/favorites");
    expect(haptics.notify).toHaveBeenCalledWith("success");
  });

  it("shows a friendly error for a wrong password", async () => {
    await show(<LoginScreen returnTo={null} email="ana@example.com" />, {
      routes: {
        "POST /auth/login": {
          status: 401,
          body: { error: "Invalid email or password" },
        },
      },
    });
    await fill("Password", "Wrong-pass-1");
    await press("login-submit");

    expect(await screen.findByTestId("form-banner")).toHaveTextContent(
      /Incorrect email or password/,
    );
    expect(haptics.notify).toHaveBeenCalledWith("error");
    expect(mockActions.signIn).not.toHaveBeenCalled();
  });

  it("offers to resend the link when the email isn't verified", async () => {
    await show(<LoginScreen returnTo={null} email="ana@example.com" />, {
      routes: {
        "POST /auth/login": {
          status: 403,
          body: {
            error: "Please verify your email",
            code: "EMAIL_NOT_VERIFIED",
          },
        },
      },
    });
    await fill("Password", "Secret-pass-1");
    await press("login-submit");

    expect(await screen.findByText("Resend verification email")).toBeTruthy();
  });

  it("validates before calling the API", async () => {
    await show(<LoginScreen returnTo={null} email={null} />);
    await press("login-submit");

    expect(app.fetch.calls).not.toContain("POST /auth/login");
    expect(haptics.notify).toHaveBeenCalledWith("error");
  });

  it("redirects a signed-in user to the profile", async () => {
    mockSession.status = "signedIn";
    await show(<LoginScreen returnTo={null} email={null} />);
    expect(screen.getByText("redirect:/profile")).toBeTruthy();
  });
});

describe("RegisterScreen", () => {
  async function fillForm() {
    await fill("Name", "Ana");
    await fill("Email", "new@example.com");
    await fill("Password", "Secret-pass-1");
    await fill("Confirm password", "Secret-pass-1");
  }

  it("creates the account and shows the check-email screen", async () => {
    await show(<RegisterScreen returnTo={null} />, {
      routes: {
        "POST /auth/register": {
          status: 201,
          body: { user: { ...testUser, emailVerified: false } },
        },
      },
    });
    await fillForm();
    await press("register-submit");

    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: "/check-email",
        params: { email: "new@example.com", reason: "registered" },
      }),
    );
  });

  it("explains when the email is already registered", async () => {
    await show(<RegisterScreen returnTo={null} />, {
      routes: {
        "POST /auth/register": {
          status: 409,
          body: { error: "Email is already registered" },
        },
      },
    });
    await fillForm();
    await press("register-submit");

    expect(await screen.findByTestId("form-banner")).toBeTruthy();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe("CheckEmailScreen", () => {
  it("resends the verification email", async () => {
    await show(
      <CheckEmailScreen email="ana@example.com" reason="registered" />,
      {
        routes: { "POST /auth/verify-email/resend": { status: 204 } },
      },
    );
    await press("resend-email");

    await waitFor(() =>
      expect(app.fetch.calls).toContain("POST /auth/verify-email/resend"),
    );
    expect(haptics.notify).toHaveBeenCalledWith("success");
  });
});

describe("ForgotPasswordScreen", () => {
  it("confirms that the reset link was sent", async () => {
    await show(<ForgotPasswordScreen email="ana@example.com" />, {
      routes: { "POST /auth/password-reset/request": { status: 204 } },
    });
    await press("forgot-submit");

    expect(await screen.findByText(/ana@example.com/)).toBeTruthy();
    expect(haptics.notify).toHaveBeenCalledWith("success");
  });
});

describe("ResetPasswordScreen", () => {
  it("shows the expired state without a valid token", async () => {
    await show(<ResetPasswordScreen token={null} />);
    expect(screen.getByTestId("reset-invalid")).toBeTruthy();
  });

  it("sets the new password and goes to login", async () => {
    await show(<ResetPasswordScreen token={token} />, {
      routes: { "POST /auth/password-reset/confirm": { status: 204 } },
    });
    await fill("New password", "Brand-new-pass-1");
    await fill("Confirm password", "Brand-new-pass-1");
    await press("reset-submit");

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/login"),
    );
  });

  it("switches to the expired state when the server rejects the token", async () => {
    await show(<ResetPasswordScreen token={token} />, {
      routes: {
        "POST /auth/password-reset/confirm": {
          status: 400,
          body: { error: "Invalid or expired reset token" },
        },
      },
    });
    await fill("New password", "Brand-new-pass-1");
    await fill("Confirm password", "Brand-new-pass-1");
    await press("reset-submit");

    expect(await screen.findByTestId("reset-invalid")).toBeTruthy();
  });
});

describe("VerifyEmailScreen while signed in", () => {
  const routes = {
    routes: {
      "POST /auth/verify-email/confirm": { status: 200, body: session },
    },
  };

  beforeEach(() => {
    mockSession.status = "signedIn";
    mockSession.user = { ...testUser, email: "other@example.com" };
  });

  it("asks before switching accounts and can stay logged in", async () => {
    await show(<VerifyEmailScreen token={token} />, routes);

    expect(screen.getByTestId("verify-switch")).toHaveTextContent(
      /other@example.com/,
    );
    expect(app.fetch.calls).not.toContain("POST /auth/verify-email/confirm");

    await act(async () => {
      fireEvent.press(screen.getByText("Stay logged in"));
    });
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/listings");
    expect(mockActions.signIn).not.toHaveBeenCalled();
  });

  it("verifies and switches after confirming", async () => {
    await show(<VerifyEmailScreen token={token} />, routes);
    await act(async () => {
      fireEvent.press(screen.getByText("Verify and switch"));
    });

    await waitFor(() =>
      expect(mockActions.signIn).toHaveBeenCalledWith(null, testUser),
    );
  });
});

describe("VerifyEmailScreen", () => {
  it("confirms the email and signs the user in", async () => {
    await show(<VerifyEmailScreen token={token} />, {
      routes: {
        "POST /auth/verify-email/confirm": { status: 200, body: session },
      },
    });

    await waitFor(() =>
      expect(mockActions.signIn).toHaveBeenCalledWith(null, testUser),
    );
    expect(await screen.findByText(/Your email is verified/)).toBeTruthy();
  });

  it("shows the invalid state for a rejected token", async () => {
    await show(<VerifyEmailScreen token={token} />, {
      routes: {
        "POST /auth/verify-email/confirm": {
          status: 400,
          body: { error: "Invalid or expired verification token" },
        },
      },
    });
    expect(await screen.findByTestId("verify-invalid")).toBeTruthy();
  });
});
