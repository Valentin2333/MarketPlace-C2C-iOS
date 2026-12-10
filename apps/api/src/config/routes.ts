import { Router } from "express";
import { envString, features } from "./env.js";
import { messageReportsActive, userBlockingActive } from "./featureGates.js";

export const MAX_LISTING_IMAGES = 5;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const router = Router();

router.get("/", async (_req, res) => {
  const minSupportedAppVersion =
    envString("MIN_SUPPORTED_APP_VERSION") ?? "0.0.0";

  res.set("Cache-Control", "public, max-age=300");
  res.json({
    minSupportedAppVersion,
    latestAppVersion: envString("LATEST_APP_VERSION") ?? minSupportedAppVersion,
    turnstile: {
      required: envString("TURNSTILE_SECRET_KEY") !== undefined,
      siteKey: envString("TURNSTILE_SITE_KEY") ?? null,
    },
    features: {
      appleSignIn: features.appleSignIn(),
      contentFilter: features.contentFilter(),
      googleSignIn: features.googleSignIn(),
      userBlocking: await userBlockingActive(),
      messageReports: await messageReportsActive(),
      banEnforcement: features.banEnforcement(),
      cursorPagination: true,
      wsStrictAuth: true,
    },
    limits: {
      maxListingImages: MAX_LISTING_IMAGES,
      maxUploadBytes: MAX_UPLOAD_BYTES,
    },
  });
});

export default router;
