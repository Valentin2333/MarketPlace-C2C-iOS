import { useCallback, useEffect, useState } from "react";
import { useUpdateStatus } from "@/data";
import { appVersion } from "@/platform/app-info";
import { keyValueStorage } from "@/platform/storage";

export const UPDATE_BANNER_KEY = "marketplace.updateBannerDismissed";

export function useUpdateBanner(): { visible: boolean; dismiss(): void } {
  const status = useUpdateStatus();
  const [dismissed, setDismissed] = useState<string | null | undefined>(
    undefined,
  );

  useEffect(() => {
    let active = true;
    keyValueStorage
      .getItem(UPDATE_BANNER_KEY)
      .then((value) => {
        if (active) setDismissed(value);
      })
      .catch(() => {
        if (active) setDismissed(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const dismiss = useCallback(() => {
    setDismissed(appVersion);
    void keyValueStorage.setItem(UPDATE_BANNER_KEY, appVersion).catch(() => {
      return;
    });
  }, []);

  return {
    visible:
      status === "available" &&
      dismissed !== undefined &&
      dismissed !== appVersion,
    dismiss,
  };
}
