import { z } from "zod";
import { LISTING_REPORT_REASONS } from "../constants/reasons.ts";
import {
  categoryIdSchema,
  idSchema,
  isoDateTimeSchema,
  nullableStringSchema,
} from "./common.ts";

export const listingImageSchema = z.object({
  url: z.string(),
  position: z.number().int(),
});
export type ListingImage = z.infer<typeof listingImageSchema>;

export const listingSummarySchema = z.object({
  id: idSchema,
  title: z.string(),
  price: z.number().nullable(),
  city: nullableStringSchema,
  created_at: isoDateTimeSchema,
  images: z.array(listingImageSchema),
});
export type ListingSummary = z.infer<typeof listingSummarySchema>;

export const listingsPageSchema = z.object({
  listings: z.array(listingSummarySchema),
  total: z.number().int().nullable(),
  nextCursor: z.string().nullable().optional(),
});
export type ListingsPage = z.infer<typeof listingsPageSchema>;

export const listingDetailImageSchema = z.object({
  id: idSchema,
  url: z.string(),
  position: z.number().int(),
});
export type ListingDetailImage = z.infer<typeof listingDetailImageSchema>;

export const listingSellerSchema = z.object({
  id: idSchema,
  name: nullableStringSchema,
  avatarUrl: nullableStringSchema,
});
export type ListingSeller = z.infer<typeof listingSellerSchema>;

export const listingDetailSchema = z.object({
  id: idSchema,
  title: z.string(),
  description: nullableStringSchema,
  price: z.number().nullable(),
  city: nullableStringSchema,
  created_at: isoDateTimeSchema,
  categoryId: categoryIdSchema.nullable(),
  category: z.object({ name: z.string() }).nullable(),
  seller: listingSellerSchema.nullable(),
  images: z.array(listingDetailImageSchema),
});
export type ListingDetail = z.infer<typeof listingDetailSchema>;

export const listingDetailResponseSchema = z.object({
  listing: listingDetailSchema,
});
export type ListingDetailResponse = z.infer<typeof listingDetailResponseSchema>;

export const listingImageInputSchema = z.object({
  url: z.string(),
  position: z.number().int(),
});
export type ListingImageInput = z.infer<typeof listingImageInputSchema>;

export const listingBodySchema = z.object({
  title: z.string(),
  description: z.string(),
  price: z.number(),
  city: z.string(),
  categoryId: categoryIdSchema,
  images: z.array(listingImageInputSchema).optional(),
});
export type ListingBody = z.infer<typeof listingBodySchema>;

export const createListingBodySchema = listingBodySchema;
export type CreateListingBody = ListingBody;

export const updateListingBodySchema = listingBodySchema;
export type UpdateListingBody = ListingBody;

export const createdIdSchema = z.object({ id: idSchema });
export type CreatedId = z.infer<typeof createdIdSchema>;

export const citiesResponseSchema = z.object({ cities: z.array(z.string()) });
export type CitiesResponse = z.infer<typeof citiesResponseSchema>;

export const listingReportReasonSchema = z.enum(LISTING_REPORT_REASONS);

export const reportListingBodySchema = z.object({
  reason: listingReportReasonSchema,
});
export type ReportListingBody = z.infer<typeof reportListingBodySchema>;
