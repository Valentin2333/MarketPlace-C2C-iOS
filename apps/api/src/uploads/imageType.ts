import { fileTypeFromBuffer } from "file-type";
import { HttpError } from "../http/errors.js";

export interface ImageType {
  mime: string;
  ext: string;
}

const ALLOWED: Record<string, ImageType> = {
  "image/jpeg": { mime: "image/jpeg", ext: "jpg" },
  "image/png": { mime: "image/png", ext: "png" },
  "image/webp": { mime: "image/webp", ext: "webp" },
  "image/heic": { mime: "image/heic", ext: "heic" },
  "image/heif": { mime: "image/heif", ext: "heif" },
  "image/gif": { mime: "image/gif", ext: "gif" },
};

const DECLARED_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/heif": "image/heic",
  "image/heic-sequence": "image/heic",
  "image/heif-sequence": "image/heic",
};

function family(mime: string): string {
  const normalized = mime.trim().toLowerCase();
  return DECLARED_ALIASES[normalized] ?? normalized;
}

export const UNSUPPORTED_IMAGE_MESSAGE =
  "Only JPEG, PNG, WebP, HEIC and GIF images are allowed";

export function isDeclaredImageAllowed(declared: string): boolean {
  return family(declared) in ALLOWED;
}

export async function sniffImageType(
  buffer: Uint8Array,
  declared: string,
): Promise<ImageType> {
  const detected = await fileTypeFromBuffer(buffer);
  const allowed = detected ? ALLOWED[detected.mime] : undefined;
  if (!allowed) {
    throw new HttpError(415, UNSUPPORTED_IMAGE_MESSAGE, {
      code: "UNSUPPORTED_IMAGE_TYPE",
    });
  }
  if (family(declared) !== family(allowed.mime)) {
    throw new HttpError(415, "The file content does not match its type", {
      code: "IMAGE_TYPE_MISMATCH",
    });
  }
  return allowed;
}
