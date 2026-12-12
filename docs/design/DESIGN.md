# MarketPlace redesign: design specification

Status: ready for implementation on `feat/redesign`. This file is the single source of truth for the redesign. The engineer changes token values and component styling to match it. The reviewer audits against it. Where this file and older docs disagree (`apps/mobile/src/ui/README.md`, `docs/pdf/src/04-design-system.md`), this file wins, and those docs are updated as part of the work (see section 9).

> **Owner decision, 2026-12-12: the original colour palette is kept.** The app and the website keep their original colours (sky-blue `tint` and `brand`, cool neutrals). The redesign is about placement, layout, spacing, buttons and an overall modern, clean look. Every colour value, the warm/persimmon/pine direction in sections 1 and 2, and the persimmon brand assets are superseded; see 2.0 and 8.5. Non-colour tokens (radii, spacing, shadow geometry, type scale, Manrope display type) still apply.

Scope: visuals only. Routes, behaviour, copy, testIDs and accessibility semantics stay as they are (section 9.2).

---

## 1. Direction

### 1.1 Statement: "Market square"

MarketPlace is the neighbourhood market for second-hand things in Bulgaria: a bike from Plovdiv, a table from Sofia. The redesign moves the app from a cool, sky-blue iOS template to a warm, grounded identity that feels like a well-run local market. The surfaces feel like linen. Actions are in deep pine teal. The brand has one confident persimmon accent. Typography is bold and friendly for prices and titles.

The identity lives in four places only: the colour of neutrals, the tint, the brand mark and the display type. Everything else behaves exactly like iOS: native tabs and stacks, inset-grouped lists, sheets, SF Symbols, the system text font for UI text, and Dynamic Type.

### 1.2 Personality

| Is | Is not |
|---|---|
| Warm, neighbourly, calm | Cute, childish, gamified |
| Trustworthy, plain-spoken | Corporate, cold, "fintech" |
| Photo-first, price-clear | Decorated, gradient-heavy |
| Native iOS in every gesture and control | A web page wearing an iPhone frame |

### 1.3 Principles

1. **The photo and the price lead.** On every listing surface, the photo is the largest element and the price is the strongest type. Nothing competes with them: no coloured prices and no decorative chrome on cards.
2. **Warmth comes from neutrals, not from loud colour.** Use linen backgrounds, warm greys and warm near-black text. Colour is reserved for actions (pine), the brand (persimmon) and status (green, amber, red, indigo).
3. **One accent per job.** Pine teal (`tint`) means "you can act here". Persimmon (`brand`) means "MarketPlace" and appears only in the brand mark. Red (`danger`) means destructive, an error, or a favourite. Never swap them.
4. **Native first.** If iOS has a control or a behaviour for it, use it and style only its colour. Customise shape only where this spec says so: capsule buttons, capsule search field, icon tiles in lists.
5. **Calm motion.** Motion confirms a touch (press, favourite, toast). It never decorates. Reduce Motion turns scale and slide into opacity.
6. **Accessible by construction.** Every colour pair below is AA-checked by `contrast.test.ts`. Targets are at least 44 pt. Dynamic Type is never broken.

### 1.4 Avoid

- Gradients, glows, neon, glassmorphism on content. Glass stays on bars and floating controls only.
- Coloured prices (green or teal). Prices are `label`.
- Persimmon as a button, link or text colour. It is not text-safe at body sizes.
- Purple or indigo as a primary colour. Indigo is `info` only.
- Emoji as icons, and any icon set other than SF Symbols (iOS) or the existing Material Symbols paths (web).
- Heavy 1 px `border`-token outlines on everything. Hairline `separator` on cards and chips. The `border` token is for inputs only.
- Auto-rotating carousels, parallax, staggered grid entrances.
- Uppercase anywhere except list section headers.

---

## 2. Colour

### 2.0 Original palette retained (owner decision, 2026-12-12)

The owner decided on 2026-12-12 to keep the original colours of the app and the website. `apps/mobile/src/theme/tokens.ts` keeps every colour value from `main` in both modes: the sky-blue `tint` (`#0369a1` light, `#38bdf8` dark) and `brand` (`#0284c7` / `#38bdf8`), and the original cool neutrals (`bg` `#f2f5f8` / `#080c12`, `surface` `#ffffff` / `#0f1923`, and so on). No colour role is added: `onBrand` was dropped, and the brand mark is `tint` with an `onTint` cart again. Shadows keep the original `rgba(8, 12, 18, …)` colour; only their offsets and blur follow 4.3. `contrast.test.ts` checks the original pairs, which all pass.

Sections 2.1 to 2.4 below are the warm palette that was proposed and **not adopted**. They are kept for the record only. Where any other section names a warm colour, persimmon, pine or linen, read it as the original role of the same name.


### 2.1 Palette

Role names are unchanged, so call sites keep working. One role is added: `onBrand` (justified in 2.2).

| Role | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#f6f3ee` | `#100e0c` | Screen background ("linen" / warm near-black). Also the header background. |
| `surface` | `#ffffff` | `#1b1916` | Cards, list sections, inputs, chat bubbles from the other person |
| `elevated` | `#ffffff` | `#24211d` | Sheets, dialogs, toasts, selected segment |
| `glass` | `rgba(255, 253, 250, 0.76)` | `rgba(27, 25, 22, 0.76)` | Web tab bar, heart button, floating pills |
| `fill` | `#ece6de` | `#2c2824` | Segmented track, pressed rows, composer input, neutral badge |
| `skeleton` | `#e8e1d8` | `#2a2622` | Skeletons, image placeholders |
| `overlay` | `rgba(28, 22, 16, 0.42)` | `rgba(0, 0, 0, 0.6)` | Scrim behind web sheets and dialogs |
| `label` | `#1c1814` | `#f5f0ea` | Primary text and prices |
| `labelSecondary` | `#5a5047` | `#bdb3a8` | Secondary text, placeholders, unselected tab |
| `labelTertiary` | `#685d53` | `#a69c91` | Chevrons, tertiary metadata |
| `separator` | `rgba(28, 24, 20, 0.12)` | `rgba(245, 240, 234, 0.13)` | Hairlines, card and chip outlines |
| `border` | `#8c8074` | `#7d7268` | Input boundaries (3:1 UI contrast) |
| `brand` | `#cf5427` | `#cf5427` | Brand mark background only (persimmon, the same in both modes) |
| `onBrand` (new) | `#ffffff` | `#ffffff` | Cart glyph on the brand mark |
| `tint` | `#0b6b61` | `#4fd1c0` | Actions, links, selection, focus ring (pine teal) |
| `onTint` | `#ffffff` | `#06201d` | Text and icons on `tint` |
| `tintMuted` | `#dcefeb` | `#0f302c` | Tinted buttons, chips, selected tab pill, avatars, icon tiles |
| `success` | `#2c7322` | `#86d672` | Success text and icons (leaf green, distinct from pine) |
| `onSuccess` | `#ffffff` | `#0c1f08` | |
| `successMuted` | `#e5f2df` | `#16291a` | |
| `warning` | `#9a5a06` | `#f4b84a` | Warnings, offline |
| `onWarning` | `#ffffff` | `#241703` | |
| `warningMuted` | `#fbefd9` | `#2e2311` | |
| `danger` | `#bb242c` | `#ff7b70` | Destructive, errors, filled heart, unread count |
| `onDanger` | `#ffffff` | `#2a0806` | |
| `dangerMuted` | `#fbe6e4` | `#3a1715` | |
| `info` | `#4a44c6` | `#a9b1ff` | Informational banners only |
| `onInfo` | `#ffffff` | `#11143a` | |
| `infoMuted` | `#ecebfa` | `#1f2042` | |

Derived uses (no new tokens):

- `navigationColors(scheme).card` becomes `palette.bg`, so headers blend with the screen (2.4).
- Splash background in `app.config.ts`: light `#f6f3ee`, dark `#100e0c`.
- `brand-mark.svg`: rect fill `#cf5427`, `rx="18"` (64 × 0.28), glyph `#ffffff`.

### 2.2 Why `onBrand` is added

Today the mark uses `tint` and `onTint`. The new mark is persimmon in both modes, and `onTint` is dark in dark mode (`#06201d`), which would put a near-black cart on persimmon. `onBrand` keeps the glyph white in both modes. It is a graphic, so the pair is held to 3:1: `onBrand` on `brand` is 4.24:1. Add `{ foreground: "onBrand", background: "brand", min: 3 }` to `contrastPairs`. `brand` remains decoration and large-text-only. It is never text.

