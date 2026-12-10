import { Linking } from "react-native";

export { appUpdater } from "./updater";
export type { AppUpdater, UpdateMethod } from "./updater.types";

export async function openUrl(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
