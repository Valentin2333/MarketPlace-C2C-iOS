import type { UploadFile } from "@marketplace/api-client";
import { IMAGE_LIMITS } from "@marketplace/shared";
import type { PreparedPhoto } from "@/platform/images";
import { avatarFileName } from "../model/avatar";

export type AvatarFile = {
  file: UploadFile;
  type: string;
  size: number | null;
};

export async function toAvatarFile(photo: PreparedPhoto): Promise<AvatarFile> {
  const response = await fetch(photo.uri);
  const blob = await response.blob();
  const type = blob.type || IMAGE_LIMITS.avatar.outputMimeType;
  return {
    file: new File([blob], avatarFileName(type), { type }),
    type,
    size: blob.size,
  };
}