### 2.3 Computed contrast (WCAG 2.x, translucent colours composited over `bg`, same maths as `contrast.ts`)

All 66 pairs in `contrastPairs` pass in both modes, and so does the new `onBrand`/`brand` pair (67 per mode). Key pairs:

| Pair | Light | Dark | Min |
|---|---|---|---|
| `label` on `bg` / `surface` / `elevated` | 15.94 / 17.65 / 17.65 | 17.00 / 15.48 / 14.15 | 4.5 |
| `labelSecondary` on `bg` / `surface` | 7.10 / 7.86 | 9.34 / 8.50 | 4.5 |
| `labelTertiary` on `bg` / `surface` / `skeleton` | 5.79 / 6.40 / 4.94 | 7.14 / 6.50 / 5.57 | 4.5 |
| `labelSecondary` on `fill` (placeholders in composer) | 6.34 | 7.09 | 4.5 |
| `tint` on `bg` / `surface` / `fill` | 5.77 / 6.38 / 5.15 | 10.29 / 9.37 / 7.81 | 4.5 |
| `tint` on `glass` (web tab bar label) | 6.16 | 9.61 | 4.5 |
| `onTint` on `tint` (filled button, my chat bubble) | 6.38 | 9.10 | 4.5 |
| `tint` on `tintMuted` (tinted button, chip, selected tab) | 5.35 | 7.58 | 4.5 |
| `success` on `surface` / `successMuted` | 5.86 / 5.05 | 9.92 / 8.69 | 4.5 |
| `warning` on `surface` / `warningMuted` | 5.47 / 4.81 | 9.86 / 8.65 | 4.5 |
| `danger` on `surface` / `dangerMuted` / `glass` / `skeleton` | 6.17 / 5.16 / 5.96 / 4.76 | 6.95 / 6.33 / 7.13 / 5.95 | 4.5 |
| `onDanger` on `danger` (badge, destructive button) | 6.17 | 7.32 | 4.5 |
| `info` on `infoMuted` | 6.08 | 7.76 | 4.5 |
| `border` on `bg` / `surface` / `elevated` / `fill` | 3.48 / 3.85 / 3.85 / 3.11 | 4.11 / 3.74 / 3.42 / 3.12 | 3 |
| `brand` on `bg` / `surface` / `elevated` | 3.83 / 4.24 / 4.24 | 4.54 / 4.13 / 3.78 | 3 |
| `onBrand` on `brand` | 4.24 | 4.24 | 3 |
| Focus ring `tint` against `bg` (non-text) | 5.77 | 10.29 | 3 |

The tightest pairs are `danger` on `skeleton` (light, 4.76) and `warning` on `warningMuted` (light, 4.81). Do not lighten `danger` or `warning`, and do not darken `skeleton` or `warningMuted`, without re-running the test.

### 2.4 Colour rules

- **Headers:** background `bg`, no shadow line (`headerShadowVisible: false` where options are set; otherwise via `navigationColors.card = bg`). The header and content read as one sheet of linen, as on iOS 26.
- **Prices:** `label`, always. This includes `MyListingRow` and the thread's listing header, which are `tint` today.
- **Selected state** is never colour alone. Selected chips show a check glyph. Selected tabs swap to the filled icon. The selected segment is raised.
- **The heart** is `danger` when favourited (`heart.fill`) and `label` when not.

---

## 3. Typography

### 3.1 Choice: Manrope for display, the system font for text

- **Display roles** (`largeTitle`, `title1`, `title2`, `title3`, every price, and the "MarketPlace" wordmark) use **Manrope** from `@expo-google-fonts/manrope`.
- **Text roles** (`headline` and everything smaller) stay on the **system font**: SF Pro on iOS and the existing `fontFamily.web` stack on web.

Why:

- Manrope has wide, open, friendly forms and very legible lining figures. "€180.00" in Manrope ExtraBold is the single most recognisable element of the new identity.
- Manrope covers basic Cyrillic, which Bulgarian titles need. Plus Jakarta Sans (Cyrillic-ext only), Bricolage Grotesque (Latin only), Kalam (Devanagari and Latin) and Atkinson Hyperlegible (Latin only) were ruled out for that reason.
- Keeping SF for UI text preserves the native iOS feel: buttons, rows, fields and body copy read exactly like system apps. SF also keeps its optical sizes and Bulgarian-localised Cyrillic forms. Only two font files need loading.

Weights to load (only these):

| Export | Used for |
|---|---|
| `Manrope_700Bold` | `title2`, `title3`, sheet titles, wordmark when a subtitle is shown |
| `Manrope_800ExtraBold` | `largeTitle`, `title1`, prices, wordmark alone |

`apps/mobile/src/ui/fonts.ts` becomes `{ Manrope_700Bold, Manrope_800ExtraBold }`. `useAppFonts` already gates the splash screen. Install with `npx expo install @expo-google-fonts/manrope` so the version matches SDK 58.

### 3.2 Type scale

`family`: D = Manrope, T = system. Tracking is letter-spacing in points and applies to display roles only, because SF tracks itself.

| Variant | Family | Size | Line height | Default weight | Tracking | Change from today |
|---|---|---|---|---|---|---|
| `largeTitle` | D | 32 | 38 | 800 | −0.5 | was SF 34/41/700 |
| `title1` | D | 26 | 32 | 800 | −0.4 | was SF 28/34/700 |
| `title2` | D | 21 | 26 | 700 | −0.2 | was SF 22/28/700 |
| `title3` | D | 19 | 24 | 700 | −0.1 | was SF 20/25/600 |
| `headline` | T | 17 | 22 | 600 | 0 | unchanged |
| `body` | T | 17 | 22 | 400 | 0 | unchanged |
| `callout` | T | 16 | 21 | 400 | 0 | unchanged |
| `subheadline` | T | 15 | 20 | 400 | 0 | unchanged |
| `footnote` | T | 13 | 18 | 400 | 0 | unchanged |
| `caption1` | T | 12 | 16 | 400 | 0 | unchanged |
| `caption2` | T | 11 | 13 | 400 | 0 | unchanged |

Manrope's x-height is larger than SF's, so display sizes step down 1–2 pt to keep the same optical size and line lengths.

### 3.3 Weight mapping for display roles

`Text`'s `weight` prop keeps its four values. For display-family text:

| `weight` prop | Manrope file |
|---|---|
| `bold` | `Manrope_800ExtraBold` |
| `semibold`, `medium`, `regular` | `Manrope_700Bold` |

Defaults: `largeTitle` and `title1` are `bold`; `title2` and `title3` become `semibold` (so 700). Existing call sites then render correctly without edits: listing price `title3 weight="bold"` → 800; detail title `title2 weight="semibold"` → 700; detail price `title1 weight="bold"` → 800.

**Critical implementation rule:** when a per-weight family name (`Manrope_800ExtraBold`) is applied, set `fontWeight` to `"normal"` on every platform. Otherwise web synthesises faux bold on top of the bold file, and iOS may fail to resolve the face. Text roles keep their numeric `fontWeight` with the system font, as today.

`Text` gets one additive, optional prop: `family?: "display" | "text"`. It defaults from the variant (3.2), and is used where a text-sized string must be in the display face:

- prices rendered at `headline` or smaller (`MyListingRow`, the thread listing header): `family="display" weight="bold"`;
- the wordmark in `BrandTitle`.

### 3.4 Prices

Price text is always: `label` tone, display family, weight `bold` (800), one line, `numberOfLines={1}`. Format comes from the feature (unchanged).

| Place | Variant |
|---|---|
| Grid card | `title3` (19/24) |
| Listing detail | `title1` (26/32) |
| My listings row, thread header | `headline` (17/22) with `family="display"` |

### 3.5 Dynamic Type

- Keep `dynamicTypeRamp={variant}` on every `Text`. React Native then scales Manrope through `UIFontMetrics` for the matching text style, so custom display text honours Dynamic Type exactly like SF.
- Caps stay as defined in `fontScaleCaps`: badges, counters and tab labels 1.5; controls 2; titles in empty states 2.5. One new cap: `BrandTitle` (navigation chrome) is capped at `fontScaleCaps.badge` (1.5), as iOS does for navigation bar titles. Add this to the README's list of allowed caps.
- At accessibility sizes, the grid already drops to one column. Prices keep one line there because the column is full width.
- No text is ever below 11 pt at the default size. Body copy is never below 15 pt.
- Long-form copy (listing description, legal and FAQ pages) uses `body` with line height 24 (`leading-6`), not 22, for readability. UI text keeps Apple's ramp.

