import { IMAGE_LIMITS } from "@marketplace/shared";

const EXTENSIONS: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

export type AvatarProblem = "tooLarge" | "unsupportedType";

export function avatarExtension(mimeType: string): string | null {
  return EXTENSIONS[mimeType.trim().toLowerCase()] ?? null;
}

export function avatarFileName(mimeType: string): string {
  const extension =
    avatarExtension(mimeType) ?? IMAGE_LIMITS.avatar.outputExtension;
  return `avatar.${extension}`;
}

export function avatarProblem(file: {
  size: number | null;
  type: string;
}): AvatarProblem | null {
  if (avatarExtension(file.type) === null) return "unsupportedType";
  if (
    typeof file.size === "number" &&
    file.size > IMAGE_LIMITS.avatar.maxBytes
  ) {
    return "tooLarge";
  }
  return null;
}
