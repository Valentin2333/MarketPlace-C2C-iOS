import {
  getCameraPermissionsAsync,
  type ImagePickerAsset,
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from "expo-image-picker";
import { Linking, Platform } from "react-native";
import type { PickedImage } from "../model/photos";

export type PickedAsset = PickedImage & { width: number; height: number };

export type CameraAccess = "granted" | "undetermined" | "denied" | "blocked";

export const cameraSupported = Platform.OS !== "web";

function toPicked(asset: ImagePickerAsset): PickedAsset {
  return {
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
    mimeType: asset.mimeType ?? null,
    fileSize: asset.fileSize ?? asset.file?.size ?? null,
    fileName: asset.fileName ?? asset.file?.name ?? null,
  };
}

export async function pickFromLibrary(limit: number): Promise<PickedAsset[]> {
  if (limit <= 0) return [];
  const result = await launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
    quality: 1,
    exif: false,
  });
  if (result.canceled) return [];
  return result.assets.slice(0, limit).map(toPicked);
}

export async function takePhoto(): Promise<PickedAsset | null> {
  const result = await launchCameraAsync({
    mediaTypes: ["images"],
    quality: 1,
    exif: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  return asset ? toPicked(asset) : null;
}

function accessOf(response: {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
}): CameraAccess {
  if (response.granted) return "granted";
  if (response.status === "undetermined") return "undetermined";
  return response.canAskAgain ? "denied" : "blocked";
}

export async function cameraAccess(): Promise<CameraAccess> {
  return accessOf(await getCameraPermissionsAsync());
}

export async function requestCameraAccess(): Promise<CameraAccess> {
  return accessOf(await requestCameraPermissionsAsync());
}

export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    return;
  }
}
