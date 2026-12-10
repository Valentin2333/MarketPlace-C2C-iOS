import * as Updates from "expo-updates";

export function updatesRuntimeVersion(): string | null {
  try {
    return Updates.runtimeVersion;
  } catch {
    return null;
  }
}
