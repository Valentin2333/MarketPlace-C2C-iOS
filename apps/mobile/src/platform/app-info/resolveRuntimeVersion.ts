export const DEV_RUNTIME_VERSION = "dev";

export function resolveRuntimeVersion(
  fromUpdates: string | null | undefined,
  fromConfig: unknown,
): string {
  if (typeof fromUpdates === "string" && fromUpdates.length > 0) {
    return fromUpdates;
  }
  if (typeof fromConfig === "string" && fromConfig.length > 0) {
    return fromConfig;
  }
  return DEV_RUNTIME_VERSION;
}
