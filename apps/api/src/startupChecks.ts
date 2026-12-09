import { missingFeatureTableWarnings } from "./config/featureGates.js";

export async function startupWarnings(): Promise<string[]> {
  return [...(await missingFeatureTableWarnings())];
}

export async function logStartupWarnings(): Promise<void> {
  try {
    for (const warning of await startupWarnings()) {
      console.warn(`[startup] ${warning}`);
    }
  } catch (error) {
    console.warn(
      "[startup] could not run the startup checks:",
      error instanceof Error ? error.message : error,
    );
  }
}
