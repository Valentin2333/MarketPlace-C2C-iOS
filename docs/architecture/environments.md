# Environments, configuration and release channels

> Four environments (local, demo, future staging, production), the full environment-variable matrix across api / web / mobile (§3), how secrets are stored, the shape of `app.config.ts`, versioning, `eas.json` profiles, update channels and the Vercel web preview.
> **What exists today (2026-12-10).** Only the demo runs, and it is smaller than the plan below:
> - **Web demo:** one Vercel Hobby project, root `apps/mobile`, https://marketplace-c2c-ios-mobile.vercel.app (config in `apps/mobile/vercel.json`, §9).
> - **API:** one Render free web service, https://marketplace-c2c-ios.onrender.com, built from the repository root ([runbook](../runbooks/repository-and-deployments.md) §6). It sleeps when idle, so the first request can take about 30–60 s.
> - **Database:** the original website's Neon Postgres database, shared by both apps and reached only through this API. Migrations 0010–0014 are reviewed by the owner and applied to it.
> - **Not set up:** per-PR Vercel previews, a second Vercel project for the web-app copy, a separate demo database, staging, production, EAS builds, TestFlight, signing and App Store submission (no Apple account, no Mac). The app has never run on a real iPhone or a simulator.
>
> Rows below marked **planned** describe the design from 2026-12-09. They stay as plans, not as a description of what runs.
> The original MarketPlace-C2C's Netlify site and Render API are never used or changed by this project. This project's **production hosting is TBD (owner decision)**.

## 1. Environments

| | Local | Demo (live; planned parts marked) | Staging (future) | Production (**TBD, owner decision**) |
|---|---|---|---|---|
| Purpose | Development | Public demo of the iOS app, its web preview and the web-app copy; reviewer test account | Pre-release checks if production gets real users | This project's future live marketplace, where a store build would point. Not set up |
| API | `http://localhost:4000` (`pnpm --filter @marketplace/api dev`) | Render free web service `https://marketplace-c2c-ios.onrender.com` | Render paid instance | TBD: this project's future production API host (owner decision) |
| Database | Local Postgres 16 (`?sslmode=disable`) or a Neon dev branch | The original website's Neon database, shared (scale-to-zero after 5 min, research §7) | Neon branch of production | TBD: its own production database, never the original's |
| Images | R2 dev/demo bucket (the API needs real `R2_*` at boot, data-and-tooling.md §5) | R2, as set in the Render service's `R2_*` variables | Own bucket | TBD: its own production bucket, never the original's |
| Email | Gmail API (mocked in tests) | Gmail API, separate OAuth client recommended (open question) | same as prod | TBD (owner decision) |
| Web client | Web preview `http://localhost:8081` (`expo start --web`); web app `http://localhost:5173` | Vercel `https://marketplace-c2c-ios-mobile.vercel.app`. Per-PR previews and a web-app copy deployment: planned, not set up | – | TBD: this project's future production domain (owner decision); also hosts the static `turnstile.html` (ADR 0015) |
| iOS build | `development` profile (dev client); Metro on the LAN IP | Planned: `preview` profile, EAS channel `preview`. No build exists yet | – | `production` profile, only after owner approval, a production host **and** an Apple Developer account |
| Data | Seeded by `seedCategories.ts` + `seedDemo.ts` (BC-18) | The live website's data, because the database is shared. The demo seed and reset scripts (BC-18) must not run against it; their guard refuses unless the host is in `DEMO_DATABASE_HOSTS` | Copy of production | Real users, once production exists |

```mermaid
flowchart LR
    subgraph LOCAL["Local"]
        LDEV["Dev build or simulator<br>Metro on LAN IP"]
        LWEB["Web preview<br>localhost:8081"]
        LAPI["API localhost:4000"]
        LDB[("Postgres 16<br>or Neon dev branch")]
    end
    subgraph DEMO["Demo, live"]
        DIOS["iOS preview build<br>planned, needs EAS"]
        DVER["Vercel web demo<br>marketplace-c2c-ios-mobile"]
        DWEB["Web-app copy<br>planned, not deployed"]
        DAPI["Render free<br>marketplace-c2c-ios"]
        DDB[("Neon database<br>shared with the website")]
        DR2[("R2 photo storage")]
    end
    subgraph PROD["Production, TBD (owner decision)"]
        PIOS["iOS App Store build<br>later, needs Apple account"]
        PWEB["Web app<br>domain TBD"]
        PAPI["API<br>host TBD"]
        PDB[("Production database<br>TBD")]
        PR2[("Production bucket<br>TBD")]
    end
    LDEV --> LAPI
    LWEB --> LAPI
    LAPI --> LDB
    DIOS --> DAPI
    DVER --> DAPI
    DWEB --> DAPI
    DAPI --> DDB
    DAPI --> DR2
    PIOS --> PAPI
    PWEB --> PAPI
    PAPI --> PDB
    PAPI --> PR2
```

