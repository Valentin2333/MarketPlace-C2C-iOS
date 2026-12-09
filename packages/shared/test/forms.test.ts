import { describe, expect, it } from "vitest";
import {
  canSendMessage,
  firstFieldErrors,
  forgotPasswordFormSchema,
  isAdminSearchQuery,
  isValidationMessageKey,
  listingFormSchema,
  loginFormSchema,
  mergeListingImages,
  profileFormSchema,
  registerFormSchema,
  resetPasswordFormSchema,
  toListingBody,
  toProfileUpdateBody,
  VALIDATION_MESSAGES,
  VALIDATION_RULES,
  validateAvatarImage,
  validateListingImage,
  validationMessage,
} from "../src/index.ts";

const MB = 1024 * 1024;

describe("login form (web Login.tsx)", () => {
  it("requires both fields", () => {
    expect(
      firstFieldErrors(loginFormSchema, { email: "", password: "" }),
    ).toEqual({
      email: "validation.email.required",
      password: "validation.password.required",
    });
  });

  it("uses the loose email pattern and has no password length rule", () => {
    expect(
      firstFieldErrors(loginFormSchema, { email: "a@b.c", password: "x" }),
    ).toEqual({});
    expect(
      firstFieldErrors(loginFormSchema, { email: "a @b.c", password: "x" }),
    ).toEqual({ email: "validation.email.invalid" });
    expect(
      firstFieldErrors(loginFormSchema, { email: "ab.c", password: "x" }),
    ).toEqual({ email: "validation.email.invalid" });
  });
});

describe("register form (web Register.tsx)", () => {
  const valid = {
    name: "Mo",
    email: "you@example.com",
    password: "12345678",
    confirmPassword: "12345678",
  };

  it("accepts a valid form", () => {
    expect(firstFieldErrors(registerFormSchema, valid)).toEqual({});
  });

  it("requires a two-character TLD, unlike login", () => {
    expect(
      firstFieldErrors(registerFormSchema, { ...valid, email: "a@b.c" }),
    ).toEqual({ email: "validation.email.invalidRegister" });
  });

  it("counts whitespace in the name length like the web", () => {
    expect(
      firstFieldErrors(registerFormSchema, { ...valid, name: " a" }),
    ).toEqual({});
    expect(
      firstFieldErrors(registerFormSchema, { ...valid, name: "a" }),
    ).toEqual({ name: "validation.name.minLength" });
  });

  it("shows required before length and mismatch", () => {
    expect(
      firstFieldErrors(registerFormSchema, {
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
      }),
    ).toEqual({
      name: "validation.name.required",
      email: "validation.email.required",
      password: "validation.password.required",
      confirmPassword: "validation.confirmPassword.required",
    });
  });

  it("enforces 8 characters and a matching confirmation", () => {
    expect(
      firstFieldErrors(registerFormSchema, {
        ...valid,
        password: "1234567",
        confirmPassword: "different",
      }),
    ).toEqual({
      password: "validation.password.minLength",
      confirmPassword: "validation.confirmPassword.mismatch",
    });
  });
});

describe("password reset forms", () => {
  it("validates the forgot-password email like login", () => {
    expect(firstFieldErrors(forgotPasswordFormSchema, { email: "x" })).toEqual({
      email: "validation.email.invalid",
    });
  });

  it("validates the new password and its confirmation", () => {
    expect(
      firstFieldErrors(resetPasswordFormSchema, {
        password: "longenough",
        confirmPassword: "longenougH",
      }),
    ).toEqual({ confirmPassword: "validation.confirmPassword.mismatch" });
  });
});

