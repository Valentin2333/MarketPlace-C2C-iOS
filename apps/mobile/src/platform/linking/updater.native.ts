import { Linking } from "react-native";
import type { AppUpdater } from "./updater.types";

const APP_STORE_ID: string | null = null;

export const appUpdater: AppUpdater = {
  method: "store",
  run: async () => {
    if (APP_STORE_ID === null) return false;
    await Linking.openURL(`itms-apps://apps.apple.com/app/id${APP_STORE_ID}`);
    return true;
  },
};
