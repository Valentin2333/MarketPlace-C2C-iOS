# Design system (`src/ui` + `src/theme`)

Import everything from `@/ui` and `@/theme` (the gallery is not in the barrel: routes import it from `@/ui/gallery`). Style with `className` using token classes only: never hex values, never `StyleSheet` colors. The live catalogue is the dev gallery at `/dev/gallery` (only when `EXPO_PUBLIC_APP_ENV` is `local`, `demo` or `staging`; unset means `local`), with System / Light / Dark / Both modes.

## Tokens (`src/theme/tokens.ts`)

Edit `tokens.ts`, then run `pnpm --filter @marketplace/mobile run tokens` and commit the regenerated `theme.generated.css`.

| Group | Classes / exports |
|---|---|
| Color roles | `bg`, `surface`, `elevated`, `glass`, `fill`, `skeleton`, `overlay`, `label`, `label-secondary`, `label-tertiary`, `separator`, `border`, `brand`, `on-brand`, `tint`, `tint-muted`, `success` / `warning` / `danger` / `info` (+ `-muted`), `on-tint`, `on-success`, `on-warning`, `on-danger`, `on-info`. Use as `bg-surface`, `text-label-secondary`, `border-border`. JS: `useColorTokens()`. |
| Contrast | Every pair in `contrastPairs` is checked against WCAG AA by `contrast.test.ts` (4.5:1 text, 3:1 `border`, `brand` and `onBrand` on `brand`). Add a pair when you add a role. `brand` (persimmon) is the brand mark only; text and actions use `tint` (pine teal). The full palette and its rationale are in `docs/design/DESIGN.md`. |
| Type | `text-large-title`, `text-title1…3`, `text-headline`, `text-body`, `text-callout`, `text-subheadline`, `text-footnote`, `text-caption1`, `text-caption2`. Display roles (`largeTitle`, `title1…3`) use Manrope 700/800 with tight tracking; `headline` and smaller use the system font with Apple's sizes. Prefer `<Text variant>`; `family="display"` puts a text-sized string (a price) in Manrope. |
| Spacing | 4-pt scale: `p-1` = 4, `p-4` = 16, `gap-6` = 24. |
| Radii / shadow | `rounded-sm/md/lg/xl/2xl/full` (6/12/18/24/32); `shadow-sm/md/lg` (warm-tinted). `continuousCorners` adds iOS squircle corners. Never combine two `rounded-*` (or two utilities for the same property) in one `className`: the CSS order, not the string order, decides. |
| Motion | `durations`, `springs` (`snappy`, `gentle`, `bouncy`), `pressedScale`. |
| Layout | `zIndex`, `MIN_TARGET` (44), `hitSlopFor(visualSize)`, `fontScaleCaps`. |
| Appearance | `setAppearance("system" \| "light" \| "dark")`, `useColorSchemeName()`. |

## Components

| Component | Key props | Notes |
|---|---|---|
| `Text` | `variant`, `tone`, `weight`, `family`, `align` | Sets iOS `dynamicTypeRamp`; title variants are headers. With Manrope the weight picks the file (`bold` = 800, others = 700) and `fontWeight` is `normal`. |
| `Icon` | `name: IconName`, `size`, `color`, `accessibilityLabel` | SF Symbols on iOS; inline SVG paths of Material Symbols on web (no font download). Hidden unless labelled. Add a glyph to `icons.ts`, then run `pnpm --filter @marketplace/mobile icons` to regenerate `icons.web.paths.ts`. |
| `Button` | `label`, `variant` filled/tinted/plain/destructive, `size`, `icon`, `loading`, `fullWidth` | Busy + disabled while loading. Haptic by variant. |
| `IconButton` | `icon`, `accessibilityLabel` (required), `variant`, `size`, `selected` | Always ≥ 44 pt via `hitSlop`. |
| `TextField` | `label`, `value`, `onChangeText`, `onBlur`, `ref`, `error`, `helper`, `secure`, `clearable`, `disabled` | No `onChange` prop: wire react-hook-form as shown below. |
| `SearchField` | `value`, `onChangeText`, `onSubmit`, `placeholder` | |
| `SegmentedControl` | `segments`, `value`, `onChange` | `tablist` / `tab` roles. |
| `Chip`, `FilterChip` | `label`, `onRemove` / `selected`, `onToggle` | |
| `List`, `ListSection`, `ListRow`, `ToggleRow`, `SectionHeader`, `SectionFooter` | `header`, `footer`; `title`, `subtitle`, `value`, `icon`, `accessory`, `destructive` | Inset-grouped; separators are automatic. |
| `Card` | `elevated`, `padded`, `onPress` | |
| `ListingCard` | `title`, `priceText`, `city`, `imageUrl`, `onPress`, `accessory`, `menuActions`, `badgeLabel`, `badgeTone` | Memoised. The feature formats the price. VoiceOver label "{title}, {price}, {city}, {badge}". Put `HeartButton` in `accessory`. Pass stable `onPress`/`menuActions` (`useCallback`/`useMemo`) or the memo is wasted. |
| `ListingGrid`, `ListingGridLoading` | `data`, `keyExtractor`, `renderItem`, `onEndReached`, `loadingMore`, `loadMoreError`, `onRetryLoadMore`, `onRefresh`, `header`, `columns` | FlashList. 2–5 columns by measured width, 1 at accessibility text sizes. A failed next page shows "Couldn't load more." with Retry and pauses `onEndReached`. Keep `renderItem`, `keyExtractor` and `onEndReached` stable. |
| `HeartButton` | `favorited`, `onToggle` | "Add to / Remove from favorites", `selected` state. |
| `Avatar`, `Badge` | `name`, `uri`, `size` / `count`, `label`, `dot`, `tone` | Badge caps Dynamic Type at 1.5. |
| `Skeleton`, `SkeletonText`, `SkeletonList`, `SkeletonGroup`, `ListingGridSkeleton` | | One `progressbar` "Loading"; shimmer stops with Reduce Motion. |
| `EmptyState`, `ErrorState` | `title`, `body`, `icon`, `action` / `kind: ErrorKind`, `message`, `onRetry`, `retrying`, `copy` | `ErrorKind` is defined here; `src/data/errors.ts` (`describeApiError`) maps `ApiError` to `{ kind, serverMessage }`. No retry for unauthorized/forbidden/not_found. |
| `Banner`, `OfflineBanner` | `tone`, `message`, `action`, `onDismiss` | |
| `showToast`, `dismissToast` | `message`, `tone`, `action`, `durationMs`, `dismissLabel` | Announced to VoiceOver; toasts with an action get a close button and stay while VoiceOver is on. Above sheets on iOS (`FullWindowOverlay`). |
| `confirm()` | `title`, `message`, `confirmLabel`, `destructive` → `Promise<boolean>` | Native `Alert`; web modal. |
| `showActionMenu()`, `MoreButton`, `ContextMenu`, `contextMenuProps()` | `actions: MenuAction[]` | Long-press opens an action sheet (iOS) or modal (web); actions are also VoiceOver custom actions. Always pair a long-press menu with a visible `MoreButton`. |
| `sheetOptions()`, `SheetScreen` | `detents`, `grabber` / `title`, `onDismiss` | `formSheet` on iOS; transparent modal with bottom sheet / centred dialog and Escape on web. |
| `GlassSurface` | `shape` rounded/capsule, `intensity`, `interactive` | Liquid Glass on iOS 26, blur below, `backdrop-filter` on web, solid with Reduce Transparency. Navigation and controls only. |
| `ScreenScroll`, `KeyboardScreen` | `onRefresh`, `padded` | Large-title insets, tab-bar clearance on web. |
| `PullToRefresh`, `useRefresh` | `onRefresh: () => Promise` | |
| `UIProvider` | `describeError` | Mounted once in `app/_layout.tsx` with `describeApiError`; hosts toasts and web dialogs and provides the error describer to `QueryState`. |