---

## 4. Layout tokens

### 4.1 Spacing

The 4-pt scale in `tokens.ts` is unchanged. Layout rules:

| Rule | Value |
|---|---|
| Screen horizontal padding | 16 (`p-4` / `px-4`) |
| Grid outer edge | 16 (container `paddingHorizontal: 10` + cell `px-1.5` = 16) |
| Grid gutter between cards | 12 (cell `px-1.5` × 2) |
| Grid row gap | 20 (cell `pb-5`) |
| Card text gap under the photo | 8 between photo and price, 2 between lines |
| Card padding (`Card padded`) | 16 |
| Profile header card padding | 20 |
| List section gap (`List`) | 28 (unchanged) |
| Section header to section | 6 (unchanged) |
| Form field vertical gap | 20 |
| Stacked buttons gap | 12 |
| Sheet content padding | 16; bottom 32 |

`ListingGridSkeleton` mirrors the grid: `p-4`, column gap 12, row gap 20.

### 4.2 Radii

| Token | Today | New | Used by |
|---|---|---|---|
| `sm` | 4 | 6 | Label badges, photo "Main" badge |
| `md` | 10 | 12 | Text fields, conversation thumbnails, tooltips |
| `lg` | 16 | 18 | List sections, listing photos, banners, seller card |
| `xl` | 20 | 24 | `Card`, chat bubbles, toasts, empty-state tiles |
| `2xl` | 28 | 32 | Sheets (web top corners), web dialogs, `GlassSurface rounded` |
| `full` | 9999 | 9999 | Buttons, chips, search field, segmented control, tab bar, avatars |

On iOS, add `borderCurve: "continuous"` (style prop) to `BrandMark`, listing photos, `ListSection`, `Card`, and Buttons at `medium`/`large`. These are the squircle corners of native iOS surfaces.

### 4.3 Elevation and shadows

Shadows are one set, used in both modes, tinted warm:

| Token | Value |
|---|---|
| `sm` | `0px 1px 2px 0px rgba(28, 22, 16, 0.08)` |
| `md` | `0px 6px 16px -4px rgba(28, 22, 16, 0.16)` |
| `lg` | `0px 16px 40px -8px rgba(28, 22, 16, 0.24)` |

Elevation levels:

| Level | Light | Dark | Examples |
|---|---|---|---|
| 0 Base | `bg` | `bg` | Screen, header |
| 1 Resting | `surface` + 1 px `separator` hairline, no shadow | `surface` + hairline | List sections (no hairline), Card, seller card, filter chips, search field |
| 2 Floating | `glass` or `elevated` + `shadow-md` | the same; the hairline carries it | Heart button, new-listings pill, selected segment (`shadow-sm`) |
| 3 Overlay | `elevated` + `shadow-lg` | `elevated` (`#24211d`) + hairline | Toast, web tab bar, web sheet, web dialog |

In dark mode, elevation reads through the surface steps `bg` → `surface` → `elevated` plus the `separator` hairline. Never use a light glow.

### 4.4 Borders

- **Hairline:** 1 px `separator`. Cards, chips, search field, other-person chat bubbles, toasts, glass surfaces, and listing photo frames (inset, so white product photos keep an edge).
- **Input boundary:** 1 px `border`. Text fields at rest only.
- **Focus or active input:** 2 px `tint`. **Error:** 2 px `danger`.
- List rows use separators, never borders. The separator inset is 16 without an icon, and 58 with an icon tile (16 + 30 tile + 12 gap), so it aligns with the title as in iOS Settings.

---

## 5. Component patterns

Common states (apply unless a component says otherwise):

| State | Native (iOS) | Web |
|---|---|---|
| Pressed | `PressableScale` scale `pressedScale` (0.97) with `springs.snappy`. Reduce Motion: opacity 0.7, no scale. | `active:scale-[0.97]`, `motion-reduce:active:scale-100 motion-reduce:active:opacity-70` |
| Hover | n/a | `hover:opacity-90` for filled controls; `hover:bg-fill` for rows and plain controls; `cursor-pointer` |
| Disabled | `opacity-50`, `accessibilityState.disabled`, no haptic | Same plus `cursor-not-allowed` |
| Focus | iOS system focus (keyboard and Full Keyboard Access) | `outline-none focus-visible:ring-2 focus-visible:ring-tint focus-visible:ring-offset-2 focus-visible:ring-offset-bg`. Rows and tab items use an inset ring (`ring-inset`, no offset). |
| Selected | Per component; always paired with a non-colour cue | Same |

Export the web focus string once as `focusRing` from `src/ui/cx.ts` and reuse it.

### 5.1 Button (`Button.tsx`)

All sizes are capsules (`rounded-full`). This matches iOS 26 button shapes and gives the warmer, friendlier silhouette.

| Size | Min height | Padding x | Label | Icon |
|---|---|---|---|---|
| `small` | 32 (hit area 44 via `hitSlopFor(32)`) | 14 | `subheadline` semibold | 15 |
| `medium` | 44 | 18 | `headline` (17/600) | 18 |
| `large` | 52 | 24 | `headline` | 20 |

| Variant | Rest | Pressed | Disabled |
|---|---|---|---|
| `filled` | `bg-tint`, `onTint` ink | scale 0.97 | opacity 0.5 |
| `tinted` | `bg-tint-muted`, `tint` ink | scale 0.97 | opacity 0.5 |
| `plain` | transparent, `tint` ink, padding x 8 for `small`, 12 otherwise | opacity 0.55, no scale | opacity 0.5 |
| `destructive` | `bg-danger`, `onDanger` ink | scale 0.97 | opacity 0.5 |

Loading: a spinner in the ink colour replaces the icon, the label stays, and the button is busy and disabled (unchanged). Primary screen CTAs ("Message seller", "Log in", "Publish", "List an item") are `filled large fullWidth`. Use at most one `filled` button per screen region.

### 5.2 IconButton

- Sizes 28/32/36/44 unchanged. Glyph = 50% of size. Hit area is always 44.
- `plain`: transparent with a `tint` glyph. Pressed: opacity 0.55.
- `tinted`: `tintMuted` circle with a `tint` glyph.
- `filled`: `tint` circle with an `onTint` glyph. Used for the composer send button at 36.
- `glass`: `glass` + hairline + `shadow-sm`, with a `label` glyph. Used over photos.
- `selected`: swap to the `.fill` glyph where one exists; colour stays.
- Header icon buttons (filters, share, more, refresh, add) are `plain` 44 with a `tint` glyph.

### 5.3 TextField

- Label above: `subheadline`, weight medium, `labelSecondary` (unchanged).
- Container: `bg-surface`, `rounded-md` (12), min height 48, padding x 14, gap 8. Text is `body` `label`. Placeholder is `labelSecondary`. Selection colour is `tint`.
- At rest: 1 px `border`. Focused: 2 px `tint`. Error: 2 px `danger` plus the error glyph and a `footnote` `danger` message below (live region, unchanged). Disabled: `bg-fill`, opacity 0.5.
- Helper text: `footnote` `labelSecondary`, 6 below.
- Trailing clear and eye buttons: `IconButton` 28, colours unchanged.
- Multiline (description): same chrome, min height 120, padding y 12.

### 5.4 SearchField

- A capsule: `rounded-full`, `bg-surface`, 1 px `separator` hairline, min height 44, padding x 14.
- Leading `search` glyph 17 `labelSecondary`. Text `body`. Placeholder `labelSecondary`.
- Focused: the hairline becomes a 2 px `tint` border (all platforms). No web ring, to avoid a double outline.
- Clear button: `close.circle` 28 `labelTertiary` (unchanged).

### 5.5 Chip and FilterChip

Both are capsules, min height 32 (hit area 44), padding x 12, gap 6, label `subheadline` weight medium.

