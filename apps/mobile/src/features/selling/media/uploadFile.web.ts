import type { UploadFile } from "@marketplace/api-client";
import { IMAGE_LIMITS } from "@marketplace/shared";

export const UPLOAD_FILE_NAME = `photo.${IMAGE_LIMITS.listing.outputExtension}`;

export async function toUploadFile(uri: string): Promise<UploadFile> {
  const response = await fetch(uri);
  const blob = await response.blob();
  const type = blob.type || IMAGE_LIMITS.listing.outputMimeType;
  return new File([blob], UPLOAD_FILE_NAME, { type });
}
