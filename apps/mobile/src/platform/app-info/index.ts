import Constants from "expo-constants";
import { resolveRuntimeVersion } from "./resolveRuntimeVersion";
import { updatesRuntimeVersion } from "./updatesRuntimeVersion";

export { resolveRuntimeVersion } from "./resolveRuntimeVersion";

export const appVersion: string = Constants.expoConfig?.version ?? "0.0.0";

export const runtimeVersion: string = resolveRuntimeVersion(
  updatesRuntimeVersion(),
  Constants.expoConfig?.runtimeVersion,
);
