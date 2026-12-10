import { IMAGE_LIMITS } from "@marketplace/shared";

export interface ImageProfile {
  maxDimension: number;
  quality: number;
  maxBytes: number;
}

export const IMAGE_PROFILES = {
  listing: {
    maxDimension: IMAGE_LIMITS.listing.maxDimension,
    quality: IMAGE_LIMITS.listing.quality,
    maxBytes: IMAGE_LIMITS.listing.maxBytes,
  },
  avatar: {
    maxDimension: IMAGE_LIMITS.avatar.maxDimension,
    quality: IMAGE_LIMITS.avatar.quality,
    maxBytes: IMAGE_LIMITS.avatar.maxBytes,
  },
} as const satisfies Record<string, ImageProfile>;

export type ImageProfileName = keyof typeof IMAGE_PROFILES;

export function fitWithin(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } | null {
  if (width <= 0 || height <= 0) return null;
  const longest = Math.max(width, height);
  if (longest <= maxDimension) return null;
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function exceedsProfile(
  size: number | null,
  profile: ImageProfile,
): boolean {
  return typeof size === "number" && size > profile.maxBytes;
}
