import path from "node:path";
import { getSentryExpoConfig } from "@sentry/react-native/metro.js";
import { withUniwindConfig } from "uniwind/metro";

type ResolveRequest = NonNullable<
  NonNullable<
    ReturnType<typeof getSentryExpoConfig>["resolver"]
  >["resolveRequest"]
>;

const sentryConfig = getSentryExpoConfig(import.meta.dirname);

const zodLocales = path.join(import.meta.dirname, "metro", "zod-locales.ts");
const zodLocaleImporters =
  /[\\/]zod[\\/]v4[\\/](?:classic[\\/]external|core[\\/]index)\.js$/;

const resolveRequest: ResolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === "../locales/index.js" &&
    zodLocaleImporters.test(context.originModulePath)
  ) {
    return { type: "sourceFile", filePath: zodLocales };
  }
  const upstream = sentryConfig.resolver?.resolveRequest;
  return upstream
    ? upstream(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

const config = {
  ...sentryConfig,
  resolver: {
    ...sentryConfig.resolver,
    resolveRequest,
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