| Component and state | Background | Border | Ink | Glyph |
|---|---|---|---|---|
| `Chip` (static, pressable, removable) | `tintMuted` | none | `tint` | optional icon 14 `tint`; remove glyph `close` 12 `tint` |
| `FilterChip` unselected | `surface` | 1 px `separator` | `label` | optional icon 14 `labelSecondary` |
| `FilterChip` selected | `tint` | none | `onTint`, semibold | `check` 13 `onTint` (the non-colour cue) |
| Pressed | scale 0.97 | | | |
| Focus (web) | `focusRing` | | | |

The `border`-token outline on unselected chips is removed. The hairline on white-on-linen gives the boundary.

### 5.6 List, ListSection, ListRow, ToggleRow, SectionHeader, SectionFooter

- `ListSection` container: `bg-surface`, `rounded-lg` (18), no border, no shadow, `mx-4`.
- **Row icon tile (new look, same `icon` prop):** a 30 × 30 rounded square (radius 8, continuous corners), `bg-tint-muted`, glyph 18 `tint`. Destructive rows use `bg-danger-muted` with a `danger` glyph. If `iconColor` is passed, the tile uses the matching muted role (`tint`→`tintMuted`, `success`→`successMuted`, `warning`→`warningMuted`, `danger`→`dangerMuted`, `info`→`infoMuted`, any label role→`fill`) with the glyph in `iconColor`.
- Row: min height 44, padding x 16, gap 12. The text block has padding y 11. Title `body` `label` (destructive: `danger`). Subtitle `subheadline` `labelSecondary`. Value `body` `labelSecondary`, max 50% width. Chevron `chevron.right` 13 `labelTertiary`. Check `check` 16 `tint`.
- Pressed: `bg-fill` (no scale, as today). Web hover: `bg-fill`. Web focus: inset ring.
- Separator: 1 px `separator`, inset 16, or 58 when the row has an icon (read `row.props.icon` in `ListSection`).
- `SectionHeader`: `footnote`, uppercase, `labelSecondary`, tracking +0.3, `px-4 pb-1.5`. `SectionFooter`: `footnote` `labelSecondary` `px-4 pt-1.5` (unchanged).
- `ToggleRow`: native `Switch` with `trackColor.true = tint`. The web switch keeps the 51 × 31 iOS geometry: on is `bg-tint` with an `onTint` knob; off is `bg-fill` + 1 px `border` with a `surface` knob and `shadow-sm` (the knob is no longer `labelSecondary` grey).

### 5.7 Card

- `bg-surface`, `rounded-xl` (24), 1 px `separator` hairline, `p-4` when padded.
- `elevated`: `bg-elevated` + `shadow-md` (hairline kept in dark).
- Pressable cards: scale 0.98 on press; web hover `opacity-95`; focus ring.

### 5.8 ListingCard

Layout, top to bottom:

1. **Photo:** square (`aspect-square`), `rounded-lg` (18), continuous corners, `bg-skeleton`, and an inset 1 px `separator` frame drawn as an absolutely positioned overlay with the same radius, so white product shots keep an edge. Missing photo: `photo` glyph 32 `labelTertiary`.
2. **Badge:** top-left, inset 8 (`Badge` label style, 5.11).
3. **Accessory (HeartButton):** top-right, inset 8.
4. 8 below the photo, the **price**: `title3`, display 800, `label`, one line.
5. 2 below, the **title**: `subheadline` `label`, two lines.
6. 2 below, the **city**: `location` glyph 12 `labelSecondary` + `footnote` `labelSecondary`, one line.

States: pressed scale 0.97 (whole card, as today). Web hover: the photo dims to opacity 0.92. Web focus: `focusRing` on the pressable with `rounded-lg`. The VoiceOver label format is unchanged.

### 5.9 HeartButton

- 32 circle, hit area 44. `glass` variant: `bg-glass` + hairline + `shadow-sm`. `plain`: transparent.
- Unfavourited: `heart` 18 `label`. Favourited: `heart.fill` 18 `danger`. `aria-pressed` and selected state are unchanged.
- Motion: unchanged (pop to 1.25 then `springs.bouncy`; Reduce Motion is an opacity blink). Haptics unchanged.

### 5.10 Badge

- Count: min 20 × 20 capsule, padding x 6, `caption1` semibold, solid tone (default `danger`/`onDanger`). On the web tab bar, add a 2 px `surface` ring (`ring-2 ring-surface`) so it separates from the icon.
- Label: `rounded-sm` (6), padding 6 × 2, `caption1` semibold, soft tone (`toneMuted` background, tone ink). Over photos, label badges use the solid tone so they stay legible on any image.
- Dot: 10 × 10, solid tone.

### 5.11 Avatar

- Sizes unchanged (32/44/64/96). Circle `bg-tint-muted`, initials in `tint`, semibold (`footnote`/`headline`/`title2`/`title1`). The `title*` initials pick up Manrope automatically, which is intended.
- With a photo: an inset 1 px `separator` ring (same overlay technique as the listing photo).

### 5.12 EmptyState and ErrorState

- Icon tile: 72 circle. Background is the muted role of `iconColor`, using the 5.6 mapping. The default `iconColor` changes from `labelTertiary` to `tint`, so the default tile is `tintMuted` with a `tint` glyph at 32. ErrorState keeps passing `warning` (offline) or `labelSecondary` (others → `fill` tile).
- Title: `title3` (Manrope 700), centred, cap 2.5. Body: `body` `labelSecondary`, centred, max width 320. Gap 12; actions 12 below.
- Actions: primary `filled medium`, secondary `plain medium`.

### 5.13 LoadingState and skeletons

- `LoadingState`: large `ActivityIndicator` in `tint` plus "Loading…" `subheadline` `labelSecondary`, centred (unchanged).
- Skeletons: `skeleton` colour with radii matching the real element (photo `rounded-lg`, chips `rounded-full`, text `rounded-sm`). Shimmer stays at `durations.shimmer` and stops with Reduce Motion.

### 5.14 Banner and OfflineBanner

- `rounded-lg` (18), padding 16 × 12, gap 12, muted tone background, glyph 18 in the tone colour. Title `headline` `label`. Message `subheadline` `label`. Action: `plain small`. Dismiss: `IconButton` 28.
- No border and no shadow. Banners sit in the content flow, not floating.

### 5.15 Toast

- Container: `bg-elevated`, `rounded-xl` (24), 1 px hairline, `shadow-lg`, padding y 10, padding x 16 with 8 on the right, min height 48, max width 440, centred.
- Leading tone glyph 18 (success `check.circle` `success`, danger `error` `danger`, info `info` `info`, neutral none). Message `subheadline` `label`. Action `plain small`. Close `IconButton` 28 `labelSecondary`.
- Position: bottom, 12 above the tab bar (web: above `WEB_TAB_BAR_HEIGHT` + safe area).
- Motion: enter fade + translateY 8→0 over `durations.base` (220) ease-out; exit fade over `durations.fast` (150). Reduce Motion: fade only.

### 5.16 Sheet (`Sheet.tsx`, `Sheet.web.tsx`, `SheetHeader.tsx`)

- iOS: native `formSheet` with grabber and the system background (unchanged behaviour). Content background `elevated`.
- Web below 600: bottom sheet, `rounded-t-2xl` (32), max width 480, grabber 36 × 5 `fill`. At 600 and above: centred dialog, `rounded-2xl`, max width 560. Scrim `overlay`. Background `elevated`, `shadow-lg`.
- `SheetHeader`: min height 56. Title `title3` (Manrope 700) left-aligned. Trailing close `IconButton` 32 `tinted`. Padding x 16.

### 5.17 SegmentedControl

- Track: `bg-fill`, `rounded-full`, padding 2.
- Segment: min height 44 (unchanged; the hit target is the visible segment), `rounded-full`, padding x 8.
- Selected: `bg-elevated` + `shadow-sm` + hairline in dark; label `subheadline` semibold `label`. Unselected: `subheadline` medium `labelSecondary`. Pressed unselected: `bg-separator`.
- Selection change: the thumb background cross-fades over `durations.fast`. No sliding thumb is required. Reduce Motion: instant. Haptic `selection` is unchanged.

### 5.18 BrandMark and header title (`BrandMark.tsx`)