## 2. Environment ↔ build mapping

| Environment | `APP_VARIANT` | EAS build profile | EAS Update channel / branch | `EXPO_PUBLIC_APP_ENV` | Bundle id (placeholder) | Name | Scheme |
|---|---|---|---|---|---|---|---|
| Local | `development` | `development`, `development-simulator` | `development` | `local` | `com.marketplacec2c.app.dev` | MarketPlace (Dev) | `marketplace-dev` |
| Demo (iOS) | `preview` | `preview`, `preview-simulator` | `preview` | `demo` | `com.marketplacec2c.app.preview` | MarketPlace (Preview) | `marketplace-preview` |
| Demo (web preview) | `preview` | – (Vercel runs `expo export -p web`) | – | `demo` | – | MarketPlace | – |
| Staging | reserved | – | – | `staging` | – | – | – |
| Production | `production` | `production` | `production` | `production` | `com.marketplacec2c.app` | MarketPlace | `marketplace` |

Distinct bundle ids let dev, preview and production builds sit side by side on one phone; distinct schemes keep deep links unambiguous between them.

## 3. Environment variable matrix

Legend: **NEW** = introduced by these plans (BC = backend change in [backend-changes.md](backend-changes.md) §5). "Secret" = must never appear in git, logs or a client bundle. "Production" = this project's future production, **TBD (owner decision)**; none of its values are the original MarketPlace-C2C's.

### 3.1 API (`apps/api`) — existing 17 (data-and-tooling.md §5)

