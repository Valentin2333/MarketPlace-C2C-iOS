import type { ConfigContext, ExpoConfig } from "expo/config";
import { z } from "zod";

const variant = z
  .enum(["development", "preview", "production"])
  .parse(process.env.APP_VARIANT ?? "development");

const EAS_PROJECT_ID = "00000000-0000-0000-0000-000000000000";

const appEnv = process.env.EXPO_PUBLIC_APP_ENV?.trim() ?? "";

const appleSignIn = process.env.EXPO_PUBLIC_APPLE_SIGN_IN === "true";

if (variant !== "development" && (appEnv === "" || appEnv === "local")) {
  throw new Error(
    `APP_VARIANT=${variant} needs EXPO_PUBLIC_APP_ENV set to demo, staging or production, not "${appEnv || "unset"}"`,
  );
}

if (variant !== "development" && /^0[0-]*$/.test(EAS_PROJECT_ID)) {
  throw new Error(
    `APP_VARIANT=${variant} needs EAS_PROJECT_ID in app.config.ts; run eas init and copy the project ID`,
  );
}

const identity = {
  development: {
    name: "MarketPlace (Dev)",
    bundleIdentifier: "com.marketplacec2c.app.dev",
    scheme: "marketplace-dev",
  },
  preview: {
    name: "MarketPlace (Preview)",
    bundleIdentifier: "com.marketplacec2c.app.preview",
    scheme: "marketplace-preview",
  },
  production: {
    name: "MarketPlace",
    bundleIdentifier: "com.marketplacec2c.app",
    scheme: "marketplace",
  },
} as const;

const cameraPermission =
  "MarketPlace uses the camera so you can take photos of items you're selling and of yourself for your profile picture.";
const photosPermission =
  "Choose photos for your listings and your profile picture. MarketPlace only receives the photos you select.";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: identity[variant].name,
  slug: "marketplace",
  version: "0.1.0",
  scheme: identity[variant].scheme,
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    bundleIdentifier: identity[variant].bundleIdentifier,
    supportsTablet: false,
    ...(appleSignIn ? { usesAppleSignIn: true } : {}),
    config: { usesNonExemptEncryption: false },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults",
          NSPrivacyAccessedAPITypeReasons: ["CA92.1"],
        },
      ],
    },
  },
  web: {
    name: "MarketPlace",
    shortName: "MarketPlace",
    output: "single",
    bundler: "metro",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    ["expo-secure-store", { faceIDPermission: false }],
    [
      "expo-image-picker",
      { photosPermission, cameraPermission, microphonePermission: false },
    ],
    "expo-font",
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        imageWidth: 76,
        backgroundColor: "#f6f3ee",
        dark: { backgroundColor: "#100e0c" },
      },
    ],
    ["@sentry/react-native/expo", { url: "https://sentry.io/" }],
    ...(appleSignIn ? ["expo-apple-authentication"] : []),
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  runtimeVersion: { policy: "fingerprint" },
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  extra: { eas: { projectId: EAS_PROJECT_ID } },
});