- `BrandMark`: `bg-brand`, square, radius `size × 0.28` with continuous corners, cart glyph (`cart` → `cart.fill` on iOS) at `size × 0.6` in `onBrand`.
- `BrandTitle` without subtitle: mark 28, gap 8, wordmark "MarketPlace" Manrope 800 at 17/22, tracking −0.2, `label`.
- `BrandTitle` with subtitle (tab roots): a row with mark 20 + gap 6 + wordmark Manrope 800 at 15/20, tracking −0.2. Below it, 1 gap, the page name `caption1` semibold `labelSecondary`. Whole block centred, capped at Dynamic Type 1.5.
- Accessibility label `"{subtitle}, MarketPlace"` and `testID="brand-title"` are unchanged.
- Stack headers without the brand (detail, settings, moderation): title `headline` `label` centred (native default), back chevron `tint`.

### 5.19 Floating web tab bar (`app/(tabs)/_layout.web.tsx`, `TabBarButton.tsx`)

- Container: `GlassSurface shape="capsule"`, hairline, `shadow-lg`, inner padding 6, gap 4, inset 12 from the column edges, bottom `max(12px, safe-area)`. Total height stays `WEB_TAB_BAR_HEIGHT` (64).
- Item: `flex-1`, capsule, min height 52, icon 22 above the label `caption2`.
  - Unselected: icon `labelSecondary`, label medium `labelSecondary`. Hover: `bg-fill`.
  - Selected: `bg-tint-muted`, filled icon `tint`, label semibold `tint`.
  - Focus: `focus-visible:ring-2 ring-tint ring-inset`.
  - Badge: count badge at the icon's top-right (−4, −10) with the 2 px `surface` ring.
- Native iOS tabs: `NativeTabs` with `tintColor={tokens.tint}` (unchanged code; the colour change flows through).

### 5.20 Feature-level pieces that follow the kit

| Piece | Spec |
|---|---|
| `ChatBubble` | Mine: `bg-tint`, `onTint` text. Theirs: `bg-surface` + hairline, `label` text. `rounded-xl` (24), padding 14 × 10, max width 78%. Failed: `bg-danger-muted` + 1 px `danger` + warning glyph (unchanged). Meta `caption2` `labelSecondary`. |
| Date separator (`ThreadParts`) | Capsule `bg-fill`, padding 12 × 4, `caption1` semibold `labelSecondary`. |
| `Composer` | Bar `bg-bg` with a top hairline. Input capsule `bg-fill`, no border, min height 44, padding x 16, `body`. Send `IconButton` `filled` 36 with `send` glyph; disabled opacity 0.5. |
| Thread listing header | `Card` style (surface, `rounded-xl`, hairline), thumbnail 44 `rounded-md`, title `headline`, price `headline` display 800 `label`. |
| `ConversationRow` | `bg-surface`, thumbnail 56 `rounded-md`, name `headline`, listing title `subheadline` `labelSecondary`, last message `subheadline` `labelSecondary` (unread: `label` semibold + 10 pt `tint` dot), time `footnote` `labelSecondary`. Separator inset 84. |
| `SellerCard` | `Card` style: surface, `rounded-lg`, hairline, padding 16 × 12; Avatar 44; "Seller" `footnote` `labelSecondary`; name `headline`; chevron. |
| `MyListingRow` | Thumbnail 64 `rounded-md`; title `body`; price `headline` display 800 **`label`** (was `tint`); date `footnote` `labelSecondary`. |
| `PhotoPicker` | Add tile: `rounded-lg`, 1.5 px dashed `border`, `bg-surface`, `plus` 24 `tint` + "Add photos" `footnote` semibold `tint`. "Main" badge: solid `tint` label badge `rounded-sm`. |
| `AdminRow` unseen dot | 10 pt `tint` dot (unchanged colour role). |
| Auth icon circles (Check email, Forgot, Verify) | 80 circle `bg-tint-muted`, glyph 36 `tint`. |
| `NewListingsPill` | Glass capsule, `shadow-md`, `tint` label `subheadline` semibold. |

---

## 6. Screen guidance

Hierarchy is listed from strongest to weakest. Layout and behaviour are as today unless stated.

**Browse.**
1. Header: centred `BrandTitle` with "Browse", filters `IconButton` on the right.
2. Capsule search field (white on linen).
3. Horizontal category `FilterChip` row (edge-to-edge scroll, 16 leading inset).
4. Active filter `Chip`s + "Clear all" (`plain small`).
5. Result count `subheadline` `labelSecondary`.
6. Two-column grid: photo, then price (the strongest type on screen), then title and city.

No hero, no carousel, no banners above results except Offline/refetch banners.

**Listing detail.**
1. Full-bleed photo carousel with page dots and a glass heart (top-right, inset 12).
2. Content `p-4`, gap 12: category `Chip`; title `title2` (Manrope 700); price `title1` (Manrope 800); meta row with the `location` glyph 14 + "Plovdiv · 1 December 2026" `subheadline` `labelSecondary`.
3. "Message seller" `filled large fullWidth`.
4. Description: `headline` header + `body` at line height 24, max width 640 on wide screens.
5. `SellerCard`, then "See all by …" `plain`.

Header: back, share and more in `tint`, header background `bg`.

**Favorites.** The same grid and `ListingCard` as Browse, with the heart filled. Empty state: `heart` tile in `tintMuted` and a "Browse" `filled` action.

**Sell (tab root).**
1. Header `BrandTitle` "Sell" with refresh and add.
2. Prompt `Card` (padding 20): a `tag` glyph in a 44 tile + "Got something to sell?" `title3`, then "List an item" `filled large fullWidth`.
3. Section "Your listings (n)" as an inset-grouped `ListSection` of `MyListingRow`s (rounded section, not edge-to-edge).

**New / edit listing (sheet or modal).** Header: "Cancel" `plain` on the left, title `headline` centred, "Publish" / "Save" `filled small` on the right. Body order: Photos (section header + picker + helper), Title, Category (row-style field with chevron), Price (€), City, Description (multiline, counter below), then the policy `Banner` (info). Field gap 20.

**Inbox.** Header `BrandTitle` "Inbox". `ConversationRow`s on `surface` full-width with inset separators. Unread uses weight and the dot, not just colour. Empty state: `chat` tile.

**Chat thread.** Header: back, `Avatar` 32 + name `headline`, more. Pinned listing header card at the top (`Card`, 12 below the header). Messages on `bg`, grouped by sender (gap 4 within a group, 12 between groups). Composer at the bottom.

**Profile.**
1. Header card (`Card`, padding 20): Avatar 64, name `title2`, city `subheadline` `labelSecondary`, email `footnote` `labelSecondary`; "Edit profile" `tinted medium fullWidth`; "View public profile" `plain`.
2. `ListSection` (My listings, Settings) with icon tiles.
3. "Help" `ListSection` with icon tiles.
4. "Log out": the existing `tinted large fullWidth` button, styled per 5.1, 28 below the last section.
5. Admin users also see "Moderation" in the first section (existing logic).

**Settings.** "Appearance" `SegmentedControl` (capsule). Account, Help & legal and About as inset-grouped sections with icon tiles. "Delete account" is a destructive row (danger tile). The version row is a value row without an icon.

**Login / Register.** No `BrandTitle` header. Close `IconButton` top-left. Content:
1. `BrandMark` 56, 24 above the title.
2. Title `largeTitle` (Manrope 800) "Welcome back" / "Create account".
3. Subtitle `body` `labelSecondary`.
4. Fields, gap 20.
5. Primary `filled large fullWidth`.
6. "Forgot password?" `plain`.
7. "New here? Create account" row.
8. Social sign-in (Apple button uses the system style).
9. Legal links `footnote` `tint`, centred.

Max content width 440 on wide screens.

**Moderation.** Stack header "Moderation" (no brand). `SegmentedControl` (Listings, Users, Messages). Queue as an inset-grouped `ListSection`. Each row: unseen `tint` dot; title `headline`; "New" label badge `tint`; reason `subheadline` `labelSecondary`; age `footnote` `labelTertiary`; chevron; trailing delete `IconButton` `plain` with `danger` glyph. Report detail screens use `Card`s and `Banner`s per the kit.

---

## 7. Motion, accessibility and responsiveness

### 7.1 Motion

| Interaction | Motion | Reduce Motion |
|---|---|---|
| Press (buttons, cards, chips) | scale 0.97, `springs.snappy` | opacity 0.7, no scale |
| Favourite | pop 1.25 → `springs.bouncy` | opacity blink 0.5 → 1 over 150 |
| Toast | in: fade + 8 pt rise, 220 ease-out; out: fade 150 | fade only |
| Segmented selection | background cross-fade 150 | instant |
| Image load | `expo-image` `transition={durations.fast}` (native) / 0 (web) | unchanged |
| Skeleton | shimmer 1200 linear loop | static `skeleton` |
| Navigation, sheets, tabs | native system transitions only | system handles it |

