import { describe, expect, it } from "vitest";
import {
  DEFAULT_LISTING_SORT,
  ERROR_CODES,
  IMAGE_LIMITS,
  isKnownErrorCode,
  LISTING_REPORT_REASON_OPTIONS,
  LISTING_REPORT_REASONS,
  LISTING_SORT_OPTIONS,
  LISTING_SORTS,
  PAGE_SIZE,
  sanitizeSearchQuery,
  USER_REPORT_REASON_OPTIONS,
  USER_REPORT_REASONS,
  WS_CLOSE_CODES,
} from "../src/index.ts";

describe("constants", () => {
  it("uses a page size of 20 everywhere", () => {
    expect(PAGE_SIZE).toBe(20);
  });

  it("matches the API's sort keys", () => {
    expect(LISTING_SORTS).toEqual([
      "newest",
      "oldest",
      "price_asc",
      "price_desc",
    ]);
    expect(DEFAULT_LISTING_SORT).toBe("newest");
    expect(LISTING_SORT_OPTIONS.map((option) => option.value)).toEqual([
      ...LISTING_SORTS,
    ]);
  });

  it("matches the listing reports DB CHECK and the web's user reasons", () => {
    expect(LISTING_REPORT_REASONS).toEqual([
      "illegal",
      "scam",
      "inappropriate",
      "other",
    ]);
    expect(USER_REPORT_REASONS).toEqual([
      "harassment",
      "scam",
      "fake_profile",
      "other",
    ]);
    expect(LISTING_REPORT_REASON_OPTIONS[0]?.defaultLabel).toBe(
      "Prohibited or illegal item",
    );
    expect(USER_REPORT_REASON_OPTIONS[2]?.defaultLabel).toBe(
      "Fake profile or impersonation",
    );
  });

  it("keeps the image pipeline limits", () => {
    expect(IMAGE_LIMITS.listing).toMatchObject({
      maxCount: 5,
      maxDimension: 1280,
      quality: 0.72,
    });
    expect(IMAGE_LIMITS.avatar).toMatchObject({
      maxDimension: 1024,
      quality: 0.8,
    });
  });

  it("knows the live and planned error codes", () => {
    expect(isKnownErrorCode(ERROR_CODES.EMAIL_NOT_VERIFIED)).toBe(true);
    expect(isKnownErrorCode("ACCOUNT_BANNED")).toBe(true);
    expect(isKnownErrorCode("SOMETHING_ELSE")).toBe(false);
    expect(WS_CLOSE_CODES.TOKEN_INVALID).toBe(4401);
  });

  it("sanitizes search text like the web", () => {
    expect(sanitizeSearchQuery("  bike (red), 50% ")).toBe("bike  red   50");
    expect(sanitizeSearchQuery("(),%")).toBe("");
  });
});
