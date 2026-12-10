import {
  IMAGE_LIMITS,
  type ListingImageInput,
  MAX_LISTING_IMAGES,
  validationMessage,
} from "@marketplace/shared";

export type PhotoStatus =
  | "preparing"
  | "ready"
  | "uploading"
  | "uploaded"
  | "failed"
  | "unreadable";

export interface SellPhoto {
  key: string;
  uri: string;
  remoteUrl: string | null;
  status: PhotoStatus;
  error: string | null;
  original: boolean;
}

export interface PickedImage {
  uri: string;
  mimeType?: string | null;
  fileSize?: number | null;
  fileName?: string | null;
}

export const MAX_PHOTOS = MAX_LISTING_IMAGES;

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/gif",
] as const;

const TYPE_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/heif": "image/heic",
  "image/heic-sequence": "image/heic",
  "image/heif-sequence": "image/heic",
};

const EXTENSION_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heic",
  gif: "image/gif",
};

export const UNSUPPORTED_TYPE_MESSAGE =
  "Only JPEG, PNG, WebP, HEIC and GIF images are allowed.";

export function imageTypeOf(image: PickedImage): string | null {
  const declared = image.mimeType?.trim().toLowerCase();
  if (declared) return TYPE_ALIASES[declared] ?? declared;
  const source = image.fileName ?? image.uri;
  const extension = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(source)?.[1];
  return extension ? (EXTENSION_TYPES[extension.toLowerCase()] ?? null) : null;
}

export function validatePickedImage(image: PickedImage): string | null {
  const type = imageTypeOf(image);
  if (type === null || !type.startsWith("image/")) {
    return validationMessage("validation.listingImage.type");
  }
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(type)) {
    return UNSUPPORTED_TYPE_MESSAGE;
  }
  if (
    typeof image.fileSize === "number" &&
    image.fileSize > IMAGE_LIMITS.uploadMaxBytes
  ) {
    return validationMessage("validation.listingImage.tooLarge");
  }
  return null;
}

export function remainingSlots(photos: readonly SellPhoto[]): number {
  return Math.max(0, MAX_PHOTOS - photos.length);
}

export interface AddPhotosResult<T extends PickedImage> {
  photos: SellPhoto[];
  added: { photo: SellPhoto; image: T }[];
  rejected: { image: T; reason: string }[];
  overflow: number;
}

export function addPickedPhotos<T extends PickedImage>(
  photos: readonly SellPhoto[],
  picked: readonly T[],
  makeKey: () => string,
): AddPhotosResult<T> {
  const rejected: AddPhotosResult<T>["rejected"] = [];
  const added: AddPhotosResult<T>["added"] = [];
  let overflow = 0;
  for (const image of picked) {
    const reason = validatePickedImage(image);
    if (reason) {
      rejected.push({ image, reason });
      continue;
    }
    if (photos.length + added.length >= MAX_PHOTOS) {
      overflow += 1;
      continue;
    }
    added.push({
      image,
      photo: {
        key: makeKey(),
        uri: image.uri,
        remoteUrl: null,
        status: "preparing",
        error: null,
        original: false,
      },
    });
  }
  return {
    photos: [...photos, ...added.map((entry) => entry.photo)],
    added,
    rejected,
    overflow,
  };
}

export function existingPhotos(
  images: readonly { url: string; position: number }[],
  makeKey: () => string,
): SellPhoto[] {
  return [...images]
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_PHOTOS)
    .map((image) => ({
      key: makeKey(),
      uri: image.url,
      remoteUrl: image.url,
      status: "uploaded" as const,
      error: null,
      original: true,
    }));
}

export function updatePhoto(
  photos: readonly SellPhoto[],
  key: string,
  patch: Partial<Omit<SellPhoto, "key">>,
): SellPhoto[] {
  return photos.map((photo) =>
    photo.key === key ? { ...photo, ...patch } : photo,
  );
}

export function removePhoto(
  photos: readonly SellPhoto[],
  key: string,
): SellPhoto[] {
  return photos.filter((photo) => photo.key !== key);
}

