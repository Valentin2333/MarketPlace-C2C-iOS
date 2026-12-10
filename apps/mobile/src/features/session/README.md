# `features/session`

The base feature: who is signed in, the cold-start restore (SYS-01), the suspended gate (SYS-02) and the update gate (SYS-05). Every other feature may import it; it imports no feature. Import only from `@/features/session`.

## Public API

| Export | What it does |
|---|---|
| `useSession()` | `{ status, user, isAdmin }`. `status` is `"restoring" \| "signedOut" \| "signedIn" \| "banned"`. `user` is the session snapshot `{ id, role, name, avatarUrl }`, plus `email`, `city` and `emailVerified` once `/auth/me` has answered. `isAdmin` is true only for a signed-in admin. |
| `useRequireAuth()` | Returns `requireAuth(options?) => Promise<boolean>`. Signed in: `true`. Guest: pushes `/login?returnTo=…` and resolves `false`. Banned: `false`. While restoring it waits for the restore first. |
| `<SignedInOnly fallback>` | Renders `children` only for `status === "signedIn"`, else `fallback` (default `null`). |
| `signOut()` | Best-effort `POST /auth/logout`, then clears the refresh token, the session snapshot, the query cache and the persisted cache. Never throws for a network failure. |
| `useAuthActions()` | `{ signIn, signOut, markBanned, updateUser }`. `signIn(tokens, user)` is for T4a after login, register-verify or Google: pass `null` for `tokens` when the call went through `api.auth.*` (the api-client already stored them). `updateUser(patch)` after a profile change. |
| `parseReturnTo(value)`, `returnToOrDefault(value)` | Validate a `returnTo` param (see below). |
| `LOGIN_PATH`, `REGISTER_PATH`, `DEFAULT_RETURN_TO` | `/login`, `/register`, `/listings`. |
| `SessionProvider`, `SessionGate` | Mounted once by `app/_layout.tsx`. Features don't use them. |

```tsx
const requireAuth = useRequireAuth();
const onMessageSeller = async () => {
  if (!(await requireAuth())) return;
  router.push(`/messages/${listing.id}/${listing.seller.id}`);
};
```

## The `returnTo` contract

- `useRequireAuth()` and the session-expired handler push `{ pathname: "/login", params: { returnTo } }`. `returnTo` is the current pathname, or the `returnTo` the caller passed.
- A valid `returnTo` is an in-app path: it starts with a single `/`, has no scheme, backslash or control characters, and is not `/login` or `/register`. Anything else falls back to `/listings`.
- The login and register screens (T4a) read the param with `parseReturnTo(useLocalSearchParams().returnTo)`. After `signIn` they `router.dismissTo` / `router.replace` that path, or just dismiss the sheet when it is `null`.
- Only the path is kept: query strings are dropped unless the caller passes a full `returnTo` itself.
- Intents (favourite, report, …) are not replayed automatically yet; the user lands back on the screen and taps again.

## Lifecycle

- **Restore:** `SessionProvider` reads the refresh token and the snapshot. No token means `signedOut` at once. Otherwise it calls `api.restoreSession()`. The splash stays up until that answers or 3 s pass; after 3 s the cached snapshot user is shown and the answer is applied when it arrives. A rejected refresh signs out quietly; a network error keeps the cached user (read-only) and retries on the next foreground. The first launch after an install clears Keychain leftovers.
- **Foreground:** re-checks `/auth/me` when the last check is older than 60 s (ban detection).
- **Session expired mid-session:** caches are cleared, a toast says "Your session expired. Log in again to continue." and the app pushes `/login` with the current route as `returnTo`.
- **Banned** (token role claim, `403 ACCOUNT_BANNED` or WebSocket 4403): the root renders the suspended screen with Contact support (`mailto:support@marketplace.bg`) and Log out only.
- **Update required:** `getUpdateStatus(appVersion, config)` is `"required"` → full-screen "Update required". Native: Update (App Store placeholder until the App Store id exists). Web: Reload. It wins over the suspended screen and works for guests.
- **Realtime** connects only while signed in, foregrounded and online (`useRealtimeLifecycle` in `src/data`).