Rules: never animate layout properties. Only transform and opacity. Every animation is interruptible. No entrance staggering, parallax or looping decoration. Exits are faster than entrances. Reanimated is used only in native files. Web siblings use CSS transitions with `motion-reduce:` variants (existing pattern).

### 7.2 Accessibility requirements

- **Contrast:** every pair in 2.3 is enforced by `contrast.test.ts`. Add the `onBrand` pair.
- **Targets:** every control is at least 44 × 44 pt (`hitSlopFor` / `webHitArea`). Visual sizes below 44 (chips 32, heart 32, small buttons 32, clear buttons 28) keep their extended hit areas. Adjacent targets keep at least 8 pt between visual edges (chip gap 8, header icon gap 4 + hit slop: keep the existing `gap-1` because the 44 frames abut without overlap).
- **Focus (web):** `focusRing` on every pressable, with a 2 px ring and 2 px offset in `tint` (5.77:1 light, 10.29:1 dark against `bg`). Inputs show a 2 px `tint` border instead. Focus is never hidden under the floating tab bar: scroll containers keep `paddingBottom = bottomBarClearance` (existing).
- **Labels and roles:** unchanged (9.2). Decorative glyphs beside text stay hidden. Icon-only controls keep their labels.
- **Not colour alone:** selected chips have a check glyph, selected tabs a filled glyph, errors a glyph plus text, unread a dot plus weight.
- **Dynamic Type:** as in 3.5. Test at the default size, at AX3 and at AX5 on Browse, Detail, Thread and Settings.
- **Reduce Transparency:** `GlassSurface` falls back to solid `surface` (existing).
- **Dark mode:** both modes ship together. Never tune one without re-running the contrast test.

### 7.3 Responsive behaviour

| Width (pt) | Behaviour |
|---|---|
| 320–374 (iPhone SE 1st gen, small web) | Grid 2 columns (card ≈ 138 wide). Price `title3` stays on one line and ellipsizes after ~9 characters at 320, which is acceptable because the VoiceOver label carries the full price. Header brand row ≈ 140 wide. Chips scroll horizontally. The web tab bar labels stay on one line at `caption2`. |
| 375–430 (all current iPhones) | Grid 2 columns (card 166–193). This is the reference layout. |
| 600–899 (iPad portrait, wide web) | Grid 3 columns. Text-heavy content (detail body, forms, auth, settings) is constrained to max width 640, centred. |
| 900–1199 | Grid 4 columns. |
| ≥ 1200 | Grid 5 columns. |
| Web, any width | The app is a phone column of `WEB_PHONE_COLUMN` (480) centred on `bg`. The tab bar floats inside the column. Sheets become centred dialogs at ≥ 600. |
| Landscape phone | Same rules by measured width. Safe-area insets respected (existing). |

`gridColumns` breakpoints and `WEB_PHONE_COLUMN` are unchanged.

---

## 8. Decisions log

### 8.1 ui-ux-pro-max output and what was done with it

Queries run (`search.py`, project "MarketPlace"):

- `--design-system`: "C2C second-hand marketplace classifieds", "peer to peer buy sell local", "mobile commerce trust";
- `--domain color`: "marketplace warm friendly trustworthy";
- `--domain typography`: "friendly modern rounded sans app";
- `--domain google-fonts`: "variable sans serif cyrillic";
- `--domain style`: "native iOS app liquid glass";
- `--domain ux`: "focus visible keyboard web";
- `--domain web`: "Dynamic Type accessibility text size";
- `--stack react-native`: "dynamic type font scaling", "reduced motion pressable".

Also a direct lookup of candidate fonts' subsets in the skill's `google-fonts.csv`.

| Skill suggestion | Decision | Why |
|---|---|---|
| Pattern "Marketplace / Directory": search as primary CTA, categories, trust cues | **Adopted.** | Search and category chips lead Browse. Trust is carried by the seller card and plain, high-contrast UI. |
| Hero search + featured-listing carousel + "Become a seller" sections | **Rejected.** | That is a landing-page structure. This is a native app with tabs: search sits at the top of Browse and Sell is a tab. No carousels on Browse (avoids the auto-rotation accessibility risk the skill itself flags). |
| Style "Flat Design: no shadows, no gradients" | **Partly adopted.** | Content is flat (no gradients; cards and sections have no shadow in rest state). Floating layers (toast, tab bar, sheets, heart) keep subtle shadows, because iOS uses elevation to show what floats. |
| Style "Liquid Glass" for navigation and controls only | **Adopted.** | Already the kit's rule for `GlassSurface`. |
| Palette 1: blue `#2563EB` + green accent `#16A34A`, "price green" | **Rejected.** | Blue is the current generic look the redesign must leave. Green prices would read as a "success" status and fight the photo. |
| Palette "Marketplace (P2P)": violet `#7C3AED` + green | **Rejected.** | Violet collides with the `info` indigo role, reads as the "AI purple" the skill's own anti-patterns list, and is not warm. |
| Palette "Trust & Authority": navy `#0F172A` + gold `#A16207` | **Rejected.** | Corporate and cold, aimed at B2B. Its anti-pattern list even rejects "playful", which is too far for a neighbourly C2C app. |
| "Trust: blue/green" colour strategy | **Adopted in spirit.** | Pine teal `#0b6b61` sits between blue and green: trustworthy without being generic blue. |
| Fonts Kalam + Patrick Hand | **Rejected.** | Handwriting faces, poor UI legibility, no Cyrillic (Kalam: Devanagari and Latin only). |
| Atkinson Hyperlegible | **Rejected.** | Latin-only in the dataset (no Cyrillic for Bulgarian titles). Its identity is "accessibility tool", not "warm market". |
| Lexend + Source Sans 3 | **Rejected.** | Corporate pairing. Replacing SF body text with Source Sans would weaken the iOS feel. |
| Varela Round + Nunito Sans / Nunito + DM Sans | **Rejected.** | The dataset tags them for children's and claymorphism apps: too soft for a money-and-trust product. |
| Plus Jakarta Sans | **Rejected.** | Cyrillic-ext only, no basic Cyrillic. |
| Manrope (from the Cyrillic and variable lookups) | **Chosen for display.** | 3.1 |
| Body line height 1.5–1.75 | **Rejected for UI text, adopted for long-form.** | Apple's ramp (17/22) is what makes rows and buttons feel native. Descriptions and legal pages use 24. |
| Phosphor / Heroicons as the default icon set | **Rejected.** | The app uses SF Symbols on iOS and Material Symbols paths on web, both already wired and licensed. |
| `cursor-pointer`, visible focus, `prefers-reduced-motion`, 375/768/1024/1440 checks | **Adopted.** | Focus ring per 7.2. Breakpoints are the app's own grid breakpoints instead. |
| Font-loading advice (swap, preload only critical) | **Adopted.** | Only two Manrope files, loaded behind the existing splash gate. |
| `--persist` to write `design-system/marketplace/MASTER.md` | **Not used.** | This file is the single source of truth. A second copy would drift. |

Searches with weak results:

- `--stack react-native "dynamic type font scaling"` returned off-topic rows (`resizeMode`, typed navigation). It was broadened to `--domain web "Dynamic Type accessibility text size"`, which returned the relevant guidance (respect font scale, do not disable scaling globally).
- `--stack react-native "reduced motion pressable"` returned only generic rows (use `Pressable`, add labels). Reduce Motion rules here come from the kit's existing `useReducedMotion` pattern and the skill's Quick Reference §7.

### 8.2 Other decisions

| Decision | Alternative rejected | Reason |
|---|---|---|
| Hybrid type: Manrope display + SF text | Manrope everywhere; or system font only | Manrope everywhere makes rows, fields and buttons feel non-native, against the owner's standing rule. System font only gives no identity. |
| Persimmon brand, pine action colour | Persimmon or orange as `tint` | An orange tint sits too close to `warning` amber and `danger` red: the red heart next to orange buttons blurs meaning. |
| Capsule buttons | Keep `rounded-md`/`rounded-lg` buttons | Capsules match iOS 26 controls and add warmth. Text fields stay 12-radius rectangles so inputs and actions are distinguishable. |
| Header background = `bg` | White header over grey | Removes the "template" band at the top. Matches iOS 26 scroll-edge headers. |
| Icon tiles in list rows | Bare tinted glyphs | This is the iOS Settings idiom. It gives lists structure and warmth with no new tokens. |
| Brand mark is the same in both modes | Lighter persimmon in dark | A logo should be stable. `#cf5427` passes 3:1 on all dark surfaces (≥ 3.78). |
| BrandTitle capped at 1.5× | Uncapped | It is navigation chrome. Uncapped at AX5 it overflows the bar. iOS caps nav titles the same way. This adds one item to the README's cap list. |

