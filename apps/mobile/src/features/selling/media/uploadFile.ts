import type { UploadFile } from "@marketplace/api-client";
import { IMAGE_LIMITS } from "@marketplace/shared";

export const UPLOAD_FILE_NAME = `photo.${IMAGE_LIMITS.listing.outputExtension}`;

export async function toUploadFile(uri: string): Promise<UploadFile> {
  return {
    uri,
    name: UPLOAD_FILE_NAME,
    type: IMAGE_LIMITS.listing.outputMimeType,
  };
}
