import { useCallback, useState } from "react";
import { haptics } from "@/platform/haptics";
import {
  CameraUnavailableError,
  IMAGE_PROFILES,
  isCameraAvailable,
  type PickedAsset,
  pickFromLibrary,
  preparePhoto,
  takePhoto,
} from "@/platform/images";
import {
  cameraAccess,
  openAppSettings,
  requestCameraAccess,
} from "@/platform/permissions";
import { confirm, showActionMenu } from "@/ui";
import { type AvatarFile, toAvatarFile } from "../media/avatarFile";
import { avatarProblem } from "../model/avatar";
import { profileCopy } from "../model/copy";

export type ChosenAvatar = { uri: string; upload: AvatarFile };

const problemMessages = {
  tooLarge: profileCopy.photoTooLarge,
  unsupportedType: profileCopy.photoUnsupported,
} as const;

async function allowCamera(): Promise<boolean> {
  let access = await cameraAccess();
  if (access === "undetermined") {
    const go = await confirm({
      title: "Allow camera access?",
      message: profileCopy.cameraPrimer,
      confirmLabel: "Continue",
      cancelLabel: "Not now",
    });
    if (!go) return false;
    access = await requestCameraAccess();
  }
  if (access === "granted") return true;
  const open = await confirm({
    title: "Camera access is off",
    message: profileCopy.cameraDenied,
    confirmLabel: "Open Settings",
  });
  if (open) await openAppSettings();
  return false;
}

async function pickAsset(
  source: "camera" | "library",
): Promise<PickedAsset | null> {
  if (source === "library") return (await pickFromLibrary(1))[0] ?? null;
  if (!(await allowCamera())) return null;
  return takePhoto();
}

export function useAvatarChoice() {
  const [picked, setPicked] = useState<ChosenAvatar | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  const pickFrom = useCallback(async (source: "camera" | "library") => {
    setProblem(null);
    try {
      const asset = await pickAsset(source);
      if (!asset) return;
      setPreparing(true);
      const photo = await preparePhoto(asset, IMAGE_PROFILES.avatar);
      const upload = await toAvatarFile(photo);
      const issue = avatarProblem(upload);
      if (issue) {
        haptics.notify("error");
        setProblem(problemMessages[issue]);
        return;
      }
      haptics.selection();
      setPicked({ uri: photo.uri, upload });
    } catch (error) {
      haptics.notify("error");
      setProblem(
        error instanceof CameraUnavailableError
          ? profileCopy.cameraUnavailable
          : profileCopy.photoFailed,
      );
    } finally {
      setPreparing(false);
    }
  }, []);

  const choose = useCallback(() => {
    if (!isCameraAvailable()) {
      void pickFrom("library");
      return;
    }
    showActionMenu({
      title: profileCopy.photoSource,
      actions: [
        {
          key: "camera",
          label: profileCopy.takePhoto,
          onPress: () => void pickFrom("camera"),
        },
        {
          key: "library",
          label: profileCopy.choosePhoto,
          onPress: () => void pickFrom("library"),
        },
      ],
    });
  }, [pickFrom]);

  return { picked, problem, preparing, choose };
}
