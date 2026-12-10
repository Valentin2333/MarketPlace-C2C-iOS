# @marketplace/mobile

The MarketPlace iOS app and its web preview: Expo SDK 58, React Native 0.88, Expo Router (NativeTabs on iOS, a custom tab bar on web) and Uniwind + Tailwind 4 for styling.

Live web demo: https://marketplace-c2c-ios-mobile.vercel.app (Vercel Hobby project, root `apps/mobile`, settings in [`vercel.json`](vercel.json)). It uses the API at https://marketplace-c2c-ios.onrender.com, which sleeps when idle, so the first request can take about 30–60 s. The browser tab title is "MarketPlace" (`web.name` in `app.config.ts`); native development builds are named "MarketPlace (Dev)".

## Run it

```sh
pnpm install
pnpm --filter @marketplace/mobile web     # web preview on http://localhost:8081
pnpm --filter @marketplace/mobile start   # Metro for a development build (there is no Expo Go flow)
```

`start` serves a **development build** (`expo-dev-client`). Building one needs EAS (see below); on Windows, use `web` for day-to-day work.

| Script | What it does |
|---|---|
| `start` / `ios` / `web` | Expo dev server; `ios` also opens the iOS simulator (macOS only) |
| `tokens` | Regenerates `src/theme/theme.generated.css` from `src/theme/tokens.ts`. Run it after editing tokens and commit both files; CI fails if they drift |
| `typegen` | Writes `expo-env.d.ts`, typed routes (`.expo/types`) and `src/uniwind-types.d.ts`. All three are git-ignored |
| `typecheck` | `typegen`, then `tsc` for the native (`tsconfig.json`), web (`tsconfig.web.json`) and Node (`tsconfig.node.json`) configs |
| `test` | jest-expo (iOS preset) + React Native Testing Library: 536 tests in 53 suites on 2026-12-10 |
| `build` | `expo export -p web` into `dist/` |
| `lint` | Biome |

## Environment

`src/config/env.ts` validates every `EXPO_PUBLIC_*` variable with zod. Everything is optional for local work: unset values fall back to `localhost` defaults, and anything other than `local` must use `https:`/`wss:` URLs. Put local values in `apps/mobile/.env.local` (git-ignored). Metro inlines `EXPO_PUBLIC_*` into the bundle, so these must never hold secrets.

| Variable | Default | Notes |
|---|---|---|
| `EXPO_PUBLIC_APP_ENV` | `local` | `local` / `demo` / `staging` / `production` |
| `EXPO_PUBLIC_API_URL` | `http://localhost:4000` | Use your LAN IP on a device |
| `EXPO_PUBLIC_WS_URL` | `ws://localhost:4000/ws` | |
| `EXPO_PUBLIC_WEB_URL` | `http://localhost:8081` | Share links |
| `EXPO_PUBLIC_SENTRY_DSN` | unset | Sentry starts only when this is set **and** the build is not `__DEV__` |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | unset | Google sign-in. The web demo needs the web client ID, and the Google client must list the Vercel origin. Native sign-in needs an iOS client ID, which does not exist yet |
| `EXPO_PUBLIC_TURNSTILE_SITE_KEY` / `EXPO_PUBLIC_TURNSTILE_PAGE_URL` | unset | Test key: `1x00000000000000000000AA` |
| `EXPO_PUBLIC_APPLE_SIGN_IN` | `false` | `true` / `false`. Sign in with Apple is built but stays off until there is an Apple Developer account |
| `EXPO_PUBLIC_ANALYTICS` | `none` | `console` logs `track`/`screen` calls |

Build-time only (read by `app.config.ts` and EAS, never bundled):

- `APP_VARIANT`: `development` (default), `preview` or `production`; picks the name, bundle id and scheme. For `preview` and `production`, `app.config.ts` throws unless `EXPO_PUBLIC_APP_ENV` is `demo`, `staging` or `production`, so a release build can never point at http or localhost. It also throws while `EAS_PROJECT_ID` is still the all-zero placeholder.
- `EAS_PROJECT_ID` is a constant in `app.config.ts`, not an env var. After `eas init`, paste the project id there; it feeds `updates.url` (`https://u.expo.dev/<id>`) and `extra.eas.projectId`. `runtimeVersion` uses the `fingerprint` policy.
- Sentry: the `@sentry/react-native/expo` plugin is always in the config with only `url`, so the native fingerprint does not change with the Sentry settings. Organisation and project come from `SENTRY_ORG` and `SENTRY_PROJECT` at build time (the plugin falls back to them). The upload also needs `SENTRY_AUTH_TOKEN` (EAS secrets only); for a build without these three, set `SENTRY_DISABLE_AUTO_UPLOAD=true` so the upload step is skipped.

EAS profiles (`eas.json`, see environments.md §7): `base` pins Node and pnpm; `development` (device), `development-simulator`, `preview`, `preview-simulator` and `production`. `submit.production.ios.ascAppId` is a placeholder until the App Store Connect app exists.

Full matrix: [docs/architecture/environments.md](../../docs/architecture/environments.md).

## How the pieces fit

