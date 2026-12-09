import { z } from "zod";

const optionalText = z.string().trim().min(1).optional();
const httpUrl = z.url({ protocol: /^https?$/ });
const wsUrl = z.url({ protocol: /^wss?$/ });

const schema = z
  .object({
    EXPO_PUBLIC_APP_ENV: z
      .enum(["local", "demo", "staging", "production"])
      .default("local"),
    EXPO_PUBLIC_API_URL: httpUrl.default("http://localhost:4000"),
    EXPO_PUBLIC_WS_URL: wsUrl.default("ws://localhost:4000/ws"),
    EXPO_PUBLIC_WEB_URL: httpUrl.default("http://localhost:8081"),
    EXPO_PUBLIC_SENTRY_DSN: httpUrl.optional(),
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: optionalText,
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: optionalText,
    EXPO_PUBLIC_TURNSTILE_SITE_KEY: optionalText,
    EXPO_PUBLIC_TURNSTILE_PAGE_URL: httpUrl.optional(),
    EXPO_PUBLIC_APPLE_SIGN_IN: z.enum(["true", "false"]).default("false"),
    EXPO_PUBLIC_ANALYTICS: z.enum(["none", "console"]).default("none"),
  })
  .superRefine((value, context) => {
    if (value.EXPO_PUBLIC_APP_ENV === "local") return;
    const secureOnly = [
      ["EXPO_PUBLIC_API_URL", value.EXPO_PUBLIC_API_URL, "https:"],
      ["EXPO_PUBLIC_WS_URL", value.EXPO_PUBLIC_WS_URL, "wss:"],
      ["EXPO_PUBLIC_WEB_URL", value.EXPO_PUBLIC_WEB_URL, "https:"],
      [
        "EXPO_PUBLIC_TURNSTILE_PAGE_URL",
        value.EXPO_PUBLIC_TURNSTILE_PAGE_URL,
        "https:",
      ],
    ] as const;
    for (const [name, url, protocol] of secureOnly) {
      if (url !== undefined && new URL(url).protocol !== protocol) {
        context.addIssue({
          code: "custom",
          path: [name],
          message: `${name} must use ${protocol} outside the local environment`,
        });
      }
    }
  })
  .transform((value) => ({
    appEnv: value.EXPO_PUBLIC_APP_ENV,
    apiUrl: value.EXPO_PUBLIC_API_URL,
    wsUrl: value.EXPO_PUBLIC_WS_URL,
    webUrl: value.EXPO_PUBLIC_WEB_URL,
    sentryDsn: value.EXPO_PUBLIC_SENTRY_DSN,
    googleWebClientId: value.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    googleIosClientId: value.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    turnstileSiteKey: value.EXPO_PUBLIC_TURNSTILE_SITE_KEY,
    turnstilePageUrl: value.EXPO_PUBLIC_TURNSTILE_PAGE_URL,
    appleSignIn: value.EXPO_PUBLIC_APPLE_SIGN_IN === "true",
    analytics: value.EXPO_PUBLIC_ANALYTICS,
  }));

export type Env = z.output<typeof schema>;
export type RawEnv = Partial<Record<keyof z.input<typeof schema>, string>>;

export function parseEnv(raw: RawEnv): Env {
  const present = Object.fromEntries(
    Object.entries(raw).filter(
      ([, value]) => value !== undefined && value.trim() !== "",
    ),
  );
  return schema.parse(present);
}

export const env = parseEnv({
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_WS_URL: process.env.EXPO_PUBLIC_WS_URL,
  EXPO_PUBLIC_WEB_URL: process.env.EXPO_PUBLIC_WEB_URL,
  EXPO_PUBLIC_SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN,
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  EXPO_PUBLIC_TURNSTILE_SITE_KEY: process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY,
  EXPO_PUBLIC_TURNSTILE_PAGE_URL: process.env.EXPO_PUBLIC_TURNSTILE_PAGE_URL,
  EXPO_PUBLIC_APPLE_SIGN_IN: process.env.EXPO_PUBLIC_APPLE_SIGN_IN,
  EXPO_PUBLIC_ANALYTICS: process.env.EXPO_PUBLIC_ANALYTICS,
});
