import { describe, expect, it } from "vitest";
import { toStrictSchema } from "../src/index.ts";
import {
  appleAuthBodySchema,
  blockedUsersResponseSchema,
  compareVersions,
  configResponseSchema,
  createDefaultConfig,
  DEFAULT_CONFIG,
  getUpdateStatus,
  MESSAGE_REPORT_REASONS,
  reportMessageBodySchema,
} from "../src/planned/index.ts";
import { ids, timestamps } from "./fixtures.ts";

const fullConfig = {
  minSupportedAppVersion: "1.0.0",
  latestAppVersion: "1.2.0",
  turnstile: { required: true, siteKey: "0x4AAAAAAA" },
  features: {
    appleSignIn: false,
    contentFilter: false,
    googleSignIn: true,
    userBlocking: false,
    messageReports: false,
    banEnforcement: false,
    cursorPagination: true,
    wsStrictAuth: true,
  },
  limits: { maxListingImages: 5, maxUploadBytes: 15728640 },
};

describe("GET /config (BC-11)", () => {
  it("parses the agreed shape, strictly too", () => {
    expect(configResponseSchema.parse(fullConfig)).toEqual(fullConfig);
    expect(toStrictSchema(configResponseSchema).parse(fullConfig)).toEqual(
      fullConfig,
    );
  });

  it("treats missing or unknown feature flags as off", () => {
    const parsed = configResponseSchema.parse({
      minSupportedAppVersion: "0.0.0",
      turnstile: { required: false, siteKey: null },
      features: { googleSignIn: true, futureFlag: true, wsStrictAuth: "yes" },
    });
    expect(parsed.features.googleSignIn).toBe(true);
    expect(parsed.features.wsStrictAuth).toBe(false);
    expect(parsed.features.userBlocking).toBe(false);
    expect(parsed.features).not.toHaveProperty("futureFlag");
  });

  it("has defaults for an older server without /config", () => {
    expect(DEFAULT_CONFIG.minSupportedAppVersion).toBe("0.0.0");
    expect(DEFAULT_CONFIG.turnstile).toEqual({
      required: false,
      siteKey: null,
    });
    expect(Object.values(DEFAULT_CONFIG.features).every((v) => !v)).toBe(true);
    expect(DEFAULT_CONFIG.limits).toEqual({
      maxListingImages: 5,
      maxUploadBytes: 15 * 1024 * 1024,
    });
  });

  it("derives Turnstile and build-time features for the fallback", () => {
    const config = createDefaultConfig({
      turnstileSiteKey: "0xKEY",
      features: { googleSignIn: true },
    });
    expect(config.turnstile).toEqual({ required: true, siteKey: "0xKEY" });
    expect(config.features.googleSignIn).toBe(true);
    expect(
      createDefaultConfig({ turnstileSiteKey: "" }).turnstile.required,
    ).toBe(false);
  });

  it("compares versions numerically", () => {
    expect(compareVersions("1.10.0", "1.9.9")).toBe(1);
    expect(compareVersions("1.0", "1.0.0")).toBe(0);
    expect(compareVersions("v2.0.0-beta.1", "2.0.0")).toBe(0);
    expect(compareVersions("0.9.0", "1.0.0")).toBe(-1);
  });

  it("derives the update gate", () => {
    expect(getUpdateStatus("0.9.0", fullConfig)).toBe("required");
    expect(getUpdateStatus("1.1.0", fullConfig)).toBe("available");
    expect(getUpdateStatus("1.2.0", fullConfig)).toBe("current");
    expect(getUpdateStatus("1.0.0", DEFAULT_CONFIG)).toBe("current");
  });
});

describe("planned endpoint schemas", () => {
  it("parses GET /users/me/blocks (BC-22)", () => {
    const body = {
      users: [
        {
          id: ids.other,
          name: null,
          avatarUrl: null,
          blockedAt: timestamps.created,
        },
      ],
    };
    expect(toStrictSchema(blockedUsersResponseSchema).parse(body)).toEqual(
      body,
    );
  });

  it("validates POST /messages/:messageId/reports (BC-23)", () => {
    expect(MESSAGE_REPORT_REASONS).toEqual([
      "harassment",
      "scam",
      "inappropriate",
      "other",
    ]);
    expect(reportMessageBodySchema.safeParse({ reason: "scam" }).success).toBe(
      true,
    );
    expect(
      reportMessageBodySchema.safeParse({ reason: "illegal" }).success,
    ).toBe(false);
  });

  it("validates POST /auth/apple (BC-25)", () => {
    expect(
      appleAuthBodySchema.safeParse({
        identityToken: "jwt",
        authorizationCode: "code",
        nonce: "raw-nonce",
        fullName: { givenName: "Maria", familyName: null },
      }).success,
    ).toBe(true);
    expect(
      appleAuthBodySchema.safeParse({ identityToken: "jwt" }).success,
    ).toBe(false);
  });
});
