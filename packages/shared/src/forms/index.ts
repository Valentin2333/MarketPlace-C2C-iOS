import { z } from "zod";
import type { ValidationMessageKey } from "../constants/validation.ts";
import { VALIDATION_RULES } from "../constants/validation.ts";
import type { ListingBody, ListingImageInput } from "../schemas/listings.ts";

function requiredString(key: ValidationMessageKey) {
  return z.string({ error: key }).min(1, key);
}

function fieldsArePresent(
  value: unknown,
  first: string,
  second: string,
): boolean {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  const a = record[first];
  const b = record[second];
  return typeof a === "string" && typeof b === "string" && b.length > 0;
}

const confirmationMatches = {
  message: "validation.confirmPassword.mismatch" satisfies ValidationMessageKey,
  path: ["confirmPassword"],
  when: (payload: { value: unknown }) =>
    fieldsArePresent(payload.value, "password", "confirmPassword"),
};

const emailField = requiredString("validation.email.required").regex(
  VALIDATION_RULES.email.pattern,
  "validation.email.invalid",
);

const passwordWithLength = requiredString("validation.password.required").min(
  VALIDATION_RULES.password.minLength,
  "validation.password.minLength",
);

const nameField = requiredString("validation.name.required").min(
  VALIDATION_RULES.name.minLength,
  "validation.name.minLength",
);

export const loginFormSchema = z.object({
  email: emailField,
  password: requiredString("validation.password.required"),
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const registerFormSchema = z
  .object({
    name: nameField,
    email: requiredString("validation.email.required").regex(
      VALIDATION_RULES.email.registerPattern,
      "validation.email.invalidRegister",
    ),
    password: passwordWithLength,
    confirmPassword: requiredString("validation.confirmPassword.required"),
  })
  .refine(
    (values) => values.password === values.confirmPassword,
    confirmationMatches,
  );
export type RegisterFormValues = z.infer<typeof registerFormSchema>;

export const forgotPasswordFormSchema = z.object({ email: emailField });
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export const resetPasswordFormSchema = z
  .object({
    password: passwordWithLength,
    confirmPassword: requiredString("validation.confirmPassword.required"),
  })
  .refine(
    (values) => values.password === values.confirmPassword,
    confirmationMatches,
  );
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;

export const listingFormSchema = z.object({
  title: requiredString("validation.title.required").min(
    VALIDATION_RULES.listing.titleMinLength,
    "validation.title.minLength",
  ),
  categoryId: z.number({ error: "validation.category.required" }).int(),
  price: requiredString("validation.price.required").refine(
    (value) => Number(value) > VALIDATION_RULES.listing.priceExclusiveMinimum,
    "validation.price.positive",
  ),
  city: requiredString("validation.city.required"),
  description: requiredString("validation.description.required").min(
    VALIDATION_RULES.listing.descriptionMinLength,
    "validation.description.minLength",
  ),
});
export type ListingFormValues = z.infer<typeof listingFormSchema>;

export function toListingBody(
  values: ListingFormValues,
  images?: readonly ListingImageInput[],
): ListingBody {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    price: Number(values.price),
    city: values.city.trim(),
    categoryId: values.categoryId,
    ...(images ? { images: images.map((image) => ({ ...image })) } : {}),
  };
}

export const profileFormSchema = z.object({
  name: nameField,
  city: z.string(),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export function toProfileUpdateBody(values: ProfileFormValues): {
  name: string;
  city: string | null;
} {
  const city = values.city.trim();
  return { name: values.name.trim(), city: city === "" ? null : city };
}

export const messageBodySchema = z
  .string()
  .refine((value) => value.trim().length > 0, "validation.message.required")
  .refine(
    (value) => value.trim().length <= VALIDATION_RULES.message.maxLength,
    "validation.message.tooLong",
  );

export function canSendMessage(body: string): boolean {
  return messageBodySchema.safeParse(body).success;
}

export function isAdminSearchQuery(query: string): boolean {
  return query.trim().length >= VALIDATION_RULES.adminSearch.minLength;
}

export interface ImageFileInfo {
  type?: string | null;
  size?: number | null;
}

function isImageType(type: string | null | undefined): boolean {
  return (type ?? "").startsWith(VALIDATION_RULES.listing.imageMimePrefix);
}

export function validateListingImage(
  file: ImageFileInfo,
): ValidationMessageKey | null {
  if (!isImageType(file.type)) return "validation.listingImage.type";
  if (
    typeof file.size === "number" &&
    file.size > VALIDATION_RULES.listing.imageMaxBytes
  ) {
    return "validation.listingImage.tooLarge";
  }
  return null;
}

export function validateAvatarImage(
  file: ImageFileInfo,
): ValidationMessageKey | null {
  if (!isImageType(file.type)) return "validation.avatar.type";
  if (
    typeof file.size === "number" &&
    file.size > VALIDATION_RULES.avatar.maxBytes
  ) {
    return "validation.avatar.tooLarge";
  }
  return null;
}

export function mergeListingImages<T>(
  existing: readonly T[],
  added: readonly T[],
): T[] {
  return [...existing, ...added].slice(0, VALIDATION_RULES.listing.maxImages);
}

export function firstFieldErrors(
  schema: z.ZodType,
  input: unknown,
): Record<string, string> {
  const result = schema.safeParse(input);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.map(String).join(".");
    if (!(key in errors)) errors[key] = issue.message;
  }
  return errors;
}
