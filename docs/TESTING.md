# Verification evidence

## Automated checks

- `npm test`: 7 tests for calendar arithmetic, due/overdue boundaries, required input, invalid dates, source-attributed verification, resolution notes, and CSV formula escaping.
- `npm run test:db`: 22 checks against the actual SQL migration in PGlite. Covers public/private isolation, multiple tenants, roles, blocked profile escalation, composite foreign keys, invalid inputs, parent-schedule recalculation, and cascading deletion.
- `npm run build`: strict TypeScript compilation and production Vite build.
- `npm run test:e2e`: Chromium and WebKit browser checks against the real configured Supabase project. No mocked database responses or browser-local data store.

The cross-context test creates a named fictional QA system on a phone-sized browser context, checks it after reload and on an independent desktop context, writes maintenance on mobile, writes quality data on desktop, reads both across contexts, resolves an issue, edits the system, exports CSV, and confirms cascade deletion. Only test-created IDs are cleaned up. Use a demonstration backend when running it.

The public-pages test loads all website routes, launches the actual app, checks app routes, and verifies the manifest and icons. The WebKit test checks phone-width overflow, navigation, and disabled offline saves.

## Run against a public deployment

PowerShell:

```powershell
$env:HYDROLOO_TEST_URL = 'https://hydroloo.pages.dev'
npm.cmd run test:e2e
```

The test runner also reads `.env.local` for setup/cleanup. It must point at the same backend as the public site. Do not supply private-tenant credentials. Tests write only fictional demo records.

## Manual acceptance on physical devices

1. Open the production app in iPhone Safari and Android Chrome.
2. Add a fictional system or maintenance record and save.
3. Open the same public app on a different device, wait for automatic refresh or refocus, and locate it.
4. Make a reverse-direction edit and verify it appears.
5. Refresh both pages and verify persistence.
6. Install from the browser’s Home Screen menu and launch the installed icon.
7. Disconnect the network and confirm no save can appear successful; reconnect and refresh.

Browser emulation does not prove native installation behavior on every operating-system/browser version. Physical-device PWA installation remains an owner check.

## Release status

Local build and SQL validation passed. Real-backend desktop/mobile CRUD, cross-context reads, deletion, and WebKit/offline checks passed before publication. Production deployment verification is recorded below once the hosting service returns a live deployment.

## Public deployment verified

Verified on 2026-11-28 UTC (2026-11-27 America/Toronto):

- Public website: https://hydroloo.pages.dev
- Public app: https://hydroloo.pages.dev/app
- Latest immutable deployment: https://55036eb0.hydroloo.pages.dev
- All 5 browser acceptance tests passed against the public production origin, including automatic refresh without manual intervention, independent mobile/desktop contexts, persistence, CRUD, CSV export, offline save prevention, and rejected/stale saves.
- 7 unit tests, 22 database checks, and the production build passed.
- Public routes, manifest, service worker, and both PNG icon sizes returned HTTP 200; CSP was present.
- The service worker activated on the public HTTPS origin. Offline navigation displayed the connection-help page successfully after correcting Cloudflare’s extensionless-HTML redirect behavior.
- The final service-worker-only fix was verified with `node scripts/verify-production.mjs`; application bundles did not change from the successful five-test production run.

No physical iPhone or Android device was controlled during automated testing. Home Screen installation on actual devices remains a manual owner check. Git is initialized locally; a GitHub remote has not been configured or pushed.
