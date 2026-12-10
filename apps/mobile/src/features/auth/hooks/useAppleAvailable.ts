import { useEffect, useState } from "react";
import { env } from "@/config/env";
import { useFeatureFlags } from "@/data";
import { appleAuth } from "@/platform/apple-auth";

export function useAppleAvailable(): boolean {
  const { appleSignIn } = useFeatureFlags();
  const enabled = env.appleSignIn && appleSignIn && appleAuth.Button !== null;
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setAvailable(false);
      return;
    }
    let active = true;
    appleAuth
      .isAvailable()
      .then((value) => {
        if (active) setAvailable(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [enabled]);

  return enabled && available;
}
