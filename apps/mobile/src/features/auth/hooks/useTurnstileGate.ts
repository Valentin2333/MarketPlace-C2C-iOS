import { useCallback, useMemo, useState } from "react";
import { env } from "@/config/env";
import { useAppConfig } from "@/data";
import { resolveTurnstile, type TurnstileSettings } from "../model/turnstile";

export type TurnstileGate = TurnstileSettings & {
  token: string | null;
  resetSignal: number;
  waiting: boolean;
  unavailable: boolean;
  setToken(token: string | null): void;
  reset(): void;
};

export function useTurnstileGate(): TurnstileGate {
  const config = useAppConfig();
  const settings = useMemo(() => resolveTurnstile(config, env), [config]);
  const [token, setToken] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const reset = useCallback(() => {
    setToken(null);
    setResetSignal((current) => current + 1);
  }, []);

  return {
    ...settings,
    token,
    resetSignal,
    waiting: settings.required && settings.siteKey !== null && token === null,
    unavailable: settings.required && settings.siteKey === null,
    setToken,
    reset,
  };
}
