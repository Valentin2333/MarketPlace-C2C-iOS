export type AvatarSource = "camera" | "library";

export type PickedAvatarFile =
  | Blob
  | {
      uri: string;
      name: string;
      type: string;
    };

export type PickedAvatar = {
  uri: string;
  file: PickedAvatarFile;
  mimeType: string;
  size: number | null;
};

export type CameraAccess = "granted" | "undetermined" | "denied" | "blocked";

export interface AvatarPicker {
  cameraAvailable: boolean;
  cameraAccess(): Promise<CameraAccess>;
  requestCameraAccess(): Promise<CameraAccess>;
  pick(source: AvatarSource): Promise<PickedAvatar | null>;
  openSettings(): Promise<void>;
}
