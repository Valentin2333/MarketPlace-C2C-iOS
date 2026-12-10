import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("falls back to localhost defaults for local development", () => {
    expect(parseEnv({})).toEqual({
      appEnv: "local",
      apiUrl: "http://localhost:4000",
      wsUrl: "ws://localhost:4000/ws",
      webUrl: "http://localhost:8081",
      sentryDsn: undefined,
      googleWebClientId: undefined,
      googleIosClientId: undefined,
      turnstileSiteKey: undefined,
      turnstilePageUrl: undefined,
      appleSignIn: false,
      analytics: "none",
    });
  });

  it("treats empty values as unset", () => {
    const env = parseEnv({
      EXPO_PUBLIC_API_URL: "",
      EXPO_PUBLIC_SENTRY_DSN: "  ",
    });

    expect(env.apiUrl).toBe("http://localhost:4000");
    expect(env.sentryDsn).toBeUndefined();
  });

  it("parses flags and adapters", () => {
    const env = parseEnv({
      EXPO_PUBLIC_APPLE_SIGN_IN: "true",
      EXPO_PUBLIC_ANALYTICS: "console",
    });

    expect(env.appleSignIn).toBe(true);
    expect(env.analytics).toBe("console");
  });

  it("accepts secure URLs outside the local environment", () => {
    const env = parseEnv({
      EXPO_PUBLIC_APP_ENV: "staging",
      EXPO_PUBLIC_API_URL: "https://api.example.test",
      EXPO_PUBLIC_WS_URL: "wss://api.example.test/ws",
      EXPO_PUBLIC_WEB_URL: "https://app.example.test",
    });

    expect(env.appEnv).toBe("staging");
    expect(env.wsUrl).toBe("wss://api.example.test/ws");
  });

  it("rejects plain http outside the local environment", () => {
    expect(() =>
      parseEnv({
        EXPO_PUBLIC_APP_ENV: "production",
        EXPO_PUBLIC_API_URL: "http://api.example.test",
        EXPO_PUBLIC_WS_URL: "wss://api.example.test/ws",
        EXPO_PUBLIC_WEB_URL: "https://app.example.test",
      }),
    ).toThrow(/EXPO_PUBLIC_API_URL must use https:/);
  });

  it("rejects values that are not URLs or known options", () => {
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: "not a url" })).toThrow();
    expect(() => parseEnv({ EXPO_PUBLIC_WS_URL: "http://x.test" })).toThrow();
    expect(() => parseEnv({ EXPO_PUBLIC_ANALYTICS: "segment" })).toThrow();
  });
});
