# 0005. Design tokens: one typed module, generated theme CSS

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-12-09 |
| Deciders | Tech lead |
| Related | [0004](0004-styling-uniwind-vs-nativewind.md), [accessibility-i18n.md](../architecture/accessibility-i18n.md), [mobile-layers.md](../architecture/mobile-layers.md) |

## Context

- The web brand lives in CSS variables ([frontend.md](../discovery/frontend.md) §9.1–§9.4):
  - colours: dark default `#080c12` background, sky primary `#38bdf8`; light `#f4f8fb` background, `#0284c7` primary
  - spacing 4–64 px, radii 4/10/16/20/28/full, transitions 150/220/400 ms, Inter font
  - hard-coded colours outside the tokens (§9.3)
- Several light-mode pairs fail WCAG AA: primary `#0284c7` on the background is 3.84:1, and the faint, success and warning tokens also fail ([accessibility-i18n.md](../architecture/accessibility-i18n.md)).
- Tokens are needed in two forms: class-based styles ([0004](0004-styling-uniwind-vs-nativewind.md)), and raw JS values for Reanimated, the navigation theme, the status bar and native props.
- The HIG says to use the system font for Dynamic Type, and Liquid Glass belongs on navigation and controls, not content ([apple-policy-and-hig.md](../research/apple-policy-and-hig.md) §6).

## Options considered

| | A. `tokens.ts` → generated CSS (chosen) | B. CSS `@theme` is the source; JS reads CSS variables at runtime | C. Style Dictionary JSON → many outputs |
|---|---|---|---|
| Type safety in JS | Full (`as const`) | Runtime strings | Generated `.d.ts` |
| Coupling to styling library | None; the library is swappable | Tied to the library's variable API | None |
| Extra tooling | One `tsx` script | None | New tool + config |
| Fit with ADR 0004 still Proposed | Good | Poor | Good, but overkill for one app |

## Decision

1. **Single source:** `apps/mobile/src/theme/tokens.ts` (`as const`, semantic names).
2. **Generator:** `apps/mobile/scripts/build-tokens.ts`, run with `tsx`, writes `apps/mobile/src/theme/theme.generated.css`. The CSS holds the Tailwind 4 `@theme` block plus light/dark variable sets. The file is committed. CI runs the generator, then `git diff --exit-code`, so a stale file fails the build.
3. **JS consumers** (Reanimated, navigation theme, `StatusBar`, `GlassView` fallbacks) import `tokens.ts` directly and never parse CSS.

```mermaid
flowchart LR
    T["src/theme/tokens.ts<br>(source of truth)"] --> G["scripts/build-tokens.ts<br>(tsx)"]
    G --> C["src/theme/theme.generated.css<br>Tailwind 4 @theme + light/dark"]
    C --> UI["className styles<br>(ADR 0004 library)"]
    T --> JS["JS consumers<br>Reanimated · nav theme · StatusBar"]
    G -. "CI fails if stale" .-> C
```

| Group | Values |
|---|---|
| Colour (semantic, light + dark) | `bg`, `surface`, `elevated`, `glass`, `fill`, `skeleton`, `overlay`, `label`, `labelSecondary`, `labelTertiary`, `separator`, `border`, `brand`, `tint`, `onTint`, `tintMuted`, and `success` / `warning` / `danger` / `info` with `on*` and `*Muted`. Dark comes from web §9.2. Light uses the AA fixes: `tint` (text and button fill) `#0369a1`, `labelSecondary` `#4a5b6b`, success `#047857`, warning `#b45309`. `brand` sky `#38bdf8` (dark) and `#0284c7` (light) stays for large text, icons and accents. Names follow iOS (label, fill, separator, tint); see the rename table below |
| Type (iOS text styles, default size) | largeTitle 34, title1 28, title2 22, title3 20, headline 17 semibold, body 17, callout 16, subheadline 15, footnote 13, caption1 12, caption2 11. System font (SF Pro); web preview uses the `system-ui` stack |
| Spacing (4/8-pt) | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 |
| Radii | 4, 10, 16, 20, 28, full |
| Elevation | `sm`, `md`, `lg` (from web `--shadow-*`), as RN `boxShadow` strings |
| Motion | `fast` 150 ms, `base` 220 ms, `slow` 400 ms; spring presets (initial values tuned in the ADR 0004 spike); each has a Reduce Motion fallback (cross-fade or none) |
| Materials | Liquid Glass (`GlassView`) only on navigation and controls, gated on `isLiquidGlassAvailable()`; solid `surface` fallback on web and older iOS |

### Token renames (proposal → implementation, 2026-12-10)

The proposal used the web app's names. The design system (T3) renamed them to iOS semantic roles:

| Old name (proposal, web) | New name (`tokens.ts`) | Notes |
|---|---|---|
| `text` | `label` | iOS label naming |
| `textMuted` | `labelSecondary` | |
| `textFaint` | `labelTertiary` | Now AA text (4.5:1 on bg, surface, fill, glass, skeleton) |
| `surfaceSolid` | `surface` | Opaque card and field background |
| `surface` (translucent) | `glass` (bars, floating controls) / `fill` (wells, controls) | |
| — | `elevated`, `skeleton`, `overlay` | New: sheets and menus, loading blocks, scrims |
| `primary` | `tint` (text, links, prices, button fill) / `brand` (decoration, large text, icons) | `tint` takes the old `primaryText` value |
| `primaryText` | `tint` | |
| `onPrimary` | `onTint` | |
| — | `tintMuted` | Tinted button and chip background |
| `error` / `onError` | `danger` / `onDanger` | Plus `dangerMuted` |
| — | `info`, `onInfo`, `infoMuted`; `on*` and `*Muted` for success and warning | |
| `border` | `separator` (hairlines, decoration) / `border` (3:1 control outlines) | |
| `borderStrong` | `border` | |

## Consequences

**Positive**
- One edit changes iOS, web preview and JS-driven animation together. The AA fixes are applied once.
- Dynamic Type works because the text styles map to system sizes.

**Negative**
- iOS uses the system font instead of the web's Inter, a deliberate brand difference.
- The generated CSS must be regenerated on every token change. CI enforces it.

**Follow-ups**
- If ADR 0004 falls back to NativeWind 4, add a Tailwind v3 config target to the generator.
- Contrast numbers and replacements are owned by [accessibility-i18n.md](../architecture/accessibility-i18n.md).

## Links

- [frontend.md](../discovery/frontend.md) §9
- [apple-policy-and-hig.md](../research/apple-policy-and-hig.md) §6 (typography, color, materials, motion)
- https://developer.apple.com/design/human-interface-guidelines/typography (checked 2026-12-09)
- https://docs.expo.dev/versions/latest/sdk/glass-effect/ (checked 2026-12-09)
