import { useCallback, useMemo, useRef, useState } from "react";
import { haptics } from "@/platform/haptics";
import {
  IMAGE_PROFILES,
  type PickedAsset,
  preparePhoto,
} from "@/platform/images";
import { showToast } from "@/ui";
import { sellCopy } from "../model/copy";
import {
  addPickedPhotos,
  MAX_PHOTOS,
  markPhotoReady,
  markPhotoUnreadable,
  movePhoto,
  preparedPhotoError,
  removePhoto,
  type SellPhoto,
  setCoverPhoto,
  updatePhoto,
} from "../model/photos";
import { nextPhotoKey } from "./stores";

export interface PhotoList {
  photos: SellPhoto[];
  read: () => SellPhoto[];
  update: (fn: (photos: SellPhoto[]) => SellPhoto[]) => void;
  addAssets: (assets: readonly PickedAsset[]) => void;
  remove: (key: string) => void;
  setCover: (key: string) => void;
  move: (key: string, offset: -1 | 1) => void;
  patch: (key: string, patch: Partial<Omit<SellPhoto, "key">>) => void;
  waitForPreparation: () => Promise<void>;
}

export function usePhotoList(initial: () => SellPhoto[]): PhotoList {
  const [photos, setPhotos] = useState<SellPhoto[]>(initial);
  const ref = useRef(photos);
  const pending = useRef(new Map<string, Promise<void>>());

  const update = useCallback((fn: (current: SellPhoto[]) => SellPhoto[]) => {
    ref.current = fn(ref.current);
    setPhotos(ref.current);
  }, []);

  const read = useCallback(() => ref.current, []);

  const prepare = useCallback(
    (key: string, asset: PickedAsset) => {
      const task = preparePhoto(asset, IMAGE_PROFILES.listing)
        .then((prepared) => {
          const tooLarge = preparedPhotoError(prepared.size);
          if (tooLarge) {
            update((current) => markPhotoUnreadable(current, key, tooLarge));
            haptics.notify("error");
            showToast({ message: tooLarge, tone: "danger" });
            return;
          }
          update((current) => markPhotoReady(current, key, prepared.uri));
        })
        .catch(() => {
          update((current) =>
            markPhotoUnreadable(current, key, sellCopy.photoUnreadable),
          );
          haptics.notify("error");
        })
        .finally(() => {
          pending.current.delete(key);
        });
      pending.current.set(key, task);
    },
    [update],
  );

  const addAssets = useCallback(
    (assets: readonly PickedAsset[]) => {
      if (assets.length === 0) return;
      const result = addPickedPhotos(ref.current, assets, nextPhotoKey);
      update(() => result.photos);
      for (const entry of result.added) prepare(entry.photo.key, entry.image);
      const firstRejection = result.rejected[0];
      if (firstRejection) {
        haptics.notify("error");
        showToast({ message: firstRejection.reason, tone: "danger" });
      } else if (result.overflow > 0) {
        haptics.notify("warning");
        showToast({ message: sellCopy.maxPhotos(MAX_PHOTOS), tone: "info" });
      }
    },
    [prepare, update],
  );

  const remove = useCallback(
    (key: string) => {
      pending.current.delete(key);
      update((current) => removePhoto(current, key));
    },
    [update],
  );

  const setCover = useCallback(
    (key: string) => {
      haptics.selection();
      update((current) => setCoverPhoto(current, key));
    },
    [update],
  );

  const move = useCallback(
    (key: string, offset: -1 | 1) => {
      update((current) => {
        const index = current.findIndex((photo) => photo.key === key);
        return movePhoto(current, index, index + offset);
      });
    },
    [update],
  );

  const patch = useCallback(
    (key: string, value: Partial<Omit<SellPhoto, "key">>) => {
      update((current) => updatePhoto(current, key, value));
    },
    [update],
  );

  const waitForPreparation = useCallback(async () => {
    await Promise.all([...pending.current.values()]);
  }, []);

  return useMemo(
    () => ({
      photos,
      read,
      update,
      addAssets,
      remove,
      setCover,
      move,
      patch,
      waitForPreparation,
    }),
    [
      photos,
      read,
      update,
      addAssets,
      remove,
      setCover,
      move,
      patch,
      waitForPreparation,
    ],
  );
}
