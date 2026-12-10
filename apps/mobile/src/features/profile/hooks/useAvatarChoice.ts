import { useCallback, useState } from "react";
import { avatarPicker, type PickedAvatar } from "@/platform/avatar-picker";
import { haptics } from "@/platform/haptics";
import { confirm, showActionMenu } from "@/ui";
import { profileCopy } from "../model/copy";

export function useAvatarChoice() {
  const [picked, setPicked] = useState<PickedAvatar | null>(null);

  const pickFrom = useCallback(async (source: "camera" | "library") => {
    if (source === "camera") {
      let access = await avatarPicker.cameraAccess();
      if (access === "undetermined") {
        const go = await confirm({
          title: "Allow camera access?",
          message: profileCopy.cameraPrimer,
          confirmLabel: "Continue",
          cancelLabel: "Not now",
        });
        if (!go) return;
        access = await avatarPicker.requestCameraAccess();
      }
      if (access !== "granted") {
        const open = await confirm({
          title: "Camera access is off",
          message: profileCopy.cameraDenied,
          confirmLabel: "Open Settings",
        });
        if (open) await avatarPicker.openSettings();
        return;
      }
    }
    const result = await avatarPicker.pick(source);
    if (result) {
      haptics.selection();
      setPicked(result);
    }
  }, []);

  const choose = useCallback(() => {
    if (!avatarPicker.cameraAvailable) {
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

  return { picked, choose, clear: () => setPicked(null) };
}
