import { describeApiError } from "@/data";
import { profileCopy } from "./copy";

export type ProfileErrorView = {
  offline: boolean;
  message: string;
};

const uploadMessages: Partial<Record<string, string>> = {
  payload_too_large: "That photo is too large. Choose a smaller one.",
  storage_full: "Photo storage is full right now. Please try again later.",
  validation: "That file isn't a supported image. Choose a JPG or PNG photo.",
};

export function profileErrorView(
  error: unknown,
  fallback: string = profileCopy.genericError,
): ProfileErrorView {
  const { kind, serverMessage } = describeApiError(error);
  if (kind === "network" || kind === "timeout") {
    return { offline: true, message: profileCopy.offlineAction };
  }
  return { offline: false, message: serverMessage ?? fallback };
}

export function uploadErrorView(error: unknown): ProfileErrorView {
  const { kind } = describeApiError(error);
  const message = uploadMessages[kind];
  if (message) return { offline: false, message };
  return profileErrorView(error, profileCopy.photoFailed);
}
