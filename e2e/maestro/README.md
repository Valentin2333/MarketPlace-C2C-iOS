# Maestro flows

These iOS end-to-end flows are written now and run later. They need a simulator build, which needs macOS or EAS. They haven't been run yet, so expect selector fixes when the screens land.

| Flow | Journey | What it does |
|---|---|---|
| `flows/login.yaml` | J6b | Clean launch → Profile → Log in → email + password → signed-in profile shows "Demo Buyer" |
| `flows/browse-favorite.yaml` | J1 / J4 | Log in → Browse → open "iPhone 14, 128 GB" → Add to favorites → it shows on Favorites → remove it again, so the flow can run again |

## Selectors

The flows select by visible text and accessibility label, the same names the RNTL tests (`getByRole(..., { name })`) and the Playwright specs use. Use `id:` (a `testID`) only when no label works. The feature agent adds the `testID`, and the flow notes why in its `name`.

## Data

The values match the e2e seed (`e2e/fixtures/data.ts`): `demo@example.com`, the seed password, and the seeded listing titles.

- **Local API:** run `pnpm --filter @marketplace/e2e stack`. It starts Postgres, the seed, the API on port 4610 and the web builds. Then point a development build at `http://<LAN-IP>:4610`.
- **Demo API:** pass the demo password: `maestro test -e PASSWORD=... flows/`.

## Running later

```sh
maestro test e2e/maestro/flows/
maestro test -e APP_ID=com.marketplacec2c.app.dev e2e/maestro/flows/login.yaml
```

On EAS Workflows, add a `maestro` job after a `preview-simulator` build. Expo's guide: https://docs.expo.dev/eas/workflows/examples/e2e-tests/. `APP_ID` defaults to the preview bundle id, `com.marketplacec2c.app.preview`.
