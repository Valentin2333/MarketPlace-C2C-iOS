import { keyValueStorage } from "@/platform/storage";
import { createDraftStore, createOrphanStore } from "../model/draft";

export const draftStore = createDraftStore(keyValueStorage);
export const orphanStore = createOrphanStore(keyValueStorage);

let keySeed = 0;

export function nextPhotoKey(): string {
  keySeed += 1;
  return `photo-${Date.now().toString(36)}-${keySeed}`;
}

export const CAMERA_PRIMER_KEY = "selling.cameraPrimerShown.v1";

export async function cameraPrimerShown(): Promise<boolean> {
  try {
    return (await keyValueStorage.getItem(CAMERA_PRIMER_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markCameraPrimerShown(): Promise<void> {
  try {
    await keyValueStorage.setItem(CAMERA_PRIMER_KEY, "1");
  } catch {
    return;
  }
}
