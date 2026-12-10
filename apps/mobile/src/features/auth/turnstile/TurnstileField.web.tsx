import { useEffect, useRef } from "react";
import { useColorSchemeName } from "@/theme";
import {
  TURNSTILE_HEIGHT,
  TURNSTILE_LABEL,
  type TurnstileFieldProps,
} from "./TurnstileField.types";

type TurnstileApi = {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      theme: "light" | "dark";
      size: "flexible";
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback": () => void;
    },
  ): string;
  remove(widgetId: string): void;
};

const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise: Promise<TurnstileApi> | null = null;

function turnstileApi(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile;
}

function loadScript(): Promise<TurnstileApi> {
  const ready = turnstileApi();
  if (ready) return Promise.resolve(ready);
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      const api = turnstileApi();
      if (api) resolve(api);
      else reject(new Error("Turnstile did not load"));
    };
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Turnstile did not load"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function TurnstileField({
  siteKey,
  resetSignal,
  onToken,
  onError,
}: TurnstileFieldProps) {
  const scheme = useColorSchemeName();
  const container = useRef<HTMLFieldSetElement>(null);
  const callbacks = useRef({ onToken, onError });
  callbacks.current = { onToken, onError };

  useEffect(() => {
    let cancelled = false;
    let widgetId: string | null = null;
    if (resetSignal < 0) return;
    loadScript()
      .then((api) => {
        if (cancelled || !container.current) return;
        widgetId = api.render(container.current, {
          sitekey: siteKey,
          theme: scheme,
          size: "flexible",
          callback: (token) => callbacks.current.onToken(token),
          "error-callback": () => {
            callbacks.current.onToken(null);
            callbacks.current.onError();
          },
          "expired-callback": () => callbacks.current.onToken(null),
        });
      })
      .catch(() => {
        if (!cancelled) callbacks.current.onError();
      });
    return () => {
      cancelled = true;
      if (widgetId) turnstileApi()?.remove(widgetId);
    };
  }, [siteKey, scheme, resetSignal]);

  return (
    <fieldset
      ref={container}
      data-testid="turnstile"
      aria-label={TURNSTILE_LABEL}
      style={{
        minHeight: TURNSTILE_HEIGHT,
        width: "100%",
        border: 0,
        margin: 0,
        padding: 0,
      }}
    />
  );
}
