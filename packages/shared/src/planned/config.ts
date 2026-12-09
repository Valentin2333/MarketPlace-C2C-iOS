import { z } from "zod";
import { IMAGE_LIMITS, MAX_LISTING_IMAGES } from "../constants/images.ts";

const flag = z.boolean().catch(false);

export const FEATURE_FLAGS = [
  "appleSignIn",
  "contentFilter",
  "googleSignIn",
  "userBlocking",
  "messageReports",
  "banEnforcement",
  "cursorPagination",
  "wsStrictAuth",
] as const;
export type FeatureFlag = (typeof FEATURE_FLAGS)[number];

export const configFeaturesSchema = z.object({
  appleSignIn: flag,
  contentFilter: flag,
  googleSignIn: flag,
  userBlocking: flag,
  messageReports: flag,
  banEnforcement: flag,
  cursorPagination: flag,
  wsStrictAuth: flag,
});
export type ConfigFeatures = z.infer<typeof configFeaturesSchema>;

export const configResponseSchema = z.object({
  minSupportedAppVersion: z.string(),
  latestAppVersion: z.string().optional(),
  turnstile: z.object({
    required: z.boolean(),
    siteKey: z.string().nullable(),
  }),
  features: configFeaturesSchema,
  limits: z
    .object({
      maxListingImages: z.number().int(),
      maxUploadBytes: z.number().int(),
    })
    .optional(),
});
export type ConfigResponse = z.infer<typeof configResponseSchema>;

export interface ConfigDefaultsOptions {
  turnstileSiteKey?: string | null;
  features?: Partial<ConfigFeatures>;
}

export const DEFAULT_FEATURES: Readonly<ConfigFeatures> = {
  appleSignIn: false,
  contentFilter: false,
  googleSignIn: false,
  userBlocking: false,
  messageReports: false,
  banEnforcement: false,
  cursorPagination: false,
  wsStrictAuth: false,
};

export const DEFAULT_LIMITS = {
  maxListingImages: MAX_LISTING_IMAGES,
  maxUploadBytes: IMAGE_LIMITS.uploadMaxBytes,
} as const;

export function createDefaultConfig(
  options: ConfigDefaultsOptions = {},
): ConfigResponse {
  const siteKey = options.turnstileSiteKey ?? null;
  return {
    minSupportedAppVersion: "0.0.0",
    turnstile: { required: siteKey !== null && siteKey !== "", siteKey },
    features: { ...DEFAULT_FEATURES, ...options.features },
    limits: { ...DEFAULT_LIMITS },
  };
}

export const DEFAULT_CONFIG: Readonly<ConfigResponse> = createDefaultConfig();

function versionParts(version: string): number[] {
  const core = version.trim().replace(/^v/i, "").split(/[-+]/)[0] ?? "";
  return core.split(".").map((part) => {
    const value = Number.parseInt(part, 10);
    return Number.isFinite(value) ? value : 0;
  });
}

export function compareVersions(a: string, b: string): number {
  const left = versionParts(a);
  const right = versionParts(b);
  const length = Math.max(left.length, right.length, 3);
  for (let i = 0; i < length; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export type UpdateStatus = "required" | "available" | "current";

export function getUpdateStatus(
  appVersion: string,
  config: Pick<ConfigResponse, "minSupportedAppVersion" | "latestAppVersion">,
): UpdateStatus {
  if (compareVersions(appVersion, config.minSupportedAppVersion) < 0) {
    return "required";
  }
  if (
    config.latestAppVersion !== undefined &&
    compareVersions(appVersion, config.latestAppVersion) < 0
  ) {
    return "available";
  }
  return "current";
}
