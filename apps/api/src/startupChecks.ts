import { envString } from "./config/env.js";
import { missingFeatureTableWarnings } from "./config/featureGates.js";
import { allowedOrigins } from "./http/cors.js";

export function corsWarnings(): string[] {
  if (allowedOrigins().length > 0 || envString("CORS_ORIGIN_REGEX")) return [];
  return [
    "No CORS origin is configured (FRONTEND_ORIGIN, CORS_ORIGINS and CORS_ORIGIN_REGEX are unset): browsers on every origin are denied and only native clients can call the API",
  ];
}

export async function startupWarnings(): Promise<string[]> {
  return [...corsWarnings(), ...(await missingFeatureTableWarnings())];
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
