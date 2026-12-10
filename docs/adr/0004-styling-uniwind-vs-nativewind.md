# 0004. Styling library: Uniwind vs NativeWind

| Field | Value |
|---|---|
| Status | **Accepted** (owner approved MIGRATION_PLAN D1–D14 on 2026-12-09), conditional on the Phase 1 Uniwind spike |
| Date | 2026-12-09 |
| Deciders | Tech lead + product owner |
| Related | [0005](0005-design-tokens.md), [accessibility-i18n.md](../architecture/accessibility-i18n.md), [performance.md](../architecture/performance.md) |

## Context

- The web app is styled with CSS Modules plus CSS custom properties ([frontend.md](../discovery/frontend.md) §9). There is no Tailwind today, so no web styling code is reused either way.
- The originally planned combination `nativewind 4.2.7` + `tailwindcss 4.3.5` + `react-native-css 3.0.7` **is not valid** ([stack-and-hosting.md](../research/stack-and-hosting.md) §0 B, §3):
  - NativeWind 4 needs Tailwind **v3**.
  - `react-native-css@3.0.7` pairs with nothing.
  - NativeWind 4.2.7 officially claims SDK 57 only.
- The app needs:
  - React Native 0.88 + Reanimated 4.7.1 + Worklets 0.13.0
  - dark and light mode that follows the system, with an in-app override
  - a web export through Metro (`expo export -p web`)
  - tokens shared with JS ([0005](0005-design-tokens.md))

## Options considered

| | (a) NativeWind 4.2.7 + `tailwindcss@3.4.19` | (b) NativeWind 5.0.0-rc.2 + `react-native-css@4.0.0-rc.1` | (c) Uniwind 1.14.1 + Tailwind 4 (recommended) | (d) `StyleSheet` + tokens (Unistyles 3.9.1 optional) |
|---|---|---|---|---|
| Tailwind | v3 (`v3-lts`) | v4 (peer `>4.1.11`) | v4 (peer `>=4`) | none |
| SDK 58 / RN 0.88 | Unofficial; open bugs #1875 (animation loops not cancelled), #1895 (leak), #1881 (warning) | Named target, but "not intended for production use" | Peer `react-native >=0.81`; RN 0.88 resolver bug #737 fixed in 1.13.0 | Native API; Unistyles needs RN 0.85+ / SDK 56+ and New Architecture |
| Release status | Stable line | Pre-release; exact pins | Stable, MIT (free tier) | Stable |
| Web | RNW (react-native-web 0.21 compatibility unconfirmed) | RNW | Docs list "Web (Vite + RNW)"; **Expo web via Metro unconfirmed** | RNW; Unistyles has first-class RNW |
| Token pipeline | Generate a v3 `tailwind.config` theme | Generate a v4 `@theme` | Generate a v4 `@theme` | Import `tokens.ts` directly |
| Main risk | Leaks; unofficial SDK | Pre-release churn | Metro web path | More verbose; no className speed |

Rejected outright: `react-native-css@3.0.7` with anything, and Tamagui (a different styling model; §3).

## Decision (proposed)

1. **Tokens first, regardless of library.** `tokens.ts` is the source of truth ([0005](0005-design-tokens.md)), and screens never hard-code colours or sizes.
2. **Recommend (c) Uniwind 1.14.1 + Tailwind 4**, after a time-boxed spike (2 working days) that must pass every exit criterion:

| # | Exit criterion | How checked |
|---|---|---|
| 1 | BRW-01 listing cards and the BRW-03 header styled with classes from the generated theme | EAS iOS simulator build + screenshot |
| 2 | A Reanimated 4.7.1 `entering`/layout animation on a styled view, mounted and unmounted 50 times with no leak or warning | Dev build + memory profile |
| 3 | Light/dark follows the system and the in-app override, with no flash on cold start | Simulator + web |
| 4 | **`expo export -p web` with `web.output: "single"` (Metro) renders the same screen correctly** | `npx expo serve` + Playwright screenshot |
| 5 | `tsc` (TS 6) clean, `biome ci` clean, and a jest-expo test renders a styled component | CI |
| 6 | JS bundle delta recorded against [performance.md](../architecture/performance.md) budgets | Expo Atlas |