| Variable | Local | Demo | Production | Where set | Secret |
|---|---|---|---|---|---|
| `DATABASE_URL` | local PG or Neon dev branch | the shared Neon database | this project's production database (TBD) | `apps/api/.env` / Render env | yes |
| `PORT` | `4000` | set by Render | set by Render | – | no |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | `https://marketplace-c2c-ios-mobile.vercel.app` | TBD: this project's future production domain (owner decision) | `.env` / Render | no |
| `JWT_SECRET` | random | own random, ≥ 32 bytes | own random, ≥ 32 bytes | `.env` / Render | yes |
| `GMAIL_USER` | dev sender | demo sender | prod sender | `.env` / Render | no |
| `GMAIL_CLIENT_ID` | | | | `.env` / Render | no |
| `GMAIL_CLIENT_SECRET` | | | | `.env` / Render | yes |
| `GMAIL_REFRESH_TOKEN` | | | | `.env` / Render | yes |
| `GOOGLE_CLIENT_ID` | web client id | this project's new web client id | this project's web client id (never the original's) | `.env` / Render | no |
| `TURNSTILE_SECRET_KEY` | Cloudflare test secret `1x0000000000000000000000000000000AA` or unset | Cloudflare test secret (always passes, see §9) | real secret | `.env` / Render | yes (real one) |
| `R2_ACCOUNT_ID` | | | | `.env` / Render | no (keep private) |
| `R2_ACCESS_KEY_ID` | | demo-bucket-scoped token | prod token | `.env` / Render | yes |
| `R2_SECRET_ACCESS_KEY` | | demo-bucket-scoped token | prod token | `.env` / Render | yes |
| `R2_BUCKET_NAME` | dev bucket | demo bucket | prod bucket | `.env` / Render | no |
| `R2_PUBLIC_URL` | dev public URL | demo public URL | prod public URL | `.env` / Render | no |
| `R2_STORAGE_LIMIT_GB` | `1` | `0.5` (see note) | unset (9.5) | `.env` / Render | no |
| `NODE_ENV` | unset | unset | unset | – (only `test` changes behaviour) | no |

Note on `R2_STORAGE_LIMIT_GB`: R2's 10 GB free storage is, as far as we know, **per Cloudflare account** (verify). A demo bucket in the same Cloudflare account as the original MarketPlace-C2C bucket shares it with that bucket's 9.5 GB cap, so keep the demo cap small or use a separate Cloudflare account.

### 3.2 API — NEW (backend-changes.md §5)

| Variable | BC | Local | Demo | Production | Secret |
|---|---|---|---|---|---|
| `CORS_ORIGINS` | 01, 03 | `http://localhost:5173,http://localhost:8081` | `https://marketplace-c2c-ios-mobile.vercel.app` (the web demo; add the web-app copy's origin if it is ever deployed) | TBD with the production domain (unset falls back to `FRONTEND_ORIGIN`) | no |
| `CORS_ORIGIN_REGEX` | 01, 03 | unset | unset (planned for per-PR previews: `^https://marketplace-c2c-ios-mobile-[a-z0-9-]+-<team-slug>\.vercel\.app$`) | unset | no |
| `EMAIL_LINK_BASE_URL` | 02 | `http://localhost:8081` | `https://marketplace-c2c-ios-mobile.vercel.app` | unset (`FRONTEND_ORIGIN`, the TBD production domain) | no |
| `WS_HEARTBEAT_MS` | 04 | `30000` | `30000` | `30000` | no |
| `GOOGLE_CLIENT_IDS` | 07 | web + iOS client ids | web + iOS | web + iOS | no |
| `TURNSTILE_ALLOWED_HOSTNAMES` | 08 | unset | unset (test keys) | TBD: this project's future production web domain (owner decision); the web app and the native page both run there, ADR 0015 | no |
| `MIN_SUPPORTED_APP_VERSION` | 11 | `0.0.0` | `0.0.0` | `0.0.0` until the first store release | no |
| `LATEST_APP_VERSION` | 11 | = min | current preview version | current store version | no |
| `TURNSTILE_SITE_KEY` | 11 | test key `1x00000000000000000000AA` or unset | test key (pairs with the test secret) | real site key of this project's own new production widget (not the original's) | no (public; returned as `/config.turnstile.siteKey`) |
| `LOG_LEVEL` | 15 | `debug` | `info` | `info` | no |
| `IDEMPOTENCY_TTL_SECONDS` | 17 (**deferred**, roadmap) | – | – | – | no (only once BC-17 is built) |
| `DEMO_MODE` | 18 | `true` | not for the shared database | **never set** | no |
| `DEMO_USER_PASSWORD` | 18 | any | not for the shared database | **never set** | yes |
| `DEMO_DATABASE_HOSTS` | 18 | `localhost` | **do not set**: the Neon database is shared with the live website | **never set** (scripts refuse without it) | no |
| `BAN_ENFORCEMENT_ENABLED` | 19 | `true` | after approval | `false` until approved | no |
| `REFRESH_ROTATION_GRACE_SECONDS` | 21 | `10` | `10` | `10` | no |
| `USER_BLOCKING_ENABLED` | 22 | `true` | after approval + migration 0010 | `false` until approved; on before App Store submission | no |
| `MESSAGE_REPORTS_ENABLED` | 23 | `true` | after approval + migration 0011 | `false` until approved; on before App Store submission | no |
| `CONTENT_FILTER_ENABLED` | 24 | `false` | `false` | `false` | no |
| `CONTENT_FILTER_EXTRA_TERMS` | 24 | unset | unset | owner-maintained comma list (extends the repo-owned default list) | no |
| `APPLE_SIGN_IN_ENABLED` | 25 | `false` | `false` until an Apple account exists (+ migration 0012) | `false` until an Apple account exists | no |
| `APPLE_BUNDLE_IDS` | 25 | – | `com.marketplacec2c.app.preview` | `com.marketplacec2c.app` | no |
| `APPLE_TEAM_ID`, `APPLE_KEY_ID` | 25 | – | after enrolment | after enrolment | no |
| `APPLE_PRIVATE_KEY` | 25 | – | after enrolment | after enrolment | yes |
| `APPLE_CREDENTIALS_ENC_KEY` | 25 | – | own 32-byte key | own 32-byte key | yes |

### 3.3 Web (`apps/web`, the web-app copy) — variables unchanged (one additive static file, `public/turnstile.html`, needs no variable)

| Variable | Demo (planned second Vercel project, not deployed) | Production (TBD) | Where set | Secret |
|---|---|---|---|---|
| `VITE_API_URL` | `https://marketplace-c2c-ios.onrender.com` | this project's production API URL, TBD | Vercel env (demo); production host TBD | no |
| `VITE_GOOGLE_CLIENT_ID` | this project's new web client id | this project's web client id | same | no |
| `VITE_TURNSTILE_SITE_KEY` | test key `1x00000000000000000000AA` (pairs with the demo API's test secret) | site key of this project's own production widget | same | no |

### 3.4 Mobile — `EXPO_PUBLIC_*` (inlined into the JS bundle; never secret)

Metro inlines `process.env.EXPO_PUBLIC_*` at build time, so each value is readable by anyone with the app or the web preview. The app parses all of them once at startup with a zod schema (e.g. URLs must be `https:`/`wss:` unless `EXPO_PUBLIC_APP_ENV=local`).

**Turnstile site key (lead decision 7):** the client reads `GET /config` → `turnstile.required` and `turnstile.siteKey` (BC-11). `EXPO_PUBLIC_TURNSTILE_SITE_KEY` is only the fallback when `/config` fails or the server is older. **Feature visibility:** Sign in with Apple is a build-time flag (`EXPO_PUBLIC_APPLE_SIGN_IN`); push has no flag and stays fully hidden until it ships (Guideline 2.5.19).

| Variable | Local | Demo (iOS + web preview) | Production | Where set |
|---|---|---|---|---|
| `EXPO_PUBLIC_APP_ENV` | `local` | `demo` | `production` | `.env.local`, EAS env, Vercel env |
| `EXPO_PUBLIC_API_URL` | `http://<LAN-IP>:4000` | `https://marketplace-c2c-ios.onrender.com` | prod API URL | same |
| `EXPO_PUBLIC_WS_URL` | `ws://<LAN-IP>:4000/ws` | `wss://marketplace-c2c-ios.onrender.com/ws` | `wss://<prod-api>/ws` | same |
| `EXPO_PUBLIC_WEB_URL` (share links, "open on web") | `http://localhost:8081` | `https://marketplace-c2c-ios-mobile.vercel.app` | TBD: this project's future production domain (owner decision) | same |
| `EXPO_PUBLIC_SENTRY_DSN` | unset (Sentry off in dev) | demo DSN | prod DSN | same (a DSN is public by design) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | web client id | stable alias: web client id; **per-PR previews: unset** (button hidden) | web client id | same |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | iOS client id | iOS client id | iOS client id | EAS env |
| `EXPO_PUBLIC_TURNSTILE_SITE_KEY` (**fallback** only) | test key `1x00000000000000000000AA` | test key | real key | `.env.local`, EAS env, Vercel env |
| `EXPO_PUBLIC_TURNSTILE_PAGE_URL` (native WebView page) | `http://<LAN-IP>:8081/turnstile.html` | `https://marketplace-c2c-ios-mobile.vercel.app/turnstile.html` (demo only) | `https://<production web domain>/turnstile.html`, domain TBD: this project's future production domain (owner decision) (static file in `apps/web/public`, lead decision); the app passes the site key as `?sitekey=` ([ADR 0015](../adr/0015-turnstile-on-native.md)) | EAS env |
| `EXPO_PUBLIC_APPLE_SIGN_IN` | `false` | `false` everywhere until a paid Apple account exists (the feature is built but off) | `true` (on in **every** App Review build, lead decision 5) | EAS env, Vercel env |
| `EXPO_PUBLIC_ANALYTICS` | `console` | `none` | `none` until a provider is chosen | same |

> **Google sign-in (2026-12-10):** the app uses `expo-auth-session` rather than `@react-native-google-signin/google-signin`, so no `GOOGLE_IOS_URL_SCHEME` or Google config plugin is needed. It reads only `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (iOS) and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (web preview); the iOS client's redirect is its reversed client ID, handled by `ASWebAuthenticationSession`. Rationale in [auth.md](auth.md) §4.

### 3.5 Mobile — build-time, not public

Read by `app.config.ts`, `eas.json` or build tooling in Node; they reach the bundle only if someone copies them into `extra`, which is forbidden (values in `extra` are readable through `expo-constants`).

| Variable | Values | Where set | Secret |
|---|---|---|---|
| `APP_VARIANT` | `development` / `preview` / `production` | `eas.json` profile `env`; local shell; Vercel env (`preview`) | no |
| `SENTRY_AUTH_TOKEN` | Sentry org token (source-map upload) | EAS env, visibility **sensitive**; GitHub secret for the EAS Update upload step | yes |
| `SENTRY_ORG`, `SENTRY_PROJECT` | org and project slugs | EAS env / plugin config | no |
| `EAS_PROJECT_ID` | UUID from `eas init` | EAS env / committed constant | no |

### 3.6 CI only (GitHub Actions)

| Variable | Purpose | Secret |
|---|---|---|
| Today's API test block (`DATABASE_URL` … `GOOGLE_CLIENT_ID`, dummy values) | API job, unchanged | no (dummies) |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Planned: Playwright against protected Vercel previews (`x-vercel-protection-bypass`). Not set up | yes |
| `EXPO_TOKEN` (later) | Run `eas update` / `eas build` from CI | yes |
| `SENTRY_AUTH_TOKEN` (later) | `npx @sentry/expo-upload-sourcemaps dist` after `eas update` (research §11) | yes |

## 4. Secrets handling

| Store | Holds | Rules |
|---|---|---|
| Git | `.env.example` per app (`apps/api/.env.example`, `.env.test.example`, `apps/web/.env.example`, `apps/mobile/.env.example`) with dummy values | Real `.env*` ignored by the root `.gitignore`; secret scanning in CI ([security.md](security.md) §3) |
| Render env | API secrets per service | Demo and production are separate services (ideally separate workspaces) with **different** values for every secret. Neither shares a secret with the original MarketPlace-C2C service |
| Vercel env | `EXPO_PUBLIC_*` + `APP_VARIANT` for the web export; `VITE_*` for the web-app copy (§3.3) | Two projects. **Production** scope = stable alias (Google client id, real API URLs); **Preview** scope = per-PR builds (test Turnstile key, no Google). No server secrets in Vercel at all |
| EAS environment variables | `EXPO_PUBLIC_*` as plain text; `SENTRY_AUTH_TOKEN` as sensitive | Environments `development` / `preview` / `production` map to the build profiles (§7). No server secrets in EAS |
| GitHub Actions secrets | §3.6 | Never echo; scripts print rule names, not matched values |
| Password manager (owner) | Apple `.p8` key, Gmail OAuth client secret, Cloudflare and Neon admin logins | Two people with access once the team grows |

| Secret | Rotation | Effect on users |
|---|---|---|
| `JWT_SECRET` | New value in Render, redeploy | Access tokens fail with 401; clients refresh (refresh tokens are opaque DB rows, not signed with it), so users stay signed in |
| R2 keys | Create a new scoped token, deploy, revoke the old one | none |
| `GMAIL_REFRESH_TOKEN` | `pnpm --filter @marketplace/api run get-gmail-token` | Emails fail until replaced |
| `TURNSTILE_SECRET_KEY` | Rotate in the Cloudflare dashboard | none |
| `APPLE_PRIVATE_KEY` | Revoke and recreate in the Apple Developer portal | Apple sign-in fails until replaced |
| `APPLE_CREDENTIALS_ENC_KEY` | Needs re-encryption of stored Apple refresh tokens; plan a dual-key read before rotating | none if done in order |

## 5. `app.config.ts`

```ts
// apps/mobile/app.config.ts (shape; values are placeholders until the owner confirms them)
import type { ConfigContext, ExpoConfig } from "expo/config";
import { z } from "zod";

const Variant = z.enum(["development", "preview", "production"]);
const variant = Variant.parse(process.env.APP_VARIANT ?? "development");
const appleSignIn = process.env.EXPO_PUBLIC_APPLE_SIGN_IN === "true"; // build-time flag, lead decision 5
const easProjectId = process.env.EAS_PROJECT_ID ?? "<eas-project-id>";

const identity = {
  development: { name: "MarketPlace (Dev)", bundleIdentifier: "com.marketplacec2c.app.dev", scheme: "marketplace-dev" },
  preview: { name: "MarketPlace (Preview)", bundleIdentifier: "com.marketplacec2c.app.preview", scheme: "marketplace-preview" },
  production: { name: "MarketPlace", bundleIdentifier: "com.marketplacec2c.app", scheme: "marketplace" },
} as const;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: identity[variant].name,
  slug: "marketplace",
  version: "1.0.0", // marketing version (semver), bumped by hand per store release
  scheme: identity[variant].scheme,
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  ios: {
    bundleIdentifier: identity[variant].bundleIdentifier,
    supportsTablet: false, // iPhone-first; iPhone Duo screenshots required from April 2027 (apple-policy-and-hig.md §2)
    usesAppleSignIn: appleSignIn, // needs the capability on a paid account (ADR 0017)
    // associatedDomains: ["applinks:<web-domain>"], // Universal Links, roadmap R-02, paid account
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false, // HTTPS only
      NSCameraUsageDescription: "Take photos of an item you are selling.",
      NSPhotoLibraryUsageDescription: "Choose photos of an item you are selling.",
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults",
          NSPrivacyAccessedAPITypeReasons: ["CA92.1"],
        },
        // add the reasons Apple's upload e-mail reports (apple-policy-and-hig.md §3.1)
      ],
    },
  },
  web: { output: "single", bundler: "metro" }, // not the template's "server" (research §0 F)
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-localization",
    ["expo-image-picker", { photosPermission: "Choose photos of an item you are selling.", cameraPermission: "Take photos of an item you are selling." }],
    ["@sentry/react-native/expo", { url: "https://sentry.io/", organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT }],
    ...(appleSignIn ? ["expo-apple-authentication"] : []),
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  runtimeVersion: { policy: "fingerprint" }, // ADR 0016
  updates: { url: `https://u.expo.dev/${easProjectId}` },
  extra: { eas: { projectId: easProjectId } }, // nothing else goes in extra
});
```

| Item | Decision |
|---|---|
| Photo access | The system picker (PHPicker) needs no library permission; the purpose strings are still provided because the plugin adds the keys |
| Camera | Requested only when the user taps "Take photo" ([security.md](security.md) §2 PRIVACY-1) |
| Encryption export | `ITSAppUsesNonExemptEncryption: false`: the app only uses HTTPS/TLS from the OS |
| Purpose-string copy | Final wording comes from `docs/product/copy-and-tone.md` |

## 6. Versioning

| Field | Owner | Rule |
|---|---|---|
| `version` (CFBundleShortVersionString) | humans, in `app.config.ts` | semver; bump for every store release |
| `ios.buildNumber` | EAS | `cli.appVersionSource: "remote"` + `autoIncrement: true` on `production`; never edited by hand |
| `runtimeVersion` | EAS fingerprint | changes automatically when native code or native config changes ([ADR 0016](../adr/0016-eas-update-runtime-version-policy.md)) |
| `/config` `minSupportedAppVersion` / `latestAppVersion` | API env (BC-11) | below min → blocking "update required" screen; below latest → dismissible banner |
| Sentry release | derived | `com.marketplacec2c.app@<version>+<buildNumber>`, `dist` = build number ([observability.md](observability.md) §3) |

## 7. `eas.json`

```jsonc
// apps/mobile/eas.json
{
  "cli": { "version": ">= 28.2.0", "appVersionSource": "remote" },
  "build": {
    "base": { "node": "24.14.0", "pnpm": "12.28.0" },
    "development": {
      "extends": "base", "developmentClient": true, "distribution": "internal",
      "channel": "development", "environment": "development", "env": { "APP_VARIANT": "development" }
    },
    "development-simulator": { "extends": "development", "ios": { "simulator": true } },
    "preview": {
      "extends": "base", "distribution": "internal",
      "channel": "preview", "environment": "preview", "env": { "APP_VARIANT": "preview" }
    },
    "preview-simulator": { "extends": "preview", "ios": { "simulator": true } },
    "production": {
      "extends": "base", "autoIncrement": true,
      "channel": "production", "environment": "production", "env": { "APP_VARIANT": "production" }
    }
  },
  "submit": {
    "production": { "ios": { "ascAppId": "<set once the App Store Connect app exists>" } }
  }
}
```

| Profile | Use | Needs Apple account? |
|---|---|---|
| `development` | Dev client on a device | yes (device signing) |
| `development-simulator` | Dev client in the iOS Simulator (Mac) | no |
| `preview` | Internal distribution to testers' devices | yes (ad hoc) |
| `preview-simulator` | Maestro flows on EAS Workflows; reviewers with a Mac | no |
| `production` | App Store / TestFlight | yes; `eas submit` is documented only |

Every profile inherits `node` 24.14.0 and `pnpm` 12.28.0 from `base` because the EAS image defaults to Node 22.23.x / pnpm 11.28.x (research §0 I). EAS commands run from `apps/mobile` (research §4).

## 8. Channels, branches and promotion

Build profiles map 1:1 to channels, and each channel reads the branch with the same name.

| Rule | Why |
|---|---|
| Updates carry JS and assets only; native changes ship as a new build | The fingerprint changes, so old builds never receive an incompatible update |
| **Promote by commit, not by republishing** | Preview and production builds have different bundle ids (different fingerprints) and different `EXPO_PUBLIC_*` values (different API). A preview update can't run on production builds; publish the **same commit** again with `--environment production` |
| After every `eas update`, upload source maps | `npx @sentry/expo-upload-sourcemaps dist` (research §11) |
| Rollback | Republish the previous update group on the same branch, or `eas update:rollback` |

```mermaid
flowchart LR
    MAIN["commit on main"]
    UPV["eas update<br>branch preview<br>environment preview"]
    QA["QA on preview builds<br>Sentry release health"]
    UPP["eas update<br>branch production<br>environment production<br>same commit"]
    NATIVE["native change<br>fingerprint differs"]
    BUILD["eas build<br>preview then production"]
    STORE["App Store review<br>later"]
    MAIN --> UPV --> QA --> UPP
    MAIN --> NATIVE --> BUILD --> STORE
