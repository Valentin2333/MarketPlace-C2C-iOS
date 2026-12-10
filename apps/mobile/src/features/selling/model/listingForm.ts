import {
  ApiError,
  displayableServerMessage,
  errorCategory,
} from "@marketplace/api-client";
import {
  ERROR_CODES,
  isValidationMessageKey,
  type ListingDetail,
  type ListingFormValues,
  type ListingSummary,
  validationMessage,
} from "@marketplace/shared";
import { sellCopy } from "./copy";

export type ListingField = keyof ListingFormValues;

export const LISTING_FIELDS: readonly ListingField[] = [
  "title",
  "categoryId",
  "price",
  "city",
  "description",
];

export type ListingFormDraft = {
  title: string;
  categoryId: number | undefined;
  price: string;
  city: string;
  description: string;
};

export function emptyListingForm(city = ""): ListingFormDraft {
  return {
    title: "",
    categoryId: undefined,
    price: "",
    city,
    description: "",
  };
}

export function listingFormFromDetail(
  listing: ListingDetail,
): ListingFormDraft {
  return {
    title: listing.title,
    categoryId: listing.categoryId ?? undefined,
    price: listing.price === null ? "" : String(listing.price),
    city: listing.city ?? "",
    description: listing.description ?? "",
  };
}

export function normalizePriceInput(text: string): string {
  const cleaned = text.replace(/[\s€]/g, "").replace(/,/g, ".");
  const [whole = "", ...rest] = cleaned.split(".");
  const digitsOnly = whole.replace(/[^\d]/g, "");
  if (rest.length === 0) return digitsOnly;
  const fraction = rest.join("").replace(/[^\d]/g, "").slice(0, 2);
  return `${digitsOnly}.${fraction}`;
}

export function fieldErrorMessage(
  message: string | undefined,
): string | undefined {
  if (!message) return undefined;
  return isValidationMessageKey(message) ? validationMessage(message) : message;
}

export function isListingField(value: unknown): value is ListingField {
  return (
    typeof value === "string" &&
    (LISTING_FIELDS as readonly string[]).includes(value)
  );
}

export type SubmitErrorView =
  | { kind: "field"; field: ListingField; message: string }
  | { kind: "banner"; message: string }
  | { kind: "ambiguous" }
  | { kind: "offline"; message: string }
  | { kind: "gone"; message: string }
  | { kind: "forbidden"; message: string }
  | { kind: "session" };

export function mapSubmitError(
  error: unknown,
  mode: "create" | "edit",
): SubmitErrorView {
  const failed =
    mode === "create" ? sellCopy.publishFailed : sellCopy.saveFailed;
  if (!(error instanceof ApiError)) return { kind: "banner", message: failed };
  if (error.code === ERROR_CODES.CONTENT_REJECTED) {
    const message =
      displayableServerMessage(error.message) || sellCopy.contentRejected;
    const field = isListingField(error.field) ? error.field : "title";
    return { kind: "field", field, message };
  }
  switch (errorCategory(error)) {
    case "network":
    case "timeout":
      return { kind: "ambiguous" };
    case "validation":
      return { kind: "banner", message: sellCopy.invalidData };
    case "unauthorized":
      return { kind: "session" };
    case "not_found":
      return { kind: "gone", message: sellCopy.listingGone };
    case "forbidden":
      return {
        kind: "forbidden",
        message:
          displayableServerMessage(error.message) || sellCopy.noPermission,
      };
    default:
      return { kind: "banner", message: failed };
  }
}

export type UploadErrorView =
  | { kind: "photo"; message: string }
  | { kind: "storage_full"; message: string }
  | { kind: "session" };

export function mapUploadError(error: unknown): UploadErrorView {
  if (!(error instanceof ApiError)) {
    return { kind: "photo", message: sellCopy.uploadFailed };
  }
  const category = errorCategory(error);
  if (category === "storage_full") {
    return { kind: "storage_full", message: sellCopy.storageFull };
  }
  if (category === "unauthorized") return { kind: "session" };
  if (category === "payload_too_large") {
    return {
      kind: "photo",
      message: validationMessage("validation.listingImage.tooLarge"),
    };
  }
  if (error.status === 415 || category === "validation") {
    return {
      kind: "photo",
      message: displayableServerMessage(error.message) || sellCopy.uploadFailed,
    };
  }
  return { kind: "photo", message: sellCopy.uploadFailed };
}

export const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

export function findRecentDuplicate(
  listings: readonly ListingSummary[],
  body: {
    title: string;
    price: number;
    images?: readonly { url: string }[];
  },
  now: number = Date.now(),
): ListingSummary | null {
  const uploaded = new Set((body.images ?? []).map((image) => image.url));
  if (uploaded.size > 0) {
    return (
      listings.find((listing) =>
        listing.images.some((image) => uploaded.has(image.url)),
      ) ?? null
    );
  }
  const title = body.title.trim().toLowerCase();
  return (
    listings.find((listing) => {
      const created = Date.parse(listing.created_at);
      return (
        listing.title.trim().toLowerCase() === title &&
        listing.price === body.price &&
        Number.isFinite(created) &&
        now - created <= DUPLICATE_WINDOW_MS
      );
    }) ?? null
  );
}