### 8.3 Orchestrator decisions on the open questions

| Question | Decision |
|---|---|
| 1. App icon, splash and favicon PNGs | **Regenerate.** `icon.png` (1024, opaque, full bleed), `splash-icon.png` (1024, transparent, rounded mark) and `favicon.png` (196, transparent, rounded mark) are rendered from `assets/images/brand-mark.svg` in persimmon with a white cart, by `apps/mobile/scripts/render-brand-assets.ts` (`pnpm --filter @marketplace/mobile brand-assets`). It drives the Playwright that the e2e package already has; no raster tool and no Python were added. Splash backgrounds are `#f6f3ee` / `#100e0c`. |
| 2. Sticky "Message seller" | **Stays inline**, as this spec says. |
| 3. Custom font | **Manrope approved** for titles, prices and the wordmark only. Body and UI text stay on the system font. Only `Manrope_700Bold` and `Manrope_800ExtraBold` are loaded (per-weight subpath imports, so the other five files are not bundled). Web loads the bundled files same-origin, which the existing CSP (`font-src 'self' data:`) already allows. |

### 8.5 Owner decision on colour (2026-12-12)

| Decision | Effect |
|---|---|
| **Keep the original colour palette** of the app and the website. Focus the redesign on placement, layout, spacing, buttons and a modern, clean look. | Colour values in `tokens.ts` are the `main` values in both modes; `onBrand` is removed; `theme.generated.css` is regenerated. The navigation `card` (header background) is `surface` again. |
| **Brand assets back to the originals.** | `brand-mark.svg`, `icon.png`, `splash-icon.png`, `favicon.png` and the splash backgrounds in `app.config.ts` (`#f4f8fb` / `#080c12`) are the `main` files. `BrandMark` is `tint` with radius `size × 0.22` and an `onTint` cart. The render script from 8.3 (1) was removed with the persimmon assets. 8.3 (1) is superseded. |
| **Component colour usage back to the original.** | Unread time in the inbox is `tint` again; the composer bar is `surface` with a `bg` input and `border` outline (the capsule shape stays); thumbnails and photo tiles use `fill`; unselected chips use `border`; `EmptyState` is a `labelTertiary` glyph on `fill`; the search field is `fill` again (capsule shape and focus ring stay); the web switch knob is `labelSecondary` when off; moderation row age is `secondary`; the sheet close button is `glass` with a `labelSecondary` glyph; listing photo badges use the normal `Badge` again (no `PhotoBadge`). |
| **Kept, because they are layout or cleanliness with existing tokens.** | Capsule buttons and their sizes and states, icon tiles in list rows (muted tones of existing roles), hairline `separator` outlines on cards and photos, the page-dot capsule on photos (`glass`, `label` dots: the original `onTint` dot is near-black in dark mode), prices in `label` with Manrope, radii and spacing, the alignment fixes, the empty default title for dynamic routes, and `LoadingState`. |
| **Manrope stays** for titles, prices and the wordmark. | It is a neutral geometric sans and sits well with the original sky-blue palette; body and UI text stay on the system font. |

### 8.4 Conflicts the orchestrator should know about

1. **Custom font vs "everything should feel like iOS".** This is resolved by keeping SF for all UI text. If the owner wants zero custom fonts, drop Manrope. Only 3.1–3.3 and 5.18 change: titles and prices fall back to SF Heavy (800) for display roles, and the palette still carries the identity.
2. **Raster brand assets.** `assets/images/icon.png`, `splash-icon.png` and `favicon.png` are PNGs of the old sky-blue mark. The SVG can be updated in code, but regenerating PNGs needs a raster tool, which is not in the repo (and Python is not allowed). This needs an owner decision (open question 1).
3. **Tests that hard-code radii.** `src/ui/Text.test.tsx` and `src/ui/content.test.tsx` assert `borderRadius: 20` for `rounded-xl`. They must assert `radii.xl` (24) instead. `Text.test.tsx`'s `headline` assertion (17/22/600) stays valid.
4. **Docs and screenshots become stale.** `docs/assets/screens/*.png` and `docs/pdf/src/04-design-system.md` describe the old look. The screenshots also still show "Contact support", which PR #7 removed. Both need regenerating or updating after implementation.
5. **Exact-threshold colours.** Several light-mode pairs are within 0.5 of 4.5:1 (2.3). The engineer must not tweak hex values by eye.

---

## 9. Implementation notes

### 9.1 Checklist (spec section → files)

| # | Section | Files |
|---|---|---|
| 1 | 2.1–2.2 Colour values and `onBrand` | `apps/mobile/src/theme/tokens.ts` (`light`, `dark`, `contrastPairs` + `onBrand`/`brand`); then `pnpm --filter @marketplace/mobile run tokens` → commit `src/theme/theme.generated.css` |
| 2 | 2.3 Contrast | `src/theme/contrast.test.ts`: no logic change; it must pass with the new pair |
| 3 | 2.4 Header colour | `src/theme/navigation.ts` (`card: palette.bg`); stack layouts that set header options: add `headerShadowVisible: false` where `brandedHeaderOptions` or stack `screenOptions` are defined (`src/ui/BrandMark.tsx`, `app/**/_layout.tsx`) |
| 4 | 2.1 Splash and mark | `apps/mobile/app.config.ts` (splash `backgroundColor` `#f6f3ee`, dark `#100e0c`); `apps/mobile/assets/images/brand-mark.svg` |
| 5 | 3.1 Fonts | `apps/mobile/package.json` (`@expo-google-fonts/manrope` via `npx expo install`); `src/ui/fonts.ts` |
| 6 | 3.2–3.3 Scale and family | `src/theme/tokens.ts` (`textStyles` sizes/line heights; `TextStyleToken` gets `family: "display" \| "text"`, `tracking: number`, and weight union adds `"800"`; `fontFamily` gets `display: { 700: "Manrope_700Bold", 800: "Manrope_800ExtraBold" }` and web fallbacks); `scripts/build-tokens.ts` (emit `--text-*--letter-spacing`); `src/ui/Text.tsx` (family resolution, `fontWeight: "normal"` with Manrope, `family` prop, tracking, new defaults for `title2`/`title3`) |
| 7 | 3.4 Prices | `src/features/selling/components/MyListingRow.tsx`, `src/features/messages/screens/ThreadScreen.tsx` / `components/ThreadParts.tsx` (price tone `label`, display family) |
| 8 | 3.5 Dynamic Type | `src/ui/BrandMark.tsx` (cap 1.5); `src/ui/README.md` (cap list) |
| 9 | 4.1 Spacing | `src/ui/ListingGrid.tsx` and `ListingGrid.web.tsx` (padding 10, cell `px-1.5 pb-5`); `src/ui/ListingCard.tsx` (`ListingGridSkeleton` gaps) |
| 10 | 4.2 Radii | `src/theme/tokens.ts` (`radii`); `src/ui/Text.test.tsx`, `src/ui/content.test.tsx` (assert `radii.xl`); `borderCurve` in `BrandMark`, `ListingCard`, `List`, `Card`, `Button` |
| 11 | 4.3 Shadows | `src/theme/tokens.ts` (`shadows`) |
| 12 | 5 common states | `src/ui/cx.ts` (`focusRing`); `src/ui/PressableScale.tsx` / `.web.tsx` (Reduce Motion opacity, web focus) |
| 13 | 5.1 Button | `src/ui/Button.tsx` |
| 14 | 5.2 IconButton | `src/ui/IconButton.tsx` |
| 15 | 5.3 TextField | `src/ui/TextField.tsx` |
| 16 | 5.4 SearchField | `src/ui/SearchField.tsx` |
| 17 | 5.5 Chips | `src/ui/Chip.tsx` |
| 18 | 5.6 Lists | `src/ui/List.tsx` |
| 19 | 5.7 Card | `src/ui/Card.tsx` |
| 20 | 5.8 ListingCard | `src/ui/ListingCard.tsx` |
| 21 | 5.9 HeartButton | `src/ui/HeartButton.types.ts` (glass shadow); `.tsx` / `.web.tsx` only if classes move |
| 22 | 5.10–5.11 Badge, Avatar | `src/ui/Badge.tsx`, `src/ui/Avatar.tsx` |
| 23 | 5.12–5.13 States | `src/ui/EmptyState.tsx`, `src/ui/ErrorState.tsx`, `src/ui/Skeleton.tsx`, `src/ui/LoadingState.tsx` (check only) |
| 24 | 5.14–5.15 Banner, Toast | `src/ui/Banner.tsx`, `src/ui/overlay/ToastHost.tsx`, `ToastFrame*.tsx` |
| 25 | 5.16 Sheet | `src/ui/Sheet.tsx`, `src/ui/Sheet.web.tsx`, `src/ui/SheetHeader.tsx`, `src/ui/overlay/DialogHost.web.tsx` |
| 26 | 5.17 SegmentedControl | `src/ui/SegmentedControl.tsx` |
| 27 | 5.18 Brand | `src/ui/BrandMark.tsx`, `src/ui/icons.ts` (check `cart` → `cart.fill`, already mapped) |
| 28 | 5.19 Web tab bar | `app/(tabs)/_layout.web.tsx`, `src/ui/TabBarButton.tsx`, `src/ui/GlassSurface.web.tsx` (check only) |
| 29 | 5.20 Feature pieces | `src/features/messages/components/ChatBubble.tsx`, `Composer.tsx`, `ConversationRow.tsx`, `ThreadParts.tsx`; `src/features/listings/components/SellerCard.tsx`, `NewListingsPill.tsx`; `src/features/selling/components/PhotoPicker.tsx`, `MyListingRow.tsx`; `src/features/moderation/components/AdminRow.tsx`; auth screens' icon circles |
| 30 | 6 Screens | `src/features/*/screens/*.tsx`: only spacing, variants and layout per section 6 (detail meta row, description `leading-6` and max width, profile header card, Sell prompt card and section, auth `BrandMark` + max width, Sell list as an inset `ListSection`) |
| 31 | 7 | Verify in the dev gallery (`/dev/gallery`, Both mode) and on iOS with Reduce Motion, Reduce Transparency, AX5 text |
| 32 | Docs | `src/ui/README.md` (radii values, font, `onBrand`, `focusRing`, cap list, Licences: "Manrope by The Manrope Project Authors, SIL Open Font License 1.1"); `docs/pdf/src/04-design-system.md` (point to this file and update values); `docs/assets/screens/*.png` regenerated after implementation |