```

## 9. Vercel web demo

Live since the deploy-config PR: one Vercel **Hobby** project. Status as of 2026-12-10.

| Setting | Value |
|---|---|
| Project root directory | `apps/mobile` (pnpm workspace detected from the root lockfile; pnpm pinned by `packageManager`) |
| Framework | None (`"framework": null`) |
| Install / build / output | `npm install --global corepack@latest && corepack enable && pnpm install --frozen-lockfile` / `pnpm run build` (`expo export -p web`) / `dist` |
| `vercel.json` | `apps/mobile/vercel.json`: `cleanUrls`, a rewrite of every path except `/turnstile` to `/`, and the security headers from [security.md](security.md) §4 |
| `web.output` | `"single"` (§5) |
| URL | https://marketplace-c2c-ios-mobile.vercel.app, built from `main`, pointing at the Render API |
| `/turnstile` | Served as its own page with a strict CSP (`default-src 'none'`, a script hash, `frame-ancestors 'none'`). The page is only ever loaded top-level by the native WebView, posts the token only through `window.ReactNativeWebView`, and must never be framed by another site. The native field also accepts messages only from the page's own origin and allows `http://` pages only when `EXPO_PUBLIC_APP_ENV=local` |
| Plan | Hobby is non-commercial (research §8): fine for the demo, not for a production web build |
| Per-PR previews | **Planned, not set up.** The plan: same demo API, Turnstile **test** key, Google client id unset, Vercel Authentication on with a bypass secret for Playwright |

The **web-app copy** (`apps/web`) has no deployment. If one is added, it needs its own Vercel project with Root Directory `apps/web` (Vite, output `dist`), the values in §3.3 and its own SPA rewrite, because Vercel doesn't read `public/_redirects`.

| Integration | Consequence |
|---|---|
| Turnstile | Cloudflare's test keys work on any hostname, and adding `vercel.app` to a real widget would authorise every Vercel site (research §9). So per-PR previews, if they are set up, would use the test site key, which only passes against the **test secret**; with previews the demo API would need the test secret. Which key the live demo uses is set in the Vercel and Render dashboards, not in this repository |
| Google sign-in | Google's "Authorized JavaScript origins" take exact origins without wildcards (**unconfirmed**, README §7 Q5), so only the one demo URL can show the Google button. It works once the Google OAuth web client lists https://marketplace-c2c-ios-mobile.vercel.app as an origin |
| CORS and WS origin | The demo API allows the web demo via `CORS_ORIGINS`. Per-PR URLs would need an anchored `CORS_ORIGIN_REGEX` (BC-01, BC-03) |
| CSP | Strict CSP and `frame-ancestors 'none'` in `vercel.json`; the desktop "phone frame" is CSS around the app, never an iframe (details: [security.md](security.md) §4) |
