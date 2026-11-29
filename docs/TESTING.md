# Verification evidence

## Automated checks

- `npm test`: 53 tests, including the unchanged original feed_in_data JSON/CSV, shared enum and Sample/Boolean normalization, missing/none/unknown distinctions, malformed inputs, duplicate fingerprints and existing domain checks.
- `npm run test:db`: 34 checks against the actual SQL migrations in PGlite. Covers public/private isolation, composite foreign keys, invalid inputs, parent-schedule recalculation, community request histories, and none/unknown/null persistence.
- `npm run build`: strict TypeScript compilation and production Vite build.
- `npm run test:e2e`: Chromium and WebKit browser checks. Existing app tests and advisory-live.spec.ts use hosted Supabase; community.spec.ts uses a test-only PGlite REST bridge for deterministic failed-save and retry coverage. The bridge never ships in the app.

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

## Community importer production release — 29 November 2026

Deployed build: https://6e2096bb.hydroloo.pages.dev
Production origin: https://hydroloo.pages.dev

- 53 unit tests, 34 database checks and the production TypeScript/Vite build passed.
- All 7 browser tests passed against the production origin (6 use hosted Supabase; the failed-save regression uses the documented test-only Postgres bridge).
- The unchanged feed_in_data CSV imported six advisory rows into hosted Supabase. JSON normalized identically and was correctly recognized as six exact repeats. Every saved advisory field was compared to the normalized original inputs.
- The none constraint migration was applied by the project owner and verified through successful hosted persistence of both original None records.
- Saved community requests completed Submitted → Acknowledged → Under Review → Responded → Resolved, and their simulated responses were retrieved after reload in a separate phone-sized browser context.
- Existing filtration CRUD, cross-device synchronization, conflict handling, automatic refresh, Chromium and WebKit layouts, CSV export and offline handling passed. A homepage button-wrapping regression was fixed before deployment.
- Production HTTP checks returned 200 for /, /app, /app/systems, /app/advisories, /app/community, the manifest, service worker and icons.
- The production HTML references the current built entry asset. Both production sample downloads match the original input files byte-for-byte. CSP is present; service-worker readiness and honest offline fallback passed.
- Screenshots from the production run are in test-results/normalization-advisories-mobile.png and test-results/normalization-request-mobile.png. Browser emulation does not replace physical-device installation testing.

## Advisory deletion production release — 29 November 2026

- Cloudflare project `hydroloo`, environment **Production**, branch `main`: deployment `d1db8685-fb01-4661-88d9-9469cc3faa77` (https://d1db8685.hydroloo.pages.dev).
- 61 unit tests, 44 database checks and a fresh TypeScript/Vite production build passed.
- All 9 browser tests passed against the production build: 7 use hosted Supabase; 2 use the isolated PostgreSQL bridge for controlled failures/protected-record checks.
- Fresh desktop/mobile browser contexts verified the exact current build at https://hydroloo.pages.dev/, https://hydroloo.pages.dev/app and https://hydroloo.pages.dev/app/advisories. Demo management, row selection, Select All, selected counts, bulk deletion, confirmation and cancellation are publicly present.
- The owner applied `20261129153153_advisory_demo_deletion.sql`. The live deletion test verified single/bulk deletion, failure/retry, cancellation, reimport, retained advisory association/response history, updated analytics and automatic cross-device disappearance. It deleted only its own unique fictional QA rows and compared all pre-existing active advisory data before/after without differences.
- Existing original JSON/CSV normalization and duplicate detection, community lifecycle, filtration CRUD, rejected/stale saves, synchronization, responsive layouts and offline behavior passed.
- Production routes returned HTTP 200. HTML and service-worker cache revalidation passed, public HTML matches the newly built asset, service worker v4 activated with no old Hydroloo caches, and offline help remains functional. Original sample downloads remain byte-identical to `feed_in_data`.
- No remaining deployment or database actions. Physical-device Home Screen installation was not part of the browser automation.

## Advisory display and filtering production release — 29 November 2026

- Final Cloudflare deployment `c6fc3106-d267-40bd-b013-ab36370e6e99`, project `hydroloo`, **Production**, branch `main`; immutable URL https://c6fc3106.hydroloo.pages.dev.
- 64 unit tests, 44 database checks, the production build and all 10 browser tests passed. The final browser suite ran against https://hydroloo.pages.dev (8 hosted Supabase tests; 2 isolated PostgreSQL bridge tests).
- Every active hosted record's table badge was compared with its stored advisory type. All six original sample popups matched their corresponding stored values. None remains distinct from Unknown; null and explicit unknown types share one chart/filter category without changing stored data.
- Desktop and mobile tests verified keyboard-accessible chart selection, exact chart/table counts, automatic table scrolling/focus, the type dropdown and Clear Filters. Live import/deletion/reimport tests confirmed chart counts update with active records. Existing records and community histories remain preserved.
- Recommendations and CSV exports now name the specific missing fields. Original-sample assertions cover missing advisory type, issue date, source agency and last update date.
- The importer regression now queries active records, excluding preserved archived copies after legitimate deletion/reimport. No archive rows were removed to satisfy tests.
- Fresh desktop/mobile sessions verified current built assets at `/`, `/app` and `/app/advisories`. HTTP/cache checks passed; service worker v5 activated with no old Hydroloo caches, and offline help passed.
- No database migration or owner action required. Existing advisory_type fields and constraints already support the displayed values.

## Immediate advisory request production release — 29 November 2026

- Cloudflare production deployment `f72f9082-f063-46a5-8484-bb18ab2fe507`, project `hydroloo`, branch `main`, verified at https://hydroloo.pages.dev.
- Clicking Submit community request in an active advisory now saves a simulated updated-information request immediately, using the actual advisory details and an explicit advisory_id association. A verified Supabase read-back precedes the saved confirmation. The tracking view shows the current status explicitly; new requests start Submitted. Write a custom request preserves the editable flow.
- The Community Action Centre lists newest requests first, labels associated advisories, supports advisory-ID/location searches, and provides View in request list with focus/scroll to the saved entry. Verified receipts remain visible if a subsequent general refresh fails. Successful custom drafts are cleared; failed requests retain their ID for safe retry.
- 66 unit tests, 44 database checks, production build and all 11 production browser tests passed. The new test submitted requests for all six original sample advisories, verified stored associations/content and no operator updates, and retrieved Submitted status after reload in a separate mobile browser context. A deliberately lost acknowledgement after a successful server insert was retried using the same UUID without a duplicate request.
- Existing imports, type display/chart filtering, deletion/reimport, preserved histories, operator responses, synchronization and PWA regressions passed. The actual public build and service-worker v6 activation/cache revalidation were verified; offline help remains functional.
- No new migration, credentials or owner action required. The existing community_requests and request_updates schema already represents Submitted through a saved request with no subsequent operator updates.
