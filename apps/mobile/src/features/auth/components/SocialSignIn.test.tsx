import { act, renderHook } from "@testing-library/react-native";
import { resolveSocialButtons } from "../model/social";
import { useSocialButtons } from "./SocialSignIn";

let mockResolveApple: (value: boolean) => void = () => undefined;

jest.mock("@/config/env", () => ({
  env: {
    appEnv: "local",
    appleSignIn: true,
    googleIosClientId: "ios-client",
    googleWebClientId: "web-client",
  },
}));

jest.mock("@/data", () => ({
  ...jest.requireActual("@/data"),
  useFeatureFlags: () => ({ appleSignIn: true, googleSignIn: true }),
}));

jest.mock("@/platform/apple-auth", () => ({
  appleAuth: {
    isAvailable: () =>
      new Promise<boolean>((resolve) => {
        mockResolveApple = resolve;
      }),
    signIn: async () => ({ type: "cancel" }),
    Button: () => null,
  },
}));

jest.mock("@/platform/google-auth", () => ({
  googleClientIdFor: (ids: { iosClientId?: string }) => ids.iosClientId,
  useGoogleIdToken: () => ({
    ready: true,
    signIn: async () => ({ type: "cancel" }),
  }),
}));

describe("resolveSocialButtons", () => {
  const pending = { resolved: false, available: false };
  const noApple = { resolved: true, available: false };
  const apple = { resolved: true, available: true };

  it("shows nothing until Apple availability is known", () => {
    expect(resolveSocialButtons("ios", pending, true)).toEqual({
      ready: false,
      apple: false,
      google: false,
    });
  });

  it("hides Google on iOS when Apple is not shown (guideline 4.8)", () => {
    expect(resolveSocialButtons("ios", noApple, true).google).toBe(false);
    expect(resolveSocialButtons("ios", apple, true)).toEqual({
      ready: true,
      apple: true,
      google: true,
    });
  });

  it("shows Google on web and Android without Apple", () => {
    expect(resolveSocialButtons("web", noApple, true).google).toBe(true);
    expect(resolveSocialButtons("android", noApple, true).google).toBe(true);
    expect(resolveSocialButtons("web", noApple, false).google).toBe(false);
  });
});

describe("Apple build flag", () => {
  const mockedEnv = (
    jest.requireMock("@/config/env") as { env: { appleSignIn: boolean } }
  ).env;

  afterEach(() => {
    mockedEnv.appleSignIn = true;
  });

  it("hides Apple and, on iOS, Google when the build flag is off", async () => {
    mockedEnv.appleSignIn = false;
    const { result } = await renderHook(() => useSocialButtons());
    expect(result.current).toEqual({
      ready: true,
      apple: false,
      google: false,
    });
  });
});

describe("useSocialButtons on iOS", () => {
  it("stays hidden until isAvailable resolves, then shows both", async () => {
    const { result } = await renderHook(() => useSocialButtons());
    expect(result.current).toEqual({
      ready: false,
      apple: false,
      google: false,
    });
    await act(async () => mockResolveApple(true));
    expect(result.current).toEqual({ ready: true, apple: true, google: true });
  });

  it("hides Google when Apple is unavailable on the device", async () => {
    const { result } = await renderHook(() => useSocialButtons());
    await act(async () => mockResolveApple(false));
    expect(result.current).toEqual({
      ready: true,
      apple: false,
      google: false,
    });
  });
});
