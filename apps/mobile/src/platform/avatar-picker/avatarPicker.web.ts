import * as ImagePicker from "expo-image-picker";
import type { AvatarPicker, PickedAvatar } from "./avatarPicker.types";

async function pick(): Promise<PickedAvatar | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.8,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
  return {
    uri: asset.uri,
    mimeType: asset.mimeType ?? blob.type ?? "image/jpeg",
    size: asset.fileSize ?? blob.size,
    file: blob,
  };
}

export const avatarPicker: AvatarPicker = {
  cameraAvailable: false,
  cameraAccess: async () => "blocked",
  requestCameraAccess: async () => "blocked",
  pick,
  openSettings: async () => undefined,
};
