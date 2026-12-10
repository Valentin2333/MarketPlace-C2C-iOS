import type { ConfigResponse } from "@marketplace/shared/planned";

export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

export type TurnstileSettings = {
  required: boolean;
  siteKey: string | null;
};

export type TurnstileEnv = {
  appEnv: "local" | "demo" | "staging" | "production";
  turnstileSiteKey?: string;
};

export function resolveTurnstile(
  config: Pick<ConfigResponse, "turnstile">,
  env: TurnstileEnv,
): TurnstileSettings {
  if (!config.turnstile.required) return { required: false, siteKey: null };
  const configured = config.turnstile.siteKey ?? env.turnstileSiteKey ?? null;
  const siteKey =
    configured ??
    (env.appEnv === "production" ? null : TURNSTILE_TEST_SITE_KEY);
  return { required: true, siteKey };
}

export function turnstilePageUrl(
  pageUrl: string | undefined,
  webUrl: string,
  siteKey: string,
  theme: "light" | "dark",
): string {
  const base = pageUrl ?? `${webUrl.replace(/\/+$/, "")}/turnstile.html`;
  const url = new URL(base);
  url.searchParams.set("sitekey", siteKey);
  url.searchParams.set("theme", theme);
  return url.toString();
}

export type TurnstileMessage =
  | { type: "success"; token: string }
  | { type: "error" }
  | { type: "expired" };

export function parseTurnstileMessage(raw: string): TurnstileMessage | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { type, token } = value as { type?: unknown; token?: unknown };
    if (type === "success" && typeof token === "string" && token !== "") {
      return { type, token };
    }
    if (type === "error" || type === "expired") return { type };
    return null;
  } catch {
    return null;
  }
}

export function isAllowedTurnstileNavigation(
  url: string,
  pageOrigin: string,
  appEnv: TurnstileEnv["appEnv"] = "production",
): boolean {
  if (url.startsWith("about:blank") || url.startsWith("about:srcdoc")) {
    return true;
  }
  try {
    const target = new URL(url);
    if (target.protocol === "http:" && appEnv !== "local") return false;
    return (
      target.origin === pageOrigin ||
      target.origin === "https://challenges.cloudflare.com"
    );
  } catch {
    return false;
  }
}

export function turnstileOriginWhitelist(
  appEnv: TurnstileEnv["appEnv"],
): string[] {
  return appEnv === "local"
    ? ["https://*", "http://*", "about:*"]
    : ["https://*", "about:*"];
}

export function isTrustedTurnstileMessage(
  url: string | undefined,
  pageOrigin: string,
): boolean {
  if (!url) return false;
  try {
    return new URL(url).origin === pageOrigin;
  } catch {
    return false;
  }
}

export function isAllowedTurnstilePage(
  pageUrl: string,
  appEnv: TurnstileEnv["appEnv"],
): boolean {
  try {
    const { protocol } = new URL(pageUrl);
    return (
      protocol === "https:" || (protocol === "http:" && appEnv === "local")
    );
  } catch {
    return false;
  }
}
