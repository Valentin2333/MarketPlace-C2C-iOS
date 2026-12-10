import { z } from "zod";
import { LISTING_REPORT_REASONS } from "../constants/reasons.ts";
import { userRoleSchema } from "./auth.ts";
import {
  extensibleEnum,
  idSchema,
  isoDateTimeSchema,
  nullableStringSchema,
} from "./common.ts";

export const adminUserSchema = z.object({
  id: idSchema,
  email: z.string(),
  role: userRoleSchema,
  reported: z.boolean(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const adminUsersResponseSchema = z.object({
  users: z.array(adminUserSchema),
});
export type AdminUsersResponse = z.infer<typeof adminUsersResponseSchema>;

export const listingReportReasonValueSchema = extensibleEnum(
  LISTING_REPORT_REASONS,
  "other",
);

export const listingReportGroupSchema = z.object({
  listingId: idSchema,
  listingTitle: z.string(),
  count: z.number().int(),
  unseenCount: z.number().int(),
  reasons: z.array(listingReportReasonValueSchema),
  lastReportedAt: isoDateTimeSchema,
});
export type ListingReportGroup = z.infer<typeof listingReportGroupSchema>;

export const listingReportGroupsResponseSchema = z.object({
  reports: z.array(listingReportGroupSchema),
});
export type ListingReportGroupsResponse = z.infer<
  typeof listingReportGroupsResponseSchema
>;

const reporterFields = {
  id: idSchema,
  created_at: isoDateTimeSchema,
  reporter_id: idSchema,
  reporter_email: z.string(),
  reporter_name: nullableStringSchema,
};

export const listingReportRowSchema = z.object({
  ...reporterFields,
  reason: listingReportReasonValueSchema,
});
export type ListingReportRow = z.infer<typeof listingReportRowSchema>;

export const listingReportDetailSchema = z.object({
  listing: z.object({ id: idSchema, title: z.string() }).nullable(),
  reports: z.array(listingReportRowSchema),
});
export type ListingReportDetail = z.infer<typeof listingReportDetailSchema>;

export const userReportGroupSchema = z.object({
  reportedId: idSchema,
  reportedEmail: z.string(),
  reportedName: nullableStringSchema,
  count: z.number().int(),
  unseenCount: z.number().int(),
  reasons: z.array(z.string()),
  lastReportedAt: isoDateTimeSchema,
});
export type UserReportGroup = z.infer<typeof userReportGroupSchema>;

export const userReportGroupsResponseSchema = z.object({
  reports: z.array(userReportGroupSchema),
});
export type UserReportGroupsResponse = z.infer<
  typeof userReportGroupsResponseSchema
>;

export const userReportRowSchema = z.object({
  ...reporterFields,
  reason: z.string(),
});
export type UserReportRow = z.infer<typeof userReportRowSchema>;

export const userReportDetailSchema = z.object({
  user: z.object({ id: idSchema, name: nullableStringSchema }).nullable(),
  reports: z.array(userReportRowSchema),
});
export type UserReportDetail = z.infer<typeof userReportDetailSchema>;