- **Routes** live in `app/` and follow [navigation-map.md](../../docs/product/navigation-map.md). `app/(tabs)/_layout.tsx` uses NativeTabs; `_layout.web.tsx` replaces it on web.
- **Styling and components:** `className` only, with tokens from `src/theme/tokens.ts` ([ADR 0005](../../docs/adr/0005-design-tokens.md)). Components, `QueryState` and usage rules are in [src/ui/README.md](src/ui/README.md); the gallery is at `/dev/gallery` outside production.
- **Icons:** `expo-symbols` draws SF Symbols on iOS. On web, `Icon.web.tsx` renders inline SVG paths from `src/ui/icons.web.paths.ts`, which `pnpm icons` (`scripts/build-web-icons.ts`) extracts from the Material Symbols font (Apache-2.0) for just the glyphs in `icons.ts`. The web build ships no icon font, so nothing blocks on a font download. Alternatives such as `lucide-react-native` would add `react-native-svg` (a native module) and JS weight for no gain on iOS.
- **Platform services** (`src/platform/*`): Sentry monitoring (no user identification), analytics (no-op unless configured), the refresh-token and session-snapshot stores (Keychain on iOS, `sessionStorage` on web), key-value storage (AsyncStorage / `localStorage`), connectivity (NetInfo on iOS, browser events on web), app state, the app version and the update and mailto links.
- **Jest and Uniwind:** `jest/uniwind.global-setup.ts` compiles `src/global.css` once per run with Uniwind's Metro transformer, and `jest/resolver.ts` swaps `react-native` for `uniwind/components` the way Uniwind's Metro resolver does, so tests see real resolved styles.

## Data wiring

`app/_layout.tsx` mounts `AppProviders` (`src/data/providers.tsx`), then `SessionProvider` and `SessionGate` from `@/features/session`. Features never create clients.

| Need | Use |
|---|---|
| Queries and mutations | Hooks from `@marketplace/api-client/query` (`useInfiniteListings`, `useToggleFavorite`, …). They read the one `ApiClient` from `ApiClientProvider`; `useApiClient()` gives it to you for anything else. Keys, freshness and invalidation: [data-flow-and-caching.md](../../docs/architecture/data-flow-and-caching.md). |
| Who is signed in, auth gating | `useSession()`, `useRequireAuth()`, `<SignedInOnly>`, `signOut()` from `@/features/session` ([README](src/features/session/README.md)). Pass `enabled: status === "signedIn"` to user-only queries. |
| `/config` and flags | `useAppConfig()`, `useFeatureFlags()` and `useUpdateStatus()` from `@/data`. Fetched after the cache restores, then on foreground once older than its 5 min staleTime (data-flow §4); falls back to `createDefaultConfig()` when it fails or 404s. |
| Cursor pagination | `useInfiniteListings(filters, usePaginationOptions())`; the same for `useUserListings`. |
| Realtime | Connected for you while signed in and foregrounded. `useRealtimeStatus()` → `{ status, degraded }` (turn polling on when `degraded`), `useNewListingsAvailable()`, `useSetRealtimeContext()` for the focused thread and mark-read callback. |
| Cold start | `useServerWaking()`; the root already shows "Starting the server, this can take up to a minute…" when a request to a possibly sleeping server is pending for 3 s. |

What `src/data` sets up once: the API client (`env.apiUrl`, the platform `tokenStore`, `X-App-Version`, a 60 s timeout until the server has answered within the last 10 min and 15 s after that, session-expired and ban callbacks wired to the session store); the `QueryClient` with `createQueryClientDefaults()` and `registerMutationDefaults`; NetInfo → `onlineManager` and AppState → `focusManager`; and the persisted cache (AsyncStorage on iOS, `localStorage` on web, key `mp-query-cache`, 24 h `maxAge`, buster `${appVersion}:${runtimeVersion}:${CACHE_SCHEMA_VERSION}`, where `runtimeVersion` comes from expo-updates, then the app config, else `dev`). Without a refresh token the restored cache drops favorites and paused mutations, so a shared web browser never shows the last user's data. Only successful `config`, `categories`, `listings.cities`, `favorites.ids` and the first page of the default feed are persisted; `auth.*`, messages, users, admin and listing details never are. Bump `CACHE_SCHEMA_VERSION` in `src/data/persistence.ts` when a persisted shape changes.

Tests: `src/data/testing.ts` has `createTestAppData()` (a real `AppData` over a fake `fetch` and in-memory stores); wrap with `AppDataContext` and `QueryClientProvider` as `src/features/session/session.test.tsx` does.

## Needs macOS, a device or EAS later

Status as of 2026-12-10: the app has never run on a real iPhone or a simulator (there is no Mac), and App Store, TestFlight and signing were deliberately not set up.

- Development, preview and production builds (`eas build`), `eas init` for the project id, and validating `eas.json` (needs an Expo account).
- Anything native: NativeTabs and Liquid Glass, large titles collapsing on scroll, the splash screen and icon, SF Symbols, Keychain storage on a device, Sentry's native SDK and source-map upload, `eas submit`.
- The Uniwind spike criteria that need a simulator (see [ADR 0004](../../docs/adr/0004-styling-uniwind-vs-nativewind.md)).
