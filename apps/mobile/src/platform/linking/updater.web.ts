import type { AppUpdater } from "./updater.types";

export const appUpdater: AppUpdater = {
  method: "reload",
  run: async () => {
    window.location.reload();
    return true;
  },
};