export function movePhoto(
  photos: readonly SellPhoto[],
  from: number,
  to: number,
): SellPhoto[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= photos.length ||
    to >= photos.length
  ) {
    return [...photos];
  }
  const next = [...photos];
  const [moved] = next.splice(from, 1);
  if (moved) next.splice(to, 0, moved);
  return next;
}

export function setCoverPhoto(
  photos: readonly SellPhoto[],
  key: string,
): SellPhoto[] {
  const index = photos.findIndex((photo) => photo.key === key);
  return index <= 0 ? [...photos] : movePhoto(photos, index, 0);
}

export function markPhotoReady(
  photos: readonly SellPhoto[],
  key: string,
  uri: string,
): SellPhoto[] {
  return updatePhoto(photos, key, { uri, status: "ready", error: null });
}

export function markPhotoUnreadable(
  photos: readonly SellPhoto[],
  key: string,
  message: string,
): SellPhoto[] {
  return updatePhoto(photos, key, { status: "unreadable", error: message });
}

export function markPhotoUploading(
  photos: readonly SellPhoto[],
  key: string,
): SellPhoto[] {
  return updatePhoto(photos, key, { status: "uploading", error: null });
}

export function markPhotoUploaded(
  photos: readonly SellPhoto[],
  key: string,
  remoteUrl: string,
): SellPhoto[] {
  return updatePhoto(photos, key, {
    status: "uploaded",
    remoteUrl,
    error: null,
  });
}

export function markPhotoFailed(
  photos: readonly SellPhoto[],
  key: string,
  message: string,
): SellPhoto[] {
  return updatePhoto(photos, key, { status: "failed", error: message });
}

export function nextPhotoToUpload(
  photos: readonly SellPhoto[],
): SellPhoto | null {
  return (
    photos.find(
      (photo) =>
        photo.remoteUrl === null &&
        (photo.status === "ready" ||
          photo.status === "failed" ||
          photo.status === "uploading"),
    ) ?? null
  );
}

export function blockingPhoto(photos: readonly SellPhoto[]): SellPhoto | null {
  return (
    photos.find(
      (photo) => photo.status === "preparing" || photo.status === "unreadable",
    ) ?? null
  );
}

export function uploadCounts(photos: readonly SellPhoto[]): {
  done: number;
  total: number;
} {
  return {
    done: photos.filter((photo) => photo.remoteUrl !== null).length,
    total: photos.length,
  };
}

export function toImageInputs(
  photos: readonly SellPhoto[],
): ListingImageInput[] {
  return photos
    .flatMap((photo) =>
      photo.remoteUrl === null ? [] : [{ url: photo.remoteUrl, position: 0 }],
    )
    .map((image, position) => ({ ...image, position }));
}

export function newUploadUrls(photos: readonly SellPhoto[]): string[] {
  return photos.flatMap((photo) =>
    !photo.original && photo.remoteUrl !== null ? [photo.remoteUrl] : [],
  );
}

export function removedOriginalUrls(
  originalUrls: readonly string[],
  photos: readonly SellPhoto[],
): string[] {
  const kept = new Set(
    photos.flatMap((photo) => (photo.remoteUrl ? [photo.remoteUrl] : [])),
  );
  return originalUrls.filter((url) => !kept.has(url));
}

export function photosChanged(
  originalUrls: readonly string[],
  photos: readonly SellPhoto[],
): boolean {
  if (photos.length !== originalUrls.length) return true;
  return photos.some(
    (photo, index) =>
      photo.remoteUrl === null || photo.remoteUrl !== originalUrls[index],
  );
}

export function fitWithin(
  width: number,
  height: number,
  maxDimension: number = IMAGE_LIMITS.listing.maxDimension,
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

export function photoLabel(
  index: number,
  total: number,
  photo: SellPhoto,
): string {
  const parts = [`Photo ${index + 1} of ${total}`];
  if (index === 0) parts.push("main photo");
  if (photo.status === "uploading") parts.push("uploading");
  if (photo.status === "preparing") parts.push("preparing");
  if (photo.status === "failed") parts.push("upload failed");
  if (photo.status === "unreadable") parts.push("can't be read");
  return parts.join(", ");
}
