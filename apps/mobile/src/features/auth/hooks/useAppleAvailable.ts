import { useEffect, useState } from "react";
import { env } from "@/config/env";
import { useFeatureFlags } from "@/data";
import { appleAuth } from "@/platform/apple-auth";
import type { AppleAvailability } from "../model/social";

export function useAppleAvailable(): AppleAvailability {
  const { appleSignIn } = useFeatureFlags();
  const enabled = env.appleSignIn && appleSignIn && appleAuth.Button !== null;
  const [checked, setChecked] = useState<boolean | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    appleAuth
      .isAvailable()
      .catch(() => false)
      .then((value) => {
        if (active) setChecked(value);
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  if (!enabled) return { resolved: true, available: false };
  return { resolved: checked !== null, available: checked === true };
}
