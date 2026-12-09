# Design system (`src/ui` + `src/theme`)

Import everything from `@/ui` and `@/theme`. Style with `className` using token classes only: never hex values, never `StyleSheet` colors. The live catalogue is the dev gallery at `/dev/gallery` (development builds, and any build where `EXPO_PUBLIC_APP_ENV !== "production"`), with System / Light / Dark / Both modes.

## Tokens (`src/theme/tokens.ts`)

Edit `tokens.ts`, then run `pnpm --filter @marketplace/mobile run tokens` and commit the regenerated `theme.generated.css`.

| Group | Classes / exports |
|---|---|
| Color roles | `bg`, `surface`, `elevated`, `glass`, `fill`, `skeleton`, `overlay`, `label`, `label-secondary`, `label-tertiary`, `separator`, `border`, `brand`, `tint`, `tint-muted`, `success` / `warning` / `danger` / `info` (+ `-muted`), `on-tint`, `on-success`, `on-warning`, `on-danger`, `on-info`. Use as `bg-surface`, `text-label-secondary`, `border-border`. JS: `useColorTokens()`. |
| Contrast | Every pair in `contrastPairs` is checked against WCAG AA by `contrast.test.ts` (4.5:1 text, 3:1 `border` and `brand`). Add a pair when you add a role. `brand` is decoration and large text only; text uses `tint`. |
| Type | `text-large-title`, `text-title1…3`, `text-headline`, `text-body`, `text-callout`, `text-subheadline`, `text-footnote`, `text-caption1`, `text-caption2` (Apple sizes and line heights). Prefer `<Text variant>`. |
| Spacing | 4-pt scale: `p-1` = 4, `p-4` = 16, `gap-6` = 24. |
| Radii / shadow | `rounded-sm/md/lg/xl/2xl/full` (4/10/16/20/28); `shadow-sm/md/lg`. |
| Motion | `durations`, `springs` (`snappy`, `gentle`, `bouncy`), `pressedScale`. |
| Layout | `zIndex`, `MIN_TARGET` (44), `hitSlopFor(visualSize)`, `fontScaleCaps`. |
| Appearance | `setAppearance("system" \| "light" \| "dark")`, `useColorSchemeName()`. |

## Components

| Component | Key props | Notes |
|---|---|---|
| `Text` | `variant`, `tone`, `weight`, `align` | Sets iOS `dynamicTypeRamp`; title variants are headers. |
| `Icon` | `name: IconName`, `size`, `color`, `accessibilityLabel` | SF Symbols on iOS, Material Symbols on web. Hidden unless labelled. Add new glyphs to `icons.ts`. |
| `Button` | `label`, `variant` filled/tinted/plain/destructive, `size`, `icon`, `loading`, `fullWidth` | Busy + disabled while loading. Haptic by variant. |
| `IconButton` | `icon`, `accessibilityLabel` (required), `variant`, `size`, `selected` | Always ≥ 44 pt via `hitSlop`. |
| `TextField` | `label`, `value`, `onChangeText`, `onBlur`, `ref`, `error`, `helper`, `secure`, `clearable`, `disabled` | Controller-ready: `{...field} onChangeText={field.onChange} error={fieldState.error?.message}`. |
| `SearchField` | `value`, `onChangeText`, `onSubmit`, `placeholder` | |
| `SegmentedControl` | `segments`, `value`, `onChange` | `tablist` / `tab` roles. |
| `Chip`, `FilterChip` | `label`, `onRemove` / `selected`, `onToggle` | |
| `List`, `ListSection`, `ListRow`, `ToggleRow`, `SectionHeader`, `SectionFooter` | `header`, `footer`; `title`, `subtitle`, `value`, `icon`, `accessory`, `destructive` | Inset-grouped; separators are automatic. |
| `Card` | `elevated`, `padded`, `onPress` | |
| `ListingCard` | `title`, `price`, `city`, `imageUrl`, `onPress`, `accessory`, `menuActions`, `badge` | Price via `formatPrice` (device locale). VoiceOver label "{title}, {price}, {city}". Put `HeartButton` in `accessory`. |
| `HeartButton` | `favorited`, `onToggle` | "Add to / Remove from favorites", `selected` state. |
| `Avatar`, `Badge` | `name`, `uri`, `size` / `count`, `label`, `dot`, `tone` | Badge caps Dynamic Type at 1.5. |
| `Skeleton`, `SkeletonText`, `SkeletonList`, `SkeletonGroup`, `ListingGridSkeleton` | | One `progressbar` "Loading"; shimmer stops with Reduce Motion. |
| `EmptyState`, `ErrorState` | `title`, `body`, `icon`, `action` / `error`, `kind`, `onRetry`, `copy` | `ErrorState` maps `errorCategory()` to copy; no retry for 401/403/404. |
| `Banner`, `OfflineBanner` | `tone`, `message`, `action`, `onDismiss` | |
| `showToast`, `dismissToast` | `message`, `tone`, `action`, `durationMs` | Announced to VoiceOver; toasts with an action stay while VoiceOver is on. |
| `confirm()` | `title`, `message`, `confirmLabel`, `destructive` → `Promise<boolean>` | Native `Alert`; web modal. |
| `showActionMenu()`, `MoreButton`, `ContextMenu`, `contextMenuProps()` | `actions: MenuAction[]` | Long-press opens an action sheet (iOS) or modal (web); actions are also VoiceOver custom actions. Always pair a long-press menu with a visible `MoreButton`. |
| `sheetOptions()`, `SheetScreen` | `detents`, `grabber` / `title`, `onDismiss` | `formSheet` on iOS; transparent modal with bottom sheet / centred dialog and Escape on web. |
| `GlassSurface` | `shape` rounded/capsule, `intensity`, `interactive` | Liquid Glass on iOS 26, blur below, `backdrop-filter` on web, solid with Reduce Transparency. Navigation and controls only. |
| `ScreenScroll`, `KeyboardScreen` | `onRefresh`, `padded` | Large-title insets, tab-bar clearance on web. |
| `PullToRefresh`, `useRefresh` | `onRefresh: () => Promise` | |
| `UIProvider` | | Mounted once in `app/_layout.tsx`; hosts toasts and web dialogs. |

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
  {(page) => <ListingGrid items={page.items} />}
</QueryState>
```

Order: cached data always wins (with an `OfflineBanner` when offline or paused), then error, then offline (no data), then loading. It accepts any TanStack-shaped result (`status`, `data`, `error`, `fetchStatus`, `refetch`) without importing TanStack.

## Do

- Use `Text` and token classes for every string and color; `useColorTokens()` only for native props (`tintColor`, `RefreshControl`).
- Give every icon-only control an `accessibilityLabel` and keep 44 pt targets (`hitSlopFor`).
- Respect Reduce Motion: animate through `PressableScale` or Reanimated with `useReducedMotion()`.
- Haptics only through `@/platform/haptics`.

## Don't

- Don't import `@/features/*`, `@/data/*` or `@tanstack/*` here; data arrives through props. (`ErrorState` uses the pure `errorCategory` from `@marketplace/api-client`.)
- Don't put `GlassSurface` behind content (cards, lists); it is for bars and floating controls.
- Don't cap Dynamic Type except on badges, counters and segmented controls.
- Don't write comments in code; lint fails.
