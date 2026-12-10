import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createTestAppData, type TestAppData, testUser } from "@/data/testing";
import { TestProviders } from "../testing/TestProviders";
import { SocialSignIn } from "./SocialSignIn";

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

jest.mock("@/platform/apple-auth", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    appleAuth: {
      isAvailable: async () => true,
      signIn: async () => ({
        type: "success",
        identityToken: "id-token",
        authorizationCode: "code",
        nonce: "nonce",
        fullName: null,
      }),
      Button: ({
        onPress,
        accessibilityLabel,
      }: {
        onPress: () => void;
        accessibilityLabel: string;
      }) => (
        <Pressable onPress={onPress} accessibilityRole="button">
          <Text>{accessibilityLabel}</Text>
        </Pressable>
      ),
    },
  };
});

let app: TestAppData;
afterEach(() => app.data.queryClient.clear());

const buttons = { ready: true, apple: true, google: false };

async function pressApple(routes: Parameters<typeof createTestAppData>[0]) {
  app = createTestAppData(routes);
  const complete = jest.fn(async () => undefined);
  const onNotice = jest.fn();
  await render(
    <TestProviders data={app.data}>
      <SocialSignIn
        buttons={buttons}
        disabled={false}
        complete={complete}
        onNotice={onNotice}
      />
    </TestProviders>,
  );
  await act(async () => {
    fireEvent.press(screen.getByText("Continue with Apple"));
  });
  return { complete, onNotice };
}

describe("Sign in with Apple", () => {
  it("starts the session through the API client", async () => {
    const pair = { accessToken: "a.b.c", refreshToken: "refresh" };
    const { complete } = await pressApple({
      routes: {
        "POST /auth/apple": { status: 200, body: { user: testUser, ...pair } },
      },
    });

    expect(app.fetch.calls).toContain("POST /auth/apple");
    expect(complete).toHaveBeenCalledWith(null, testUser);
    expect(app.tokens.value).toBe("refresh");
  });

  it("explains an unverified Apple email", async () => {
    const { complete, onNotice } = await pressApple({
      routes: {
        "POST /auth/apple": {
          status: 403,
          body: { error: "Email not verified" },
        },
      },
    });

    expect(complete).not.toHaveBeenCalled();
    expect(onNotice).toHaveBeenLastCalledWith(
      expect.objectContaining({ message: expect.stringMatching(/Apple/) }),
    );
  });
});
