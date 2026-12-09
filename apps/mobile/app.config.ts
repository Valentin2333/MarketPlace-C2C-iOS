import type { ConfigContext, ExpoConfig } from "expo/config";
import { z } from "zod";

const variant = z
  .enum(["development", "preview", "production"])
  .parse(process.env.APP_VARIANT ?? "development");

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

const sentryOrganization = process.env.SENTRY_ORG;
const sentryProject = process.env.SENTRY_PROJECT;
const sentryPlugin: NonNullable<ExpoConfig["plugins"]> =
  sentryOrganization && sentryProject
    ? [
        [
          "@sentry/react-native/expo",
          {
            url: "https://sentry.io/",
            organization: sentryOrganization,
            project: sentryProject,
          },
        ],
      ]
    : [];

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
        backgroundColor: "#f4f8fb",
        dark: { backgroundColor: "#080c12" },
      },
    ],
    ...sentryPlugin,
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  runtimeVersion: { policy: "fingerprint" },
});
