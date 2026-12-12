# MarketPlace C2C for iOS

The iOS version of [MarketPlace C2C](https://github.com/Valentin2333/MarketPlace-C2C), a consumer-to-consumer marketplace for buying and selling second-hand items. It is built with Expo and React Native, and the same code also runs in the browser as a web demo.

The app uses the same backend design as the original website and shares its database, so accounts, listings and messages are the same in both. The app reaches the database only through the API.

## Live demo

| | |
| --- | --- |
| iOS app (web demo) | https://marketplace-c2c-ios-mobile.vercel.app |
| API | https://marketplace-c2c-ios.onrender.com |
| Original website | https://marketplacec2c.netlify.app |
| Test email | `test@test.com` |
| Test password | `12345678` |

The test account works on both the web demo of the iOS app and the original website. The API runs on a free Render instance that sleeps when idle, so the first request after a pause can take up to a minute.

## Features

- **Browse and search:** a two-column listing grid with search, category chips, and filters for category, city, price and sort order.
- **Listings:** photo gallery, description, price, location and a seller card. Owners can edit or delete their listings, and anyone can share them.
- **Selling:** create and edit listings with up to five photos, compressed on the device before upload.
- **Favourites:** save listings with a heart and find them in their own tab.
- **Messaging:** real-time chat per listing over WebSocket, with unread counts and read receipts.
- **Accounts:** email sign-up with verification, password reset, profile editing with an avatar, and account deletion.
- **Safety and moderation:** report listings, users and messages; block and unblock users; an admin queue to review reports and ban or unban accounts.
- **iOS feel:** native tabs and navigation, SF Symbols, inset-grouped lists, sheets, haptics, swipeable toasts, and light and dark mode. Layouts adapt from small to large iPhone screens.

## Tech stack

| Area | Technology |
| --- | --- |
| iOS app | Expo SDK 58, React Native 0.88, expo-router, TanStack Query, Uniwind (Tailwind CSS) |
| API | Node.js 24, Express 5, WebSocket (`ws`), zod |
| Data and storage | PostgreSQL on Neon, Cloudflare R2 for images |
| Security | JWT with rotating refresh tokens, bcrypt, Cloudflare Turnstile |
| Tooling | pnpm workspaces, Turborepo, TypeScript (strict), Biome |
| Testing | Jest and React Native Testing Library, Vitest and Supertest, Playwright |
| Hosting | Vercel (web demo), Render (API) |

## Project structure

```
apps/mobile/   iOS app and its web demo (Expo)
apps/api/      Express API and WebSocket server
apps/web/      Copy of the original React website
packages/      Shared schemas and the typed API client
e2e/           Playwright end-to-end tests on a local stack
docs/          Architecture, decisions, runbooks and the technical documentation PDF
```

## Getting started

Requirements: Node.js 24 and pnpm.

```bash
pnpm install
```

**Try the app locally without any setup.** This starts a throwaway PostgreSQL database with test data, the API and the app:

```bash
pnpm --filter @marketplace/e2e stack
```

Open http://127.0.0.1:4611 and sign in as `demo@example.com` with the password `Marketplace-e2e-1`. Stop it with Ctrl+C; the data is discarded.

**Run against your own backend.** Create `apps/api/.env` and `apps/mobile/.env` as described in [apps/api/README.md](./apps/api/README.md) and [apps/mobile/README.md](./apps/mobile/README.md), then run each in its own terminal:

```bash
pnpm --filter @marketplace/api dev
pnpm --filter @marketplace/mobile web
```

## Testing

```bash
pnpm check                                  # lint, typecheck, unit tests and builds
pnpm --filter @marketplace/mobile test      # iOS app unit tests
pnpm --filter @marketplace/api test:local   # API integration tests on a throwaway database
pnpm e2e                                    # Playwright, light and dark, three phone widths
```

## Deployment

- **Web demo:** Vercel, from `apps/mobile`, as a static Expo web export. Build settings and security headers are in `apps/mobile/vercel.json`.
- **API:** Render, built from the repository root, with a health check at `/health`.
- **Database:** the original website's Neon PostgreSQL database, shared. Schema changes go through numbered migrations in `apps/api/migrations`.

Full settings are in [docs/runbooks/repository-and-deployments.md](./docs/runbooks/repository-and-deployments.md).

## Status

- Sign in with Apple and native Google sign-in on iPhone are built but switched off until the Apple and Google accounts are configured.
- The app has not yet been run on a physical iPhone or in the iOS Simulator, and it is not published to the App Store.
- Mark-as-sold and the item condition field from the original website are not ported yet.

## Documentation

- [Technical documentation (PDF)](./docs/pdf/MarketPlace-iOS-Technical-Documentation.pdf)
- [Architecture](./docs/architecture) and [decision records](./docs/adr)
- [Contributing](./CONTRIBUTING.md)
