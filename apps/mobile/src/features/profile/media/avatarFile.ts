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
  const type = IMAGE_LIMITS.avatar.outputMimeType;
  return {
    file: { uri: photo.uri, name: avatarFileName(type), type },
    type,
    size: photo.size,
  };
}
