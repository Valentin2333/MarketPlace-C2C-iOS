import * as ImagePicker from "expo-image-picker";
import { Linking } from "react-native";
import type {
  AvatarPicker,
  AvatarSource,
  CameraAccess,
  PickedAvatar,
} from "./avatarPicker.types";

const AVATAR_QUALITY = 0.8;

const options: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: true,
  aspect: [1, 1],
  quality: AVATAR_QUALITY,
  exif: false,
};

function toAccess(
  response:
    | ImagePicker.PermissionResponse
    | ImagePicker.CameraPermissionResponse,
): CameraAccess {
  if (response.granted) return "granted";
  if (response.status === "undetermined") return "undetermined";
  return response.canAskAgain ? "denied" : "blocked";
}

function extensionOf(mimeType: string): string {
  return mimeType === "image/png" ? "png" : "jpg";
}

async function pick(source: AvatarSource): Promise<PickedAvatar | null> {
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const mimeType = asset.mimeType ?? "image/jpeg";
  return {
    uri: asset.uri,
    mimeType,
    size: asset.fileSize ?? null,
    file: {
      uri: asset.uri,
      name: asset.fileName ?? `avatar.${extensionOf(mimeType)}`,
      type: mimeType,
    },
  };
}

export const avatarPicker: AvatarPicker = {
  cameraAvailable: true,
  cameraAccess: async () =>
    toAccess(await ImagePicker.getCameraPermissionsAsync()),
  requestCameraAccess: async () =>
    toAccess(await ImagePicker.requestCameraPermissionsAsync()),
  pick,
  openSettings: () => Linking.openSettings(),
};
