# MarketPlace C2C

> **This is a separate project.** [MarketPlace-C2C-iOS](https://github.com/Valentin2333/MarketPlace-C2C-iOS) is derived from [MarketPlace-C2C](https://github.com/Valentin2333/MarketPlace-C2C) at commit `81024de`, history included. It adds an iOS app (`apps/mobile`, Expo SDK 58) and carries its own copies of the web app and the API. The original repository and its live site are not changed by this project. The two projects share one database: this project's API uses the original website's Neon Postgres database. See [ADR 0019](./docs/adr/0019-separate-repository-and-projects.md) and [docs/runbooks/repository-and-deployments.md](./docs/runbooks/repository-and-deployments.md).

A consumer-to-consumer (C2C) listings platform where anyone can post ads to sell secondhand items - electronics, furniture, clothing, and more. Buyers browse listings by category, location and price, message sellers directly in real time, and manage their own account, listings and conversations.

**Live web demo of the iOS app** (deployed from this repository, `apps/mobile`): https://marketplace-c2c-ios-mobile.vercel.app
It talks to this repository's API on Render, https://marketplace-c2c-ios.onrender.com. The API runs on a free instance that sleeps, so the first request can take about 30–60 s.

**Live demo of the original MarketPlace-C2C website** (not deployed from this repository): https://marketplacec2c.netlify.app/
**Test email:** test@test.com
**Test password:** 12345678

This is a pnpm + Turborepo monorepo: the frontend lives in [`apps/web/`](./apps/web), the backend lives in [`apps/api/`](./apps/api). Both were originally built against Supabase, then migrated step by step to a fully custom Node/Express/Postgres backend — nothing in the running app talks to Supabase anymore.

---

## Features

- **Authentication** - Email/password registration and login with JWT access tokens and rotating refresh tokens, logout, and a full forgot-password/reset-password flow via email. Also **Sign in with Google** (Google Identity Services), which links to an existing account when the email matches.
- **User profiles** - Public profile pages and an editable own-profile view: display name, city, avatar upload, password reset, and permanent account deletion (cascades to everything owned).
- **Browse listings** - Full-text search, filtering (category/city/price), sorting, and infinite scroll with scroll-position restoration.
- **Live new-listing notice** - A small banner appears for anyone browsing (logged in or not) the moment someone else publishes a new listing, via WebSocket.
- **Listing detail page** - Full description, price, location, image gallery and a seller card.
- **Create, edit and delete listings** - Server-side ownership enforcement (owner or admin only).
- **Image upload** - Up to 5 images per listing, client-side compression before upload to Cloudflare R2, with a server-side total-storage cap.
- **Favorites / wishlist** - Heart any listing to save it, with a dedicated page and a navbar badge.
- **Messaging** - Real-time, per-listing conversations over a custom WebSocket server, with live unread counts and live read receipts.
- **Reporting listings and users** - Duplicate reports are blocked; reports show up live in the admin panel.
- **Admin panel** - User management (search, ban/unban) and live-updating reported-listings/reported-users review.
- **Ban gate** - Banned users see a dedicated suspended-account page instead of the app.
- **Bot check** - A Cloudflare Turnstile "check you're human" gate shows once per browser session on first load, and the login and registration forms each carry their own Turnstile widget. Every token is verified server-side (the gate before the app unlocks; a fresh token on each `/auth/login` and `/auth/register` request) so it can't be bypassed by skipping the frontend. Skipped automatically when the Turnstile keys aren't configured.
- **404 page and error boundaries** - Unmatched routes get a proper not-found page instead of silently redirecting; a render error in one page shows a contained "something went wrong" card (with a retry) instead of blanking the whole app.
- **Dark / light theme toggle**, **toast notifications**, loading spinners, a password visibility toggle, and info pages (FAQ, Terms, Privacy).

## iOS app (`apps/mobile`)

Status as of 2026-12-10. The same code runs as the iOS app and as the web demo above.

- **Built:** browse, search and filters; listing detail; favourites; selling with photos; inbox and live chat; profile and settings; email sign-in, sign-up and password reset; delete account.
- **Moderation:** report a listing, a user or a message; block and unblock from listing detail, a profile, a chat thread and a long-press in the inbox; a blocked-users list in Settings; an admin queue (under Profile) to dismiss reports and ban or unban users. Banned users see an "account suspended" screen.
- **Look and feel:** every tab shows the logo and "MarketPlace" in its header with the page name underneath. Toasts hide after 5 s or on a swipe. The chat box starts as one line and grows up to five lines; on the web, Enter sends and Shift+Enter adds a new line. The icon, splash and favicon use the website's cart logo.
- **Off or untested:** Sign in with Apple is built but off (`EXPO_PUBLIC_APPLE_SIGN_IN`) until there is an Apple Developer account. Native Google sign-in needs an iOS OAuth client ID; on the web demo it works once the Google client lists the Vercel origin. The app has never run on a real iPhone or a simulator. App Store, TestFlight and signing are deliberately not set up.
- **Not built:** mark-as-sold with buyer confirmation and the item condition field, which the website added after the copy. Seller reviews and ratings are out of scope by the owner's decision.
- **Tests (fresh runs, 2026-12-10):** 536 mobile unit tests in 53 suites (`pnpm --filter @marketplace/mobile test`). Playwright runs 99 end-to-end tests on a local stack (52 scenarios in 10 files; the 47 mobile scenarios run in light and dark), checking layouts at 320, 375 and 430 pt widths. A separate screenshot spec for the documentation runs only when `DOCS_SCREENS` is set.

## Tech stack

| Area | Frontend | Backend |
| --- | --- | --- |
| Language | TypeScript | TypeScript |
| Framework | React 19 | Express 5 |
| Build/run | Vite | tsx (dev), tsc (build) |
| Auth | Custom JWT-based context/hooks, Google Identity Services button | bcrypt password hashing, JWT + rotating refresh tokens, Google ID-token verification (`google-auth-library`) |
| Database | - | Postgres via `pg`, hosted on Neon |
| File storage | - | Cloudflare R2 (S3-compatible) |
| Email | - | Gmail API over HTTPS (OAuth2) — not SMTP, since Render's free tier blocks outbound SMTP ports |
| Realtime | Native `WebSocket` API, hand-rolled reconnect | `ws` (raw WebSocket server, no Socket.IO) |
| Testing | Vitest (unit tests for pure logic) | Vitest + Supertest (API integration tests) |
| Hosting | Original project: Netlify. This project: the iOS web demo on Vercel (the web-app copy is not deployed) | Original project: Render. This project: its own Render service, sharing the original's Neon database |

## Getting started

Setup, environment variables, available scripts, testing instructions, and deployment steps live in each folder's own README, since the two halves of this project have very different setups:

- **[`apps/web/README.md`](./apps/web/README.md)** - Vite dev server, `VITE_API_URL`, frontend unit tests, deployment.
- **[`apps/api/README.md`](./apps/api/README.md)** - Neon/R2/Gmail account setup, all backend env vars, migrations, backend integration tests, Render deployment.

Tooling, workflow and the commands that run everything from the repo root (`pnpm install`, `pnpm check`, `pnpm --filter @marketplace/api test:local`) are in **[CONTRIBUTING.md](./CONTRIBUTING.md)**.

If you're setting this up from scratch, do the backend first (the frontend needs `VITE_API_URL` pointing at a running backend to do anything useful).

## Project structure

```
apps/web/          React + Vite app - see apps/web/README.md
apps/api/          Express + Postgres API, WebSocket server - see apps/api/README.md
apps/mobile/       iOS app and its web demo (Expo) - see apps/mobile/README.md
packages/          Shared schemas and the typed API client
e2e/               Playwright end-to-end tests on a local stack
tooling/tsconfig/  Shared TypeScript configs
tooling/scripts/   Repository scripts (TypeScript, run with tsx)
docs/              Architecture, ADRs, runbooks
```

## Deployment

Status as of 2026-12-10. Nothing deploys to the original MarketPlace-C2C's Netlify site or Render service.

- **iOS web demo** on a Vercel Hobby project: https://marketplace-c2c-ios-mobile.vercel.app. Root directory `apps/mobile`, framework none, a static `expo export -p web` build. `apps/mobile/vercel.json` holds the build settings, the CSP and security headers, and the `/turnstile` page for the native Turnstile check.
- **API** on Render: https://marketplace-c2c-ios.onrender.com. Built from the repository root with `corepack enable && pnpm install --frozen-lockfile && pnpm turbo run build --filter=@marketplace/api`, started with `pnpm --filter @marketplace/api start`, health check `/health`, Node 24.14.0.
- **Database:** the original website's Neon Postgres database, shared. The apps reach it only through the API. This repository's migrations 0010–0014 follow the website's 0007–0009; the owner reviewed them and they are applied.
- **Not set up:** a deployment of the web-app copy, per-PR previews, a separate production environment, and anything for the App Store (EAS builds, TestFlight, signing). The iOS app has never run on a real iPhone or a simulator, because there is no Mac.
- Remotes, the relationship to the original, and every deployment setting: [docs/runbooks/repository-and-deployments.md](./docs/runbooks/repository-and-deployments.md).

Full details, including every environment variable each side needs, are in the respective READMEs above.

## Roadmap

- **Broader test coverage** - favorites, messages, uploads (needs R2 mocking), admin/reports routes, and the WebSocket broadcast layer.
- **Frontend component tests** - current frontend tests only cover pure logic, not rendered components or user interactions.
- **Realtime coverage gaps** - ban/unban doesn't push live to the banned user's own open session (they're blocked on their next auth check, not kicked out mid-session); ordinary listing edits (price changes, etc.) aren't pushed live to anyone already viewing that listing.
