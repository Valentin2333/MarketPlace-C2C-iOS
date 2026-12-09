import { getSentryExpoConfig } from "@sentry/react-native/metro.js";
import { withUniwindConfig } from "uniwind/metro";

const sentryConfig = getSentryExpoConfig(import.meta.dirname);

const config = {
  ...sentryConfig,
  resolver: {
    ...sentryConfig.resolver,
    unstable_conditionNames: [
      ...(sentryConfig.resolver?.unstable_conditionNames ?? []),
      "@marketplace/source",
    ],
  },
};

export default withUniwindConfig(config, {
  cssEntryFile: "./src/global.css",
  dtsFile: "./src/uniwind-types.d.ts",
});
