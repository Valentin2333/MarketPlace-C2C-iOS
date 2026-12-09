import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  adminUsersResponseSchema,
  apiErrorBodySchema,
  authResponseSchema,
  authUserResponseSchema,
  categoriesResponseSchema,
  citiesResponseSchema,
  conversationsResponseSchema,
  createdIdSchema,
  favoriteIdsSchema,
  healthResponseSchema,
  isUuid,
  listingDetailResponseSchema,
  listingReportDetailSchema,
  listingReportGroupsResponseSchema,
  listingsPageSchema,
  messageResponseSchema,
  messagesResponseSchema,
  publicUserResponseSchema,
  reportListingBodySchema,
  setUserRoleBodySchema,
  tokenPairSchema,
  toStrictSchema,
  turnstileVerifyResponseSchema,
  unreadResponseSchema,
  uploadResponseSchema,
  userReportDetailSchema,
  userReportGroupsResponseSchema,
} from "../src/index.ts";
import * as fx from "./fixtures.ts";

const cases: [string, z.ZodType, unknown][] = [
  ["health", healthResponseSchema, { status: "ok" }],
  ["register", authUserResponseSchema, { user: fx.authUser }],
  ["login", authResponseSchema, fx.authResponse],
  ["refresh", tokenPairSchema, fx.tokenPair],
  ["me", authUserResponseSchema, { user: fx.authUser }],
  ["cities", citiesResponseSchema, { cities: ["Plovdiv", "Sofia"] }],
  ["listings first page", listingsPageSchema, fx.listingsPageFirst],
  ["listings next page", listingsPageSchema, fx.listingsPageNext],
  [
    "listing detail",
    listingDetailResponseSchema,
    { listing: fx.listingDetail },
  ],
  [
    "orphan listing detail",
    listingDetailResponseSchema,
    { listing: fx.orphanListingDetail },
  ],
  ["create listing", createdIdSchema, { id: fx.ids.listing }],
  ["categories", categoriesResponseSchema, fx.categories],
  ["public user", publicUserResponseSchema, { user: fx.publicUser }],
  ["upload", uploadResponseSchema, { url: "https://pub-dummy.r2.dev/u/x.jpg" }],
  ["favorites", favoriteIdsSchema, { listingIds: [fx.ids.listing] }],
  [
    "conversations",
    conversationsResponseSchema,
    {
      conversations: [
        fx.conversation,
        { ...fx.conversation, listing: null, other: null, unread: 3 },
      ],
    },
  ],
  ["unread", unreadResponseSchema, fx.unread],
  [
    "thread",
    messagesResponseSchema,
    {
      messages: [fx.message, { ...fx.message, read_at: fx.timestamps.read }],
    },
  ],
  ["send message", messageResponseSchema, { message: fx.message }],
  ["admin users", adminUsersResponseSchema, fx.adminUsers],
  [
    "admin listing reports",
    listingReportGroupsResponseSchema,
    fx.listingReportGroups,
  ],
  [
    "admin listing report detail",
    listingReportDetailSchema,
    fx.listingReportDetail,
  ],
  [
    "admin listing report detail for a missing listing",
    listingReportDetailSchema,
    { listing: null, reports: [] },
  ],
  ["admin user reports", userReportGroupsResponseSchema, fx.userReportGroups],
  ["admin user report detail", userReportDetailSchema, fx.userReportDetail],
  ["turnstile verify", turnstileVerifyResponseSchema, { success: true }],
  ["error body", apiErrorBodySchema, { error: "Invalid email or password" }],
  [
    "error body with code",
    apiErrorBodySchema,
    {
      error: "Please verify your email before logging in.",
      code: "EMAIL_NOT_VERIFIED",
    },
  ],
];

describe("response schemas", () => {
  it.each(cases)("%s parses its fixture", (_name, schema, fixture) => {
    expect(schema.parse(fixture)).toEqual(fixture);
  });

  it.each(cases)("%s parses its fixture strictly", (_name, schema, fixture) => {
    expect(toStrictSchema(schema).parse(fixture)).toEqual(fixture);
  });

  it("strips unknown fields on the client", () => {
    const parsed = authUserResponseSchema.parse({
      user: { ...fx.authUser, plan: "pro" },
      extra: true,
    });
    expect(parsed).toEqual({ user: fx.authUser });
  });

  it("rejects unknown fields in strict mode, also when nested", () => {
    const strict = toStrictSchema(listingsPageSchema);
    const withNested = {
      ...fx.listingsPageFirst,
      listings: [{ ...fx.listingSummary, status: "active" }],
    };
    expect(strict.safeParse(withNested).success).toBe(false);
    expect(strict.safeParse({ ...fx.listingsPageNext, x: 1 }).success).toBe(
      false,
    );
  });

  it("tolerates unknown roles on the client but not in strict mode", () => {
    const fixture = { user: { ...fx.publicUser, role: "moderator" } };
    expect(publicUserResponseSchema.parse(fixture).user.role).toBe("user");
    expect(
      toStrictSchema(publicUserResponseSchema).safeParse(fixture).success,
    ).toBe(false);
  });

  it("tolerates unknown listing report reasons only on the client", () => {
    const fixture = {
      ...fx.listingReportDetail,
      reports: [{ ...fx.listingReportDetail.reports[0], reason: "spam" }],
    };
    expect(listingReportDetailSchema.parse(fixture).reports[0]?.reason).toBe(
      "other",
    );
    expect(
      toStrictSchema(listingReportDetailSchema).safeParse(fixture).success,
    ).toBe(false);
  });

  it("keeps price numeric and nullable, never a string", () => {
    const bad = {
      listings: [{ ...fx.listingSummary, price: "120.50" }],
      total: 1,
    };
    expect(listingsPageSchema.safeParse(bad).success).toBe(false);
  });

  it("requires ISO-8601 UTC timestamps", () => {
    const bad = { message: { ...fx.message, created_at: "09/12/2026" } };
    expect(messageResponseSchema.safeParse(bad).success).toBe(false);
  });

  it("requires null, not a missing key, for nullable fields", () => {
    const { city: _city, ...withoutCity } = fx.authUser;
    expect(
      authUserResponseSchema.safeParse({ user: withoutCity }).success,
    ).toBe(false);
  });

  it("accepts the optional nextCursor of opt-in cursor pagination", () => {
    const page = { ...fx.listingsPageFirst, nextCursor: null };
    expect(toStrictSchema(listingsPageSchema).parse(page)).toEqual(page);
  });

  it("accepts any Postgres UUID, including non-v4 ids", () => {
    expect(isUuid(fx.ids.admin)).toBe(true);
    expect(isUuid("me")).toBe(false);
    expect(isUuid(42)).toBe(false);
  });
});

describe("request schemas", () => {
  it("limits listing report reasons to the DB CHECK values", () => {
    expect(reportListingBodySchema.safeParse({ reason: "scam" }).success).toBe(
      true,
    );
    expect(
      reportListingBodySchema.safeParse({ reason: "harassment" }).success,
    ).toBe(false);
  });

  it("only allows assignable roles for bans", () => {
    expect(setUserRoleBodySchema.safeParse({ role: "banned" }).success).toBe(
      true,
    );
    expect(setUserRoleBodySchema.safeParse({ role: "admin" }).success).toBe(
      false,
    );
  });
});
