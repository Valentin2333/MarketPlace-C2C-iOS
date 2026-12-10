import { keyValueStorage } from "@/platform/storage";
import { createDraftStore } from "../model/draft";
import { createOrphanStore } from "../model/orphans";

export const draftStore = createDraftStore(keyValueStorage);
export const orphanStore = createOrphanStore(keyValueStorage);

export const LAUNCH_ID = `launch-${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 10)}`;

const flushedUsers = new Set<string>();

export function claimLaunchFlush(userId: string): boolean {
  if (flushedUsers.has(userId)) return false;
  flushedUsers.add(userId);
  return true;
}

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