## `QueryState` (use on every data screen)

```tsx
const query = useListingsQuery(params);
<QueryState
  query={query}
  offline={!isOnline}
  isEmpty={(page) => page.items.length === 0}
  loading={<ListingGridSkeleton />}
  empty={{ icon: "heart", title: "No favorites yet", action: { label: "Browse", onPress } }}
  errorCopy={{ not_found: { title: "Listing gone", body: "This listing is no longer available." } }}
>
  {(page) => <ListingGrid data={page.items} keyExtractor={listingKey} renderItem={renderListing} />}
</QueryState>
```

Order: cached data always wins (with an `OfflineBanner` when offline or paused, or a danger `Banner` with Retry when a refetch failed), then error, then offline (no data), then loading. A retry after an error with no data keeps the error card with a busy Retry button instead of flashing the skeleton. Errors are described by the `describeError` prop, else by `UIProvider`'s. It accepts any TanStack-shaped result (`status`, `data`, `error`, `fetchStatus`, `refetch`) without importing TanStack.

## Forms (react-hook-form + zod)

```tsx
<Controller
  control={control}
  name="email"
  render={({ field, fieldState }) => (
    <TextField
      label="Email"
      name={field.name}
      ref={field.ref}
      value={field.value}
      onChangeText={field.onChange}
      onBlur={field.onBlur}
      error={fieldState.error?.message}
    />
  )}
/>
```

Don't spread `{...field}`: its `onChange` is not a text callback. `TextField.form.test.tsx` covers this with `zodResolver`.

## Do

- Use `Text` and token classes for every string and color; `useColorTokens()` only for native props (`tintColor`, `RefreshControl`).
- Give every icon-only control an `accessibilityLabel` and keep 44 pt targets (`hitSlopFor`).
- Respect Reduce Motion: animate through `PressableScale` or Reanimated with `useReducedMotion()`.
- Haptics only through `@/platform/haptics`.

## Don't

- Don't import `@/features/*`, `@/data/*`, `@marketplace/api-client` or `@tanstack/*` here; data arrives through props. `pnpm lint` runs `tooling/scripts/check-boundaries.ts`.
- Don't import Reanimated in a file that web resolves: give it a `.web.tsx` CSS-transition sibling (see `PressableScale`, `SkeletonBlock`, `HeartButton`, `overlay/ToastFrame`).
- Don't put `GlassSurface` behind content (cards, lists); it is for bars and floating controls.
- Don't cap Dynamic Type except on badges, counters, tab-bar labels and the `BrandTitle` header (1.5, like iOS navigation titles).
- On web, pressables get `focusRing` (or `focusRingInset` for rows and tab items) from `cx.ts`; `PressableScale` applies it for you.
- Don't write comments in code; lint fails.

## Licences

Web icons in `icons.web.paths.ts` are glyph outlines from Material Symbols by Google, Apache License 2.0 (https://github.com/google/material-design-icons/blob/master/LICENSE). iOS uses SF Symbols through `expo-symbols`, under Apple's terms for use in apps on Apple platforms. Manrope (display type) by The Manrope Project Authors, SIL Open Font License 1.1, loaded from `@expo-google-fonts/manrope` (only the 700 and 800 files).

The app icon, splash mark and favicon are rendered from `assets/images/brand-mark.svg` with `pnpm --filter @marketplace/mobile brand-assets` (Playwright from the e2e package, no raster tools).