describe("listing form (web CreateListingModal / EditListingModal)", () => {
  const valid = {
    title: "Bike",
    categoryId: 3,
    price: "12.5",
    city: "Sofia",
    description: "A".repeat(20),
  };

  it("accepts a valid listing", () => {
    expect(firstFieldErrors(listingFormSchema, valid)).toEqual({});
  });

  it("applies the web's required and length rules", () => {
    expect(
      firstFieldErrors(listingFormSchema, {
        title: "ab",
        categoryId: undefined,
        price: "",
        city: "",
        description: "too short",
      }),
    ).toEqual({
      title: "validation.title.minLength",
      categoryId: "validation.category.required",
      price: "validation.price.required",
      city: "validation.city.required",
      description: "validation.description.minLength",
    });
  });

  it.each([
    ["0", false],
    ["-1", false],
    ["abc", false],
    ["0.01", true],
    ["1000000000", true],
  ])("price %s valid=%s (Number(v) > 0, no maximum)", (price, ok) => {
    const errors = firstFieldErrors(listingFormSchema, { ...valid, price });
    expect(errors.price === undefined).toBe(ok);
  });

  it("builds the request body the way the web submits it", () => {
    expect(
      toListingBody(
        { ...valid, title: "  Bike ", city: " Sofia ", price: "12.50" },
        [{ url: "u", position: 0 }],
      ),
    ).toEqual({
      title: "Bike",
      description: "A".repeat(20),
      price: 12.5,
      city: "Sofia",
      categoryId: 3,
      images: [{ url: "u", position: 0 }],
    });
    expect(toListingBody(valid)).not.toHaveProperty("images");
  });

  it("keeps at most five photos, dropping extras like the web", () => {
    expect(mergeListingImages([1, 2, 3], [4, 5, 6, 7])).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(VALIDATION_RULES.listing.maxImages).toBe(5);
  });
});

describe("image checks", () => {
  it("checks listing photos for type then size (15 MB)", () => {
    expect(validateListingImage({ type: "image/heic", size: 15 * MB })).toBe(
      null,
    );
    expect(
      validateListingImage({ type: "image/jpeg", size: 15 * MB + 1 }),
    ).toBe("validation.listingImage.tooLarge");
    expect(validateListingImage({ type: "application/pdf", size: 1 })).toBe(
      "validation.listingImage.type",
    );
    expect(validateListingImage({ type: null })).toBe(
      "validation.listingImage.type",
    );
  });

  it("checks avatars against 5 MB", () => {
    expect(validateAvatarImage({ type: "image/png", size: 5 * MB })).toBe(null);
    expect(validateAvatarImage({ type: "image/png", size: 5 * MB + 1 })).toBe(
      "validation.avatar.tooLarge",
    );
    expect(validateAvatarImage({ type: "text/plain" })).toBe(
      "validation.avatar.type",
    );
  });
});

describe("profile, chat and admin search", () => {
  it("validates the profile name and maps an empty city to null", () => {
    expect(firstFieldErrors(profileFormSchema, { name: "", city: "" })).toEqual(
      { name: "validation.name.required" },
    );
    expect(toProfileUpdateBody({ name: " Maria ", city: "  " })).toEqual({
      name: "Maria",
      city: null,
    });
    expect(toProfileUpdateBody({ name: "Maria", city: " Varna" })).toEqual({
      name: "Maria",
      city: "Varna",
    });
  });

  it("only sends trimmed, non-empty messages up to 2000 characters", () => {
    expect(canSendMessage("   ")).toBe(false);
    expect(canSendMessage(" hi ")).toBe(true);
    expect(canSendMessage("a".repeat(2000))).toBe(true);
    expect(canSendMessage("a".repeat(2001))).toBe(false);
  });

  it("searches admin users from two trimmed characters", () => {
    expect(isAdminSearchQuery(" a ")).toBe(false);
    expect(isAdminSearchQuery("ab")).toBe(true);
  });
});

describe("validation messages", () => {
  it("has default English text for every key", () => {
    for (const [key, text] of Object.entries(VALIDATION_MESSAGES)) {
      expect(key.startsWith("validation.")).toBe(true);
      expect(text.length).toBeGreaterThan(0);
    }
    expect(validationMessage("validation.price.positive")).toBe(
      "Price must be greater than 0",
    );
    expect(isValidationMessageKey("validation.title.required")).toBe(true);
    expect(isValidationMessageKey("nope")).toBe(false);
  });
});
