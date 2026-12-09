const MEGABYTE = 1024 * 1024;

export const MAX_LISTING_IMAGES = 5;

export const IMAGE_LIMITS = {
  listing: {
    maxCount: MAX_LISTING_IMAGES,
    maxDimension: 1280,
    quality: 0.72,
    maxBytes: 15 * MEGABYTE,
    outputMimeType: "image/jpeg",
    outputExtension: "jpg",
  },
  avatar: {
    maxDimension: 1024,
    quality: 0.8,
    maxBytes: 5 * MEGABYTE,
    outputMimeType: "image/jpeg",
    outputExtension: "jpg",
  },
  uploadMaxBytes: 15 * MEGABYTE,
} as const;
