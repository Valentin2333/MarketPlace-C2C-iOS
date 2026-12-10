import {
  getCameraPermissionsAsync,
  requestCameraPermissionsAsync,
} from "expo-image-picker";
import { Linking } from "react-native";
import { isCameraAvailable } from "@/platform/images";

export type CameraAccess =
  | "granted"
  | "undetermined"
  | "denied"
  | "blocked"
  | "restricted";

export interface PermissionLike {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
}

export function cameraAccessOf(response: PermissionLike): CameraAccess {
  if (response.status === "restricted") return "restricted";
  if (response.granted) return "granted";
  if (response.status === "undetermined") return "undetermined";
  return response.canAskAgain ? "denied" : "blocked";
}

export async function cameraAccess(): Promise<CameraAccess> {
  if (!isCameraAvailable()) return "restricted";
  return cameraAccessOf(await getCameraPermissionsAsync());
}

export async function requestCameraAccess(): Promise<CameraAccess> {
  if (!isCameraAvailable()) return "restricted";
  return cameraAccessOf(await requestCameraPermissionsAsync());
}

export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    return;
  }
}
