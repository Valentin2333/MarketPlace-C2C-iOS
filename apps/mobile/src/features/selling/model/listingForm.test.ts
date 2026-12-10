import { ApiError } from "@marketplace/api-client";
import { type ListingSummary, listingFormSchema } from "@marketplace/shared";
import {
  DUPLICATE_WINDOW_MS,
  fieldErrorMessage,
  findRecentDuplicate,
  listingFormFromDetail,
  mapSubmitError,
  mapUploadError,
  normalizePriceInput,
} from "./listingForm";

function httpError(
  status: number,
  extra: { message?: string; code?: string; field?: string } = {},
) {
  return new ApiError({
    kind: "http",
    route: "POST /listings",
    status,
    ...extra,
  });
}

describe("normalizePriceInput", () => {
  it("accepts a decimal comma and strips currency and spaces", () => {
    expect(normalizePriceInput("12,50")).toBe("12.50");
    expect(normalizePriceInput(" 1 200 € ")).toBe("1200");
    expect(normalizePriceInput("3.999")).toBe("3.99");
    expect(normalizePriceInput("abc")).toBe("");
  });

  it("produces values the shared schema accepts", () => {
    const values = {
      title: "Desk lamp",
      categoryId: 1,
      price: normalizePriceInput("12,5"),
      city: "Sofia",
      description: "A warm desk lamp with a fabric shade.",
    };
    expect(listingFormSchema.safeParse(values).success).toBe(true);
  });
});

describe("form messages", () => {
  it("turns shared validation keys into copy", () => {
    expect(fieldErrorMessage("validation.title.minLength")).toBe(
      "Title must be at least 3 characters",
    );
    expect(fieldErrorMessage("Custom server text")).toBe("Custom server text");
    expect(fieldErrorMessage(undefined)).toBeUndefined();
  });

  it("prefills from a listing detail", () => {
    expect(
      listingFormFromDetail({
        id: "1",
        title: "Bike",
        description: null,
        price: 120.5,
        city: null,
        created_at: "2026-12-01T10:00:00.000Z",
        categoryId: 3,
        category: { name: "Bikes" },
        seller: null,
        images: [],
      }),
    ).toEqual({
      title: "Bike",
      categoryId: 3,
      price: "120.5",
      city: "",
      description: "",
    });
  });
});

describe("mapSubmitError", () => {
  it("puts a content-filter rejection on the reported field", () => {
    const error = httpError(400, {
      message:
        "This listing mentions an item that isn't allowed on MarketPlace.",
      code: "CONTENT_REJECTED",
      field: "description",
    });
    expect(mapSubmitError(error, "create")).toEqual({
      kind: "field",
      field: "description",
      message:
        "This listing mentions an item that isn't allowed on MarketPlace.",
    });
  });

  it("falls back to the title and generic copy for odd rejections", () => {
    const error = httpError(400, {
      message: "<html>",
      code: "CONTENT_REJECTED",
      field: "body",
    });
    expect(mapSubmitError(error, "edit")).toEqual({
      kind: "field",
      field: "title",
      message: "This can't be posted. Please edit it and try again.",
    });
  });

  it("maps the other outcomes", () => {
    expect(mapSubmitError(httpError(400), "create")).toEqual({
      kind: "banner",
      message: "Something in the form isn't valid. Recheck the fields.",
    });
    expect(
      mapSubmitError(new ApiError({ kind: "timeout", route: "x" }), "create"),
    ).toEqual({ kind: "ambiguous" });
    expect(
      mapSubmitError(new ApiError({ kind: "network", route: "x" }), "edit"),
    ).toEqual({ kind: "ambiguous" });
    expect(mapSubmitError(httpError(404), "edit")).toEqual({
      kind: "gone",
      message: "This listing was already removed.",
    });
    expect(
      mapSubmitError(
        httpError(403, {
          message: "You don't have permission to edit this listing",
        }),
        "edit",
      ),
    ).toEqual({
      kind: "forbidden",
      message: "You don't have permission to edit this listing",
    });
    expect(mapSubmitError(httpError(401), "edit")).toEqual({ kind: "session" });
    expect(mapSubmitError(httpError(500), "create")).toEqual({
      kind: "banner",
      message: "Couldn't publish. Your photos are saved. Try again.",
    });
    expect(mapSubmitError(new Error("boom"), "edit")).toEqual({
      kind: "banner",
      message: "Couldn't save your changes. Try again.",
    });
  });
});

describe("mapUploadError", () => {
  it("separates storage full, size, type and transient failures", () => {
    expect(mapUploadError(httpError(507))).toMatchObject({
      kind: "storage_full",
    });
    expect(mapUploadError(httpError(413))).toEqual({
      kind: "photo",
      message: "Each image must be smaller than 15 MB.",
    });
    expect(
      mapUploadError(
        httpError(415, {
          message: "Only JPEG, PNG, WebP, HEIC and GIF images are allowed",
          code: "UNSUPPORTED_IMAGE_TYPE",
        }),
      ),
    ).toEqual({
      kind: "photo",
      message: "Only JPEG, PNG, WebP, HEIC and GIF images are allowed",
    });
    expect(
      mapUploadError(new ApiError({ kind: "network", route: "x" })),
    ).toEqual({ kind: "photo", message: "Upload failed. Retry" });
    expect(mapUploadError(httpError(401))).toEqual({ kind: "session" });
  });
});

describe("findRecentDuplicate", () => {
  const now = Date.parse("2026-12-10T12:00:00.000Z");
  const summary = (
    title: string,
    price: number | null,
    created: number,
  ): ListingSummary => ({
    id: `${title}-${created}`,
    title,
    price,
    city: "Sofia",
    created_at: new Date(created).toISOString(),
    images: [],
  });

  it("matches on the uploaded image URLs when the body has photos", () => {
    const mine = {
      ...summary("Renamed", 99, now - DUPLICATE_WINDOW_MS * 3),
      images: [{ url: "https://cdn/u2.jpg", position: 0 }],
    };
    const lookalike = {
      ...summary("Desk lamp", 12.5, now),
      images: [{ url: "https://cdn/other.jpg", position: 0 }],
    };
    const body = {
      title: "Desk lamp",
      price: 12.5,
      images: [
        { url: "https://cdn/u1.jpg", position: 0 },
        { url: "https://cdn/u2.jpg", position: 1 },
      ],
    };
    expect(findRecentDuplicate([lookalike, mine], body, now)).toBe(mine);
    expect(findRecentDuplicate([lookalike], body, now)).toBeNull();
  });

  it("finds the same title and price created in the last 10 minutes", () => {
    const match = summary("Desk lamp", 12.5, now - 60_000);
    expect(
      findRecentDuplicate(
        [summary("Other", 12.5, now), match],
        { title: " desk lamp ", price: 12.5 },
        now,
      ),
    ).toBe(match);
  });

  it("ignores older listings and different prices", () => {
    expect(
      findRecentDuplicate(
        [
          summary("Desk lamp", 12.5, now - DUPLICATE_WINDOW_MS - 1),
          summary("Desk lamp", 13, now),
        ],
        { title: "Desk lamp", price: 12.5 },
        now,
      ),
    ).toBeNull();
  });
});
