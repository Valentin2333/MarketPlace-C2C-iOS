# Test strategy

> Owner: QA agent (T5). Tools and versions: [ADR 0011](../adr/0011-testing-stack.md), [MIGRATION_PLAN.md §2](../../MIGRATION_PLAN.md#2-chosen-versions-checked-2026-12-09). There is no Mac, so E2E runs with Playwright against the Expo web export. Maestro flows are written now and run later on EAS.

## 1. The pyramid

| Layer | Tool | Lives in | Covers | Local | CI job |
|---|---|---|---|---|---|
| Shared + api-client unit | Vitest 5 | `packages/*/src/**/*.test.ts` | zod schemas, formatters (several locales), the token provider, single-flight refresh, error mapping, query keys | `pnpm turbo run test --filter=./packages/*` | `packages` |
| Mobile unit + component | jest-expo + RNTL 14 (`await render`) | `apps/mobile/src/**/*.test.tsx` | Design-system components in every state, feature hooks with a fake api-client, a11y queries by role + name (a missing label fails), env parsing, platform services | `pnpm --filter @marketplace/mobile test` | `mobile` |
| API integration | Vitest + Supertest on real Postgres 16 | `apps/api/tests/` | Every route: auth, ownership, validation, status codes, side effects (email via `vi.mock`) | `pnpm --filter @marketplace/api test:local` (embedded Postgres) | `backend` (Postgres service) |
| Contract | Vitest + strict zod from `@marketplace/shared` | `apps/api/tests/contract.test.ts` | Real responses parse with the **strict** shared schemas, so an unknown or renamed field fails ([api-contract.md](../architecture/api-contract.md) §4) | same as above | `backend` |
| E2E web | Playwright 1.65 + @axe-core/playwright | `e2e/tests/` | Journeys J1–J8 on the Expo web export at iPhone 15 size (light and dark), the web app, cross-client data, axe on every screen | `pnpm e2e` / `pnpm e2e:ui` | `e2e` (smoke) |
| E2E iOS | Maestro | `e2e/maestro/flows/` | The same core journeys on a simulator build: native tabs, sheets, keyboard, Keychain | later: EAS Workflows, `preview-simulator` | – |

Rule of thumb: logic goes down the pyramid. An E2E test proves the wiring of one journey; edge cases (E1–E11, every error kind) are unit or component tests.

`e2e/` supersedes the `apps/mobile/e2e-web/` and `apps/mobile/.maestro/` paths in ADR 0011: one package owns the stack for both clients.

## 2. The E2E harness (`e2e/`, `@marketplace/e2e`)

`pnpm e2e` runs Playwright. Its global setup (`e2e/stack/start.ts`) starts a throwaway stack:

1. **Ports:** API 4610, mobile web 4611, web app 4612, assets 4613. A busy port falls back to a free one. Override with `E2E_API_PORT` etc.
2. **Build:** `turbo run build` for `api`, `mobile` (`expo export -p web`) and `web`, with `EXPO_PUBLIC_API_URL` / `VITE_API_URL` pointing at the local API. Every `EXPO_PUBLIC_*` and `VITE_*` variable is set explicitly, so a developer's `.env.local` can't leak in. Turbo caches by env, so a second run takes about a second. `E2E_SKIP_BUILD=1` reuses `dist/`.
3. **Database:** embedded PostgreSQL 16 via `apps/api/scripts/embeddedPostgres.ts`, the same helper as `test:local`. Then `apps/api/dist/migrate.js`.
4. **Seed:** `e2e/fixtures/seed.ts` truncates every table and inserts deterministic data with raw SQL. Passwords are hashed with pgcrypto's bcrypt, which `bcryptjs` verifies. The IDs and names are in `e2e/fixtures/data.ts`, and tests import them from there:

   | Data | Value |
   |---|---|
   | Users | `demo@example.com` (Demo Buyer), `seller@example.com` (Maria Seller), `admin@example.com` (admin). Password `SEED_PASSWORD`. |
   | Categories | The 17 categories from the backend's `seedCategories.ts` |
   | Listings | 20 active (14 seller, 4 demo, 2 admin). Fixed UUIDs and timestamps. 0–3 placeholder images each, served as SVGs by the assets server. |
   | Activity | 3 demo favourites; one demo ↔ seller conversation (4 messages, the last one unread); 1 listing report; 1 user report |

5. **API:** `node --import e2e/stack/stubs/register.ts apps/api/dist/index.js`. It runs the built API with a minimal env: a test JWT secret, `NODE_ENV=test` (no rate limits), `CORS_ORIGINS` for both clients (BC-01), and the Turnstile secret unset, so verification is bypassed. A Node resolve hook swaps two modules for stubs, so `apps/api/src` is untouched:
   - `email/gmail.js`: emails go to `e2e/.stack/mailbox.jsonl` and are read with `helpers/mailbox.ts` (`waitForEmail`, `firstLink`).
   - `storage/r2.js`: uploads go to `e2e/.stack/uploads/` and are served by the assets server, so the upload pipeline runs end to end without R2.
6. **Static servers:** `apps/mobile/dist` and `apps/web/dist`, with an SPA fallback.

`E2E_TURNSTILE=cloudflare-test` switches every part to Cloudflare's test keys (`1x00…AA`). The widget then loads from the network, so this is for one dedicated test, not the default. `pnpm --filter @marketplace/e2e stack` starts the same stack without tests, for manual checks or Maestro against a local API.

**Projects:** `api` (no browser); `mobile-web-light` and `mobile-web-dark` (the iPhone 15 viewport, touch and DPR on Chromium, `colorScheme` light or dark); `web-app` (Desktop Chrome). The folder picks the project: `tests/api`, `tests/mobile`, `tests/web`, `tests/cross`.

**Fixtures** (`fixtures/test.ts`): `stack` (URLs), `api` (request context on the API), `baseURL` per app, `loginAs("demo")` (logs in through the API and injects the session before the first navigation: a refresh token in `sessionStorage` on mobile web, tokens in `localStorage` on the web app), and `checkA11y()`. Page objects live in `e2e/pages/`.

**Rules:** tests select by role and accessible name first, then visible text. Use a `testID` only as a last resort, and the feature agent adds it. A test that writes data either uses its own user, registered through the API, or restores what it changed. Tests are parallel, and the seed is reset once per run.

## 3. Per-journey E2E matrix

Each journey gets one spec per client folder. Mobile specs run in light and dark. Screen IDs come from [screen-inventory.md](../product/screen-inventory.md).

| Journey | Screens | Mobile web spec | Web / cross spec | Maestro |
|---|---|---|---|---|
| Smoke | shell, tabs, SYS-03, `/dev/gallery` | `tests/mobile/smoke.spec.ts` | `tests/web/smoke.spec.ts`, `tests/api/smoke.spec.ts` | – |
| J1 Find and contact a seller | SYS-01, BRW-01, BRW-02, BRW-03, BRW-04, BRW-05, BRW-06, AUT-01, INB-02 | `tests/mobile/j1-find-and-contact.spec.ts` | `tests/cross/chat-roundtrip.spec.ts` | `browse-favorite.yaml` (part) |
| J2 Sell an item | SEL-01, SEL-02, SEL-04, PRM-01 (native only), BRW-03 | `tests/mobile/j2-sell.spec.ts` | `tests/cross/listing-roundtrip.spec.ts` | later |
| J3 Manage my listings | SEL-01, SEL-03, BRW-03 (owner menu), delete alert | `tests/mobile/j3-manage-listings.spec.ts` | `tests/cross/listing-roundtrip.spec.ts` | later |
| J4 Favorites | BRW-01 heart, BRW-03, FAV-01 (guest and signed in) | `tests/mobile/j4-favorites.spec.ts` | `tests/cross/favorites-roundtrip.spec.ts` | `browse-favorite.yaml` |
| J5 Chat | INB-01, INB-02, unread badge, WS + polling fallback | `tests/mobile/j5-chat.spec.ts` | `tests/cross/chat-roundtrip.spec.ts` | later |
| J6a–c Sign up, verify, log in, reset | AUT-01 … AUT-06 (links from the mailbox) | `tests/mobile/j6-auth.spec.ts` | – | `login.yaml` |
| J6d–f Profile, log out, delete | PRO-01, PRO-02, PRO-03, PRO-06 | `tests/mobile/j6-account.spec.ts` | – | later |
| J7 Moderation | ADM-01, ADM-02, ADM-03, BRW-05 ban | `tests/mobile/j7-moderation.spec.ts` | `tests/cross/moderation-roundtrip.spec.ts` | – |
| J8 Report and block | RPT-01, RPT-02, RPT-03, PRO-04 | `tests/mobile/j8-report-block.spec.ts` | – | – |
| Info + system | INF-01 … INF-04, SYS-02, SYS-05 | `tests/mobile/info-and-system.spec.ts` | – | – |

Feature agents own their screens and add `testID`s only when a role or name can't be used. QA writes the specs once the screens are merged.

## 4. Accessibility

- Every mobile spec calls `checkA11y()` on each screen it reaches, in both color-scheme projects. It runs axe with WCAG 2.0/2.1/2.2 A and AA tags, attaches the full result to the report, and **fails on `serious` and `critical`** issues ([accessibility-i18n.md](../architecture/accessibility-i18n.md) §7). Exclude a rule only with a linked issue.
- Sheets and dialogs are scanned while open.
- Keyboard-only paths (Tab/Enter/Escape) for login, browse, favourite and send message go in the J1, J4 and J6 specs.
- A 200 % zoom pass (WCAG 1.4.4) on Browse and Listing detail goes in `info-and-system.spec.ts`.
- Contrast for tokens is checked statically by `apps/mobile/src/theme/contrast.test.ts`. axe catches what composition breaks.
- The web app is legacy and has no axe gate. Its specs only check behaviour.

## 5. Screenshots for Phase 4 (`docs/assets/screens/`)

- A separate Playwright project, `screens`, will be added in T9. It is opt-in (`pnpm e2e --project=screens`) and runs no assertions beyond "settled".
- It covers every screen in the inventory, at iPhone 15 (393×852 @3x), light and dark. Files are named `<screen-id>-<light|dark>.png`, e.g. `BRW-01-light.png`.
- To make them deterministic: the seeded data, a fixed clock (`page.clock.setFixedTime`), animations disabled (`reducedMotion: "reduce"`), placeholder images, and waiting for skeletons to go.
- The PNGs are committed. A diff in review is the visual check. Pixel-diff assertions are not used, because web fonts and antialiasing differ between machines.

## 6. Cross-client data tests (`tests/cross/`)

Both clients use the same local API and database, so an action in one shows up in the other:

- **Web → mobile:** the seller creates a listing in the web app. The mobile web Browse shows it after a refresh, or through `listing:new` over WS.
- **Mobile → web:** demo favourites a listing and sends a message in the mobile web preview. The web app's favourites and the seller's chat thread show them.
- **Realtime:** two browser contexts (mobile web as demo, web app as seller) exchange messages. Each bubble must arrive within 1 s ([performance.md](../architecture/performance.md) budget). This runs nightly, not in the PR smoke.
- **Moderation:** a report made on mobile shows up in the web admin panel, and a ban made on web shows SYS-02 on mobile at the next foreground.

These specs live in the `web-app` project. They open a second context with `browser.newContext({ ...devices["iPhone 15"], baseURL: stack.mobileUrl })`.

## 7. CI

| Job | Runs | Budget |
|---|---|---|
| `e2e` | `pnpm install`, Playwright Chromium (cached by version), `pnpm --filter @marketplace/e2e e2e:smoke` (`@smoke` tag) | ≤ 6 min. Uploads the HTML report on failure. |
| Nightly (later) | The full suite, the realtime budget and `screens` | – |
| EAS Workflows (later) | Maestro flows on `preview-simulator` | – |

Measured on Windows: the first run (cold builds) takes about 1.7 min. A cached run takes about 35 s, of which `initdb` and Postgres startup are about 15 s.

## 8. Maestro (`e2e/maestro/`)

See [e2e/maestro/README.md](../../e2e/maestro/README.md). The flows select by accessibility label, the same names the RNTL and Playwright tests use. So a missing label fails all three layers.
