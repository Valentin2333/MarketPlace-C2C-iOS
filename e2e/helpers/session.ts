import type { APIRequestContext, BrowserContext } from "@playwright/test";
import { SEED_PASSWORD, type SeedUser } from "../fixtures/data.ts";

export type AppTarget = "mobile" | "web";

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; role: string };
}

export const MOBILE_REFRESH_TOKEN_KEY = "marketplace.refreshToken";
export const MOBILE_INSTALL_MARKER_KEY = "marketplace.installed";
export const WEB_ACCESS_TOKEN_KEY = "mp_access_token";
export const WEB_REFRESH_TOKEN_KEY = "mp_refresh_token";

export async function loginViaApi(
  api: APIRequestContext,
  user: Pick<SeedUser, "email">,
  password = SEED_PASSWORD,
): Promise<Session> {
  const response = await api.post("/auth/login", {
    data: { email: user.email, password },
  });
  if (!response.ok()) {
    throw new Error(
      `Login as ${user.email} failed: ${response.status()} ${await response.text()}`,
    );
  }
  return (await response.json()) as Session;
}

export async function installSession(
  context: BrowserContext,
  app: AppTarget,
  session: Session,
): Promise<void> {
  await context.addInitScript(
    ({ app, session, keys }) => {
      const marker = "e2e.sessionInstalled";
      if (window.sessionStorage.getItem(marker) === "1") return;
      window.sessionStorage.setItem(marker, "1");
      if (app === "mobile") {
        window.localStorage.setItem(keys.mobileInstalled, "1");
        window.sessionStorage.setItem(keys.mobileRefresh, session.refreshToken);
      } else {
        window.localStorage.setItem(keys.webAccess, session.accessToken);
        window.localStorage.setItem(keys.webRefresh, session.refreshToken);
      }
    },
    {
      app,
      session,
      keys: {
        mobileRefresh: MOBILE_REFRESH_TOKEN_KEY,
        mobileInstalled: MOBILE_INSTALL_MARKER_KEY,
        webAccess: WEB_ACCESS_TOKEN_KEY,
        webRefresh: WEB_REFRESH_TOKEN_KEY,
      },
    },
  );
}
