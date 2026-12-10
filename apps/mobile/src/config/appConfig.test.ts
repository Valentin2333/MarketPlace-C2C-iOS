import type { ConfigContext, ExpoConfig } from "expo/config";

type Factory = (context: ConfigContext) => ExpoConfig;

function loadConfig(appleSignIn: string | undefined): ExpoConfig {
  const previous = process.env.EXPO_PUBLIC_APPLE_SIGN_IN;
  if (appleSignIn === undefined) delete process.env.EXPO_PUBLIC_APPLE_SIGN_IN;
  else process.env.EXPO_PUBLIC_APPLE_SIGN_IN = appleSignIn;
  let factory: Factory | undefined;
  jest.isolateModules(() => {
    factory = (jest.requireActual("../../app.config") as { default: Factory })
      .default;
  });
  if (previous === undefined) delete process.env.EXPO_PUBLIC_APPLE_SIGN_IN;
  else process.env.EXPO_PUBLIC_APPLE_SIGN_IN = previous;
  if (!factory) throw new Error("app.config did not load");
  return factory({ config: {} } as ConfigContext);
}

function hasApplePlugin(config: ExpoConfig): boolean {
  return (config.plugins ?? []).some((plugin) =>
    Array.isArray(plugin)
      ? plugin[0] === "expo-apple-authentication"
      : plugin === "expo-apple-authentication",
  );
}

describe("app.config Sign in with Apple", () => {
  it("adds the entitlement and plugin when the build flag is on", () => {
    const config = loadConfig("true");
    expect(config.ios?.usesAppleSignIn).toBe(true);
    expect(hasApplePlugin(config)).toBe(true);
  });

  it("leaves both out by default", () => {
    for (const value of [undefined, "false", "1"]) {
      const config = loadConfig(value);
      expect(config.ios?.usesAppleSignIn).toBeUndefined();
      expect(hasApplePlugin(config)).toBe(false);
    }
  });
});