Each PR must pass `pnpm lint` (Biome, no comments in code), `typecheck`, `test` (including contrast) and the web `build`.

### 9.2 What must NOT change

- **Routes and navigation structure:** every file under `app/`, the `href`s, tab order (Browse, Favorites, Sell, Inbox, Profile), native tabs on iOS, the floating web tab bar, sheets as sheets, `WEB_PHONE_COLUMN` (480), `WEB_TAB_BAR_HEIGHT` (64).
- **testIDs:** all of them, for example `brand-title`, `browse-search`, `browse-count`, `listing-detail`, `listing-price`, `listing-message`, `listing-share`, `listing-more`, `listing-see-all`, `composer`, `offline-banner`, `loading-state`, `button-spinner`, `field-{name}`.
- **Accessibility semantics:** every `accessibilityLabel`, `accessibilityHint`, `accessibilityRole` / `role`, `accessibilityState`, `aria-*`, live region, the `listingCardLabel` format, `BrandTitle`'s "{subtitle}, MarketPlace" label, header roles on title variants, and hidden decorative icons.
- **Behaviour:** haptics per component, `QueryState` ordering, toast timing and VoiceOver behaviour, context menus and `MoreButton`, swipe-to-delete, pull to refresh, `gridColumns` breakpoints and the one-column accessibility switch, Dynamic Type caps other than the single addition in 3.5, hit areas, keyboard handling, Escape-to-close on web.
- **Copy:** no string changes.
- **Component APIs:** props stay as they are. The only addition is the optional `family` prop on `Text`. Token role names stay; only `onBrand` is added.
- **Repository rules:** no comments in code or config, no Python files, token classes only (no hex in components), Reanimated only in native files.

---

### 9.3 Implementation notes

Deviations and technical limits found while building. Each keeps to the principles above.

1. **Class conflicts resolve by CSS order, not by string order.** Uniwind and Tailwind apply two utilities for the same property in stylesheet order (for radii, `rounded-sm` beats `rounded-lg` and `rounded-full`; `rounded-xl` beats the rest). Components therefore never stack a default and an override for the same property: `Skeleton` only adds its default `rounded-sm` when the caller passes no `rounded-*`; `Button` picks one padding class per variant; cards that need padding 20 use `padded={false}` plus `p-5`. The README records the rule.
2. **Display text is styled in `Text` through `style`, not a font class.** `displayFontStyle()` sets the per-weight family (with the system stack as the web fallback), `fontWeight: "normal"` and the tracking. Tracking is also emitted as `--text-*--letter-spacing` for the web utilities.
3. **Web tab bar item height is 50, not 52.** The glass capsule's 1 px hairline counts toward the 64 pt `WEB_TAB_BAR_HEIGHT`, so items are 50 + 2 × 6 padding + 2 × 1 border = 64.
4. **Wordmark weight.** 3.1 lists Manrope 700 for the wordmark with a subtitle; 5.18 says 800 in both layouts. The component spec (5.18) was followed: 800 everywhere.
5. **Row focus ring.** `PressableScale` on web uses the inset ring when `scaleTo === 1` (rows, plain buttons and plain icon buttons, which also switch to an opacity press per 5.1/5.2) and the offset ring otherwise.
6. **Listing photo badge.** The solid `PhotoBadge` from 5.10 was built and then removed by the colour decision in 8.5; listing cards use the normal muted `Badge` as on `main`.
7. **Composer send glyph.** The iOS `send` glyph moved from `arrow.up.circle.fill` to `arrow.up`, because the `filled` 36 pt `IconButton` now draws the circle. The web glyph is unchanged.
8. **Photo page dots** sit in a small glass capsule with `label` / `labelTertiary` dots, so they read on any photo in both modes (the old `onTint` dot was near-black on photos in dark mode).
9. **Sell list** is a `FlatList`, so the inset-grouped look is drawn per item (rounded first and last rows, separator inset 88 to the title) instead of wrapping rows in `ListSection`, which would lose virtualisation.
10. **Order on Login / Register.** Social sign-in stays above the fields as today (6 lists it last) to keep focus order and the e2e flows unchanged. The legal links keep the small plain button style (`subheadline`) rather than `footnote`, because `Button` has no footnote size.
11. **Apple button** is 52 tall with a capsule corner (26) to match `large` buttons.
12. **Policy notice on the listing form** keeps its own view instead of `Banner`, because `Banner` is an `alert` live region and swapping would change what VoiceOver announces. It now matches the banner spacing and `subheadline` size.
13. **Centred plain links.** A `plain` `Button` takes `self-start` unless the caller passes a `self-*` class, so links in centred groups pass `self-center`: "Change photo" under the avatar on Edit profile, "Forgot password?" on Log in, and the links in `InlineLink` and `LegalLinks`. On Register the agreement sentence is centred and the Terms / Privacy Policy row is centred under it (the old `-ml-2` optical inset is gone). `e2e/tests/mobile/alignment.spec.ts` checks the three centres within 2 px.
14. **Not done here:** `docs/pdf/src/04-design-system.md` and `docs/assets/screens/*.png` still describe the old look; they need a docs pass and new captures.

## Open questions for the owner

All three were decided by the orchestrator (8.3). Kept for the record:

1. **App icon, splash and favicon PNGs.** Regenerate them in persimmon from the new SVG? It needs a raster step: a one-off export by the owner, or approval to add a dev-only Node tool. Until then, the home-screen icon stays sky blue.
2. **Sticky "Message seller".** Should listing detail pin "Message seller" in a bottom bar (common in marketplaces) instead of inline? This spec keeps it inline, because pinning changes layout around the web tab bar and needs owner approval.
3. **Custom font.** Is a custom display font acceptable under "feel like an iOS application"? If not, use the fallback in 8.3 (1).
