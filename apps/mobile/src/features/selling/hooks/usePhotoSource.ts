import { useCallback, useEffect, useRef, useState } from "react";
import { subscribeToAppState } from "@/platform/app-state";
import { haptics } from "@/platform/haptics";
import {
  CameraUnavailableError,
  isCameraAvailable,
  pickFromLibrary,
  takePhoto,
} from "@/platform/images";
import {
  cameraAccess,
  openAppSettings,
  requestCameraAccess,
} from "@/platform/permissions";
import { showActionMenu, showToast } from "@/ui";
import { sellCopy } from "../model/copy";
import { MAX_PHOTOS, remainingSlots } from "../model/photos";
import { cameraPrimerShown, markCameraPrimerShown } from "./stores";
import type { PhotoList } from "./usePhotoList";

export interface PhotoSource {
  addPhotos: () => void;
  chooseFromLibrary: () => Promise<void>;
  primerOpen: boolean;
  continuePrimer: () => Promise<void>;
  dismissPrimer: () => void;
}

export function usePhotoSource(list: PhotoList): PhotoSource {
  const [primerOpen, setPrimerOpen] = useState(false);
  const awaitingSettings = useRef(false);
  const showSourceSheet = useRef<() => void>(() => undefined);

  const hasRoom = useCallback(() => {
    if (remainingSlots(list.read()) > 0) return true;
    haptics.notify("warning");
    showToast({ message: sellCopy.maxPhotos(MAX_PHOTOS), tone: "info" });
    return false;
  }, [list]);

  const chooseFromLibrary = useCallback(async () => {
    if (!hasRoom()) return;
    try {
      list.addAssets(await pickFromLibrary(remainingSlots(list.read())));
    } catch {
      haptics.notify("error");
      showToast({ message: sellCopy.photoUnreadable, tone: "danger" });
    }
  }, [hasRoom, list]);

  const showRestricted = useCallback(() => {
    haptics.notify("warning");
    showActionMenu({
      title: sellCopy.cameraPrimerTitle,
      message: sellCopy.cameraRestricted,
      cancelLabel: sellCopy.ok,
      actions: [
        {
          key: "library",
          label: sellCopy.chooseFromLibrary,
          onPress: () => {
            chooseFromLibrary();
          },
        },
      ],
    });
  }, [chooseFromLibrary]);

  const openCamera = useCallback(async () => {
    if (!hasRoom()) return;
    try {
      const asset = await takePhoto();
      if (asset) list.addAssets([asset]);
      else showSourceSheet.current();
    } catch (error) {
      if (error instanceof CameraUnavailableError) showRestricted();
      else showToast({ message: sellCopy.cameraRestricted, tone: "danger" });
    }
  }, [hasRoom, list, showRestricted]);

  const showDenied = useCallback(() => {
    haptics.notify("warning");
    showActionMenu({
      title: sellCopy.cameraPrimerTitle,
      message: sellCopy.cameraDenied,
      actions: [
        {
          key: "settings",
          label: sellCopy.openSettings,
          onPress: () => {
            awaitingSettings.current = true;
            openAppSettings();
          },
        },
        {
          key: "library",
          label: sellCopy.chooseFromLibrary,
          onPress: () => {
            chooseFromLibrary();
          },
        },
      ],
    });
  }, [chooseFromLibrary]);

  useEffect(
    () =>
      subscribeToAppState((state) => {
        if (state !== "active" || !awaitingSettings.current) return;
        awaitingSettings.current = false;
        cameraAccess()
          .then((access) => (access === "granted" ? openCamera() : undefined))
          .catch(() => undefined);
      }),
    [openCamera],
  );

  const afterRequest = useCallback(
    async (access: Awaited<ReturnType<typeof cameraAccess>>) => {
      if (access === "granted") await openCamera();
      else if (access === "restricted") showRestricted();
      else showDenied();
    },
    [openCamera, showDenied, showRestricted],
  );

  const startCamera = useCallback(async () => {
    let access = await cameraAccess();
    if (access === "undetermined") {
      if (!(await cameraPrimerShown())) {
        setPrimerOpen(true);
        return;
      }
      access = await requestCameraAccess();
    } else if (access === "denied") {
      access = await requestCameraAccess();
    }
    await afterRequest(access);
  }, [afterRequest]);

  const addPhotos = useCallback(() => {
    if (!hasRoom()) return;
    if (!isCameraAvailable()) {
      chooseFromLibrary();
      return;
    }
    showActionMenu({
      title: sellCopy.photoSourceTitle,
      actions: [
        {
          key: "camera",
          label: sellCopy.takePhoto,
          icon: "camera",
          onPress: () => {
            startCamera().catch(() => showDenied());
          },
        },
        {
          key: "library",
          label: sellCopy.chooseFromLibrary,
          icon: "photos",
          onPress: () => {
            chooseFromLibrary();
          },
        },
      ],
    });
  }, [chooseFromLibrary, hasRoom, showDenied, startCamera]);

  showSourceSheet.current = addPhotos;

  const continuePrimer = useCallback(async () => {
    setPrimerOpen(false);
    await markCameraPrimerShown();
    await afterRequest(await requestCameraAccess());
  }, [afterRequest]);

  const dismissPrimer = useCallback(() => {
    setPrimerOpen(false);
    markCameraPrimerShown();
    showSourceSheet.current();
  }, []);

  return {
    addPhotos,
    chooseFromLibrary,
    primerOpen,
    continuePrimer,
    dismissPrimer,
  };
}