3. **Fallback order:**
   - If Uniwind fails criterion 4 or 2, use **(a) NativeWind 4.2.7 + `tailwindcss@3.4.19`**: the token generator gains a v3 config target, and infinite `animate-*` classes are banned (#1875).
   - If both fail, use **(d)**.
   - (b) is reconsidered only when NativeWind 5 is stable.

## Consequences

**Positive**
- Class-based styling with Tailwind 4 matches the org web stack (Tailwind 4) and keeps screens short.
- The token-first rule makes the library swappable. Only generated files and class names change.

**Negative**
- Until the spike passes, the styling library is undecided, so screens can't be built at scale.
- Uniwind's paid Pro tier (C++ engine) is not used. The free tier's performance is measured, not assumed.

**Follow-ups**
- Owner approves (c), or picks a fallback, after the spike report.
- Record the spike result in this ADR and change Status to Accepted.

## Spike result (2026-12-09)

Run in Phase 1b on Windows (no macOS, simulator or Expo account), with uniwind 1.14.1, tailwindcss 4.3.5, Expo SDK 58.1.2, RN 0.88.2, jest-expo 58.0.16 and RNTL 14.1.1. **Uniwind stays the choice; no fallback was needed.** D1 stays conditional until the simulator criteria below run.

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | BRW-01 cards styled from the generated theme | **Partly passed.** The spike card was replaced by the design system: `ListingCard` and `ListingGrid` use only `className` with token classes (`bg-surface`, `bg-skeleton`, `text-label-secondary`, `rounded-lg`), shown in `/dev/gallery`. No simulator screenshot yet | `apps/mobile/src/ui/ListingCard.tsx`, `apps/mobile/src/ui/ListingGrid.tsx` |
| 2 | Reanimated 4.7.1 animation mounted 50 times, no leak | **Not run** (needs a dev build and a memory profile) | — |
| 3 | Light/dark follows the system; in-app override; no cold-start flash | **System switching passed** on both platforms. Native: a jest-expo test sends an `appearanceChanged` event through React Native's real `Appearance` module, and `Text` re-renders with the dark token colours, then the light ones again. Web: the exported CSS sets every `--color-*` variable under `prefers-color-scheme` (and `.light`/`.dark` for an override). The in-app override UI and cold-start flash are **not checked yet** | `apps/mobile/src/ui/Text.test.tsx` ("follows the dark appearance"), `dist/_expo/static/css/global-*.css` |
| 4 | `expo export -p web` (Metro, `output: "single"`) renders the screen | **Export passed.** The CSS bundle (about 28 kB) contains the token utilities, e.g. `.bg-surface{background-color:var(--color-surface)}`, plus the web tab bar's `backdrop-filter` rules behind `@supports`. **Visual check not run** (`npx expo serve` + Playwright) | `pnpm --filter @marketplace/mobile build` |
| 5 | `tsc` (TS 6), `biome ci`, a jest-expo test renders a styled component | **Passed.** `tsc` is clean for the native, web and Node configs; `Text.test.tsx` asserts resolved styles (`backgroundColor`, radius, padding, `color`, `fontSize`, `lineHeight`) in light and dark | `apps/mobile/src/ui/Text.test.tsx`; CI job "Mobile (typecheck · test · web export)" |
| 6 | Bundle delta recorded | **Recorded, web only.** Uniwind adds about 43 kB of source plus `culori` (about 167 kB of source) to the web entry chunk. Initial web JS (scripts in `index.html`) was about 385 kB gzip at the spike and is about 421 kB gzip with the design system (2026-12-10: inline SVG icons instead of the Material Symbols font, no Reanimated on web, gallery out of the `@/ui` barrel), under the 500 kB budget; the root layout chunk adds about 480 kB gzip, mostly `@sentry/react-native` and `zod` | `expo export --source-maps` |

What it took:

- `withUniwindConfig` wraps the Sentry Expo Metro config and must stay the outermost wrapper. The CSS entry is `src/global.css` and scans `app/` with `@source "../app"`.
- Tokens: `scripts/build-tokens.ts` generates `src/theme/theme.generated.css` from `tokens.ts` (an `@theme` block plus `@variant light`/`@variant dark` inside `@layer theme`). Biome needs `css.parser.tailwindDirectives`.
- Jest has no Uniwind preset. `jest/uniwind.global-setup.ts` compiles the CSS once with Uniwind's own Metro transformer (its JS worker is stubbed so only Uniwind's output is kept). `jest/resolver.ts` swaps `react-native` for `uniwind/components` the same way Uniwind's Metro resolver does. `NativeAppearance` is mocked in `jest/setup.ts` so the `Appearance` events work in tests.
- `uniwind-types.d.ts` and `expo-env.d.ts` are generated by the `typegen` script before `tsc` and are git-ignored.

Still open: criteria 1 (simulator screenshot), 2 and the rest of 3 on an EAS simulator build, and the visual half of 4 once the Playwright job exists.

## Links

- [stack-and-hosting.md](../research/stack-and-hosting.md) §0 B, §3
- https://docs.uniwind.dev/, https://docs.uniwind.dev/quickstart, https://github.com/uni-stack/uniwind/issues/737 (checked 2026-12-09)
- https://www.nativewind.dev/docs/getting-started/installation, https://www.nativewind.dev/v5/getting-started/installation (checked 2026-12-09)
- https://github.com/nativewind/nativewind/issues/1875, /1881, /1895 (checked 2026-12-09)
- https://www.unistyl.es/v3/start/getting-started (checked 2026-12-09)
