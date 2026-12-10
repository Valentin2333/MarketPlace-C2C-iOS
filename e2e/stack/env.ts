export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";
export const TURNSTILE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA";

export type TurnstileMode = "off" | "cloudflare-test";

export function turnstileMode(): TurnstileMode {
  return process.env.E2E_TURNSTILE === "cloudflare-test"
    ? "cloudflare-test"
    : "off";
}

export interface StackUrls {
  apiUrl: string;
  wsUrl: string;
  mobileUrl: string;
  webUrl: string;
  assetsUrl: string;
}

export interface StackInfo extends StackUrls {
  databaseUrl: string;
  mailboxFile: string;
  uploadsDir: string;
}

export const STACK_ENV_KEY = "E2E_STACK";

export function readStack(): StackInfo {
  const raw = process.env[STACK_ENV_KEY];
  if (!raw) {
    throw new Error(
      `${STACK_ENV_KEY} is not set. Run the tests with "pnpm e2e" so the global setup starts the stack.`,
    );
  }
  return JSON.parse(raw) as StackInfo;
}

const SYSTEM_ENV_KEYS = [
  "PATH",
  "Path",
  "PATHEXT",
  "SystemRoot",
  "SYSTEMROOT",
  "windir",
  "ComSpec",
  "TEMP",
  "TMP",
  "TMPDIR",
  "HOME",
  "USERPROFILE",
  "APPDATA",
  "LOCALAPPDATA",
  "LANG",
  "TZ",
] as const;

export function systemEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const key of SYSTEM_ENV_KEYS) {
    const value = process.env[key];
    if (value !== undefined) env[key] = value;
  }
  return env;
}

export function apiEnv(stack: StackInfo, port: number): NodeJS.ProcessEnv {
  const turnstile = turnstileMode();
  return {
    ...systemEnv(),
    NODE_ENV: "test",
    PORT: String(port),
    DATABASE_URL: stack.databaseUrl,
    FRONTEND_ORIGIN: stack.webUrl,
    CORS_ORIGINS: [stack.mobileUrl, stack.webUrl].join(","),
    EMAIL_LINK_BASE_URL: stack.mobileUrl,
    JWT_SECRET: "e2e-jwt-secret-only-used-by-the-local-test-stack",
    GMAIL_USER: "e2e@example.com",
    GMAIL_CLIENT_ID: "e2e",
    GMAIL_CLIENT_SECRET: "e2e",
    GMAIL_REFRESH_TOKEN: "e2e",
    R2_ACCOUNT_ID: "e2e",
    R2_ACCESS_KEY_ID: "e2e",
    R2_SECRET_ACCESS_KEY: "e2e",
    R2_BUCKET_NAME: "e2e-uploads",
    R2_PUBLIC_URL: `${stack.assetsUrl}/uploads`,
    GOOGLE_CLIENT_ID: "e2e-google-client-id",
    TURNSTILE_SECRET_KEY:
      turnstile === "cloudflare-test" ? TURNSTILE_TEST_SECRET_KEY : "",
    USER_BLOCKING_ENABLED: "true",
    MESSAGE_REPORTS_ENABLED: "true",
    BAN_ENFORCEMENT_ENABLED: "true",
    E2E_MAILBOX: stack.mailboxFile,
    E2E_UPLOADS_DIR: stack.uploadsDir,
  };
}

export function mobileBuildEnv(urls: StackUrls): Record<string, string> {
  const siteKey =
    turnstileMode() === "cloudflare-test" ? TURNSTILE_TEST_SITE_KEY : "";
  return {
    APP_VARIANT: "development",
    EXPO_PUBLIC_APP_ENV: "local",
    EXPO_PUBLIC_API_URL: urls.apiUrl,
    EXPO_PUBLIC_WS_URL: urls.wsUrl,
    EXPO_PUBLIC_WEB_URL: urls.mobileUrl,
    EXPO_PUBLIC_SENTRY_DSN: "",
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: "",
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: "",
    EXPO_PUBLIC_TURNSTILE_SITE_KEY: siteKey,
    EXPO_PUBLIC_TURNSTILE_PAGE_URL: "",
    EXPO_PUBLIC_APPLE_SIGN_IN: "false",
    EXPO_PUBLIC_ANALYTICS: "none",
  };
}

export function webBuildEnv(urls: StackUrls): Record<string, string> {
  const siteKey =
    turnstileMode() === "cloudflare-test" ? TURNSTILE_TEST_SITE_KEY : "";
  return {
    VITE_API_URL: urls.apiUrl,
    VITE_GOOGLE_CLIENT_ID: "",
    VITE_TURNSTILE_SITE_KEY: siteKey,
  };
}
