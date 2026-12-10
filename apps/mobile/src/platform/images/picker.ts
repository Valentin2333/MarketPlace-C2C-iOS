import {
  type ImagePickerAsset,
  launchCameraAsync,
  launchImageLibraryAsync,
} from "expo-image-picker";
import { Platform } from "react-native";

export interface PickedAsset {
  uri: string;
  width: number;
  height: number;
  mimeType: string | null;
  fileSize: number | null;
  fileName: string | null;
}

export class CameraUnavailableError extends Error {
  constructor(message = "camera unavailable", options?: { cause?: unknown }) {
    super(message, options);
    this.name = "CameraUnavailableError";
  }
}

let cameraMissing = Platform.OS === "web";

export function isCameraAvailable(): boolean {
  return !cameraMissing;
}

export function markCameraUnavailable(): void {
  cameraMissing = true;
}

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

const UNAVAILABLE = /unavailable|not available|simulator/i;

export async function takePhoto(): Promise<PickedAsset | null> {
  if (cameraMissing) throw new CameraUnavailableError();
  let result: Awaited<ReturnType<typeof launchCameraAsync>>;
  try {
    result = await launchCameraAsync({
      mediaTypes: ["images"],
      quality: 1,
      exif: false,
    });
  } catch (error) {
    if (error instanceof Error && UNAVAILABLE.test(error.message)) {
      cameraMissing = true;
      throw new CameraUnavailableError(error.message, { cause: error });
    }
    throw error;
  }
  if (result.canceled) return null;
  const asset = result.assets[0];
  return asset ? toPicked(asset) : null;
}
