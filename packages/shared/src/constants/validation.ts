import { IMAGE_LIMITS, MAX_LISTING_IMAGES } from "./images.ts";

export const VALIDATION_RULES = {
  email: {
    pattern: /^\S+@\S+\.\S+$/,
    registerPattern: /^\S+@\S+\.\S{2,}$/,
  },
  name: { minLength: 2 },
  password: { minLength: 8 },
  listing: {
    titleMinLength: 3,
    descriptionMinLength: 20,
    priceExclusiveMinimum: 0,
    maxImages: MAX_LISTING_IMAGES,
    imageMaxBytes: IMAGE_LIMITS.listing.maxBytes,
    imageMimePrefix: "image/",
  },
  avatar: {
    maxBytes: IMAGE_LIMITS.avatar.maxBytes,
    mimePrefix: "image/",
  },
  message: { maxLength: 2000 },
  adminSearch: { minLength: 2 },
} as const;

export const VALIDATION_MESSAGES = {
  "validation.email.required": "Email is required",
  "validation.email.invalid": "Enter a valid email",
  "validation.email.invalidRegister":
    "Enter a valid email, like you@example.com (check the domain after the @ symbol)",
  "validation.password.required": "Password is required",
  "validation.password.minLength": "Password must be at least 8 characters",
  "validation.confirmPassword.required": "Please confirm your password",
  "validation.confirmPassword.mismatch": "Passwords do not match",
  "validation.name.required": "Name is required",
  "validation.name.minLength": "Name must be at least 2 characters",
  "validation.title.required": "Title is required",
  "validation.title.minLength": "Title must be at least 3 characters",
  "validation.category.required": "Please choose a category",
  "validation.price.required": "Price is required",
  "validation.price.positive": "Price must be greater than 0",
  "validation.city.required": "City is required",
  "validation.description.required": "Description is required",
  "validation.description.minLength":
    "Description must be at least 20 characters",
  "validation.listingImage.type": "Only image files are allowed.",
  "validation.listingImage.tooLarge": "Each image must be smaller than 15 MB.",
  "validation.avatar.type": "Please choose an image file.",
  "validation.avatar.tooLarge": "Image must be smaller than 5 MB.",
  "validation.message.required": "Message can't be empty",
  "validation.message.tooLong": "Message must be at most 2000 characters",
  "validation.turnstile.pending":
    "Please wait for the human verification to finish.",
  "validation.turnstile.failed": "Verification failed. Please try again.",
} as const;

export type ValidationMessageKey = keyof typeof VALIDATION_MESSAGES;

export function validationMessage(key: ValidationMessageKey): string {
  return VALIDATION_MESSAGES[key];
}

export function isValidationMessageKey(
  value: unknown,
): value is ValidationMessageKey {
  return typeof value === "string" && value in VALIDATION_MESSAGES;
}
