# Hydroloo

**Smarter Water. Stronger Communities.**

A React + TypeScript website and mobile-first Progressive Web App for community water intelligence and supporting filtration-system management. Desktop and mobile use one Supabase PostgreSQL database. No localStorage database, paid API, native app, or app-store account is required.

Live website: **https://hydroloo.pages.dev** · [Launch the app](https://hydroloo.pages.dev/app). The original filtration deployment was verified previously. Community-upgrade deployment status is tracked in [docs/COMMUNITY-UPGRADE.md](docs/COMMUNITY-UPGRADE.md).

## Community water intelligence upgrade

- Water Advisories: JSON/CSV validation and preview, original IDs, repeat detection, analytical flags, charts, geographic breakdowns and CSV export.
- Community Action Centre: simulated requests with sequential status histories and responses, optional explicit infrastructure associations and participation analytics.
- Existing systems, maintenance, quality records, issues, responsive layout and PWA remain available.
- Start with [HOW_TO_UPLOAD_DATA.txt](HOW_TO_UPLOAD_DATA.txt) and the original fictional [feed_in_data/sample_water_advisories.json](feed_in_data/sample_water_advisories.json).
- Import format: [public/advisory-data-dictionary.txt](public/advisory-data-dictionary.txt).
- The community tables use supabase/migrations/20261129070842_community_water_intelligence.sql. Existing community installations need only [20261129080100_advisory_type_none.sql](supabase/migrations/20261129080100_advisory_type_none.sql) for the import compatibility fix. Do not rerun setup.sql or reset existing data.
- Deployment and test status for this upgrade: [docs/COMMUNITY-UPGRADE.md](docs/COMMUNITY-UPGRADE.md).

## What works

- Public Home, About, Features, SDG 6, Mobile App, and Demo pages.
- Shared public judge workspace, no registration required, with fictional Systems A, B, and C.
- Search/filter, create, edit, view, and delete systems. Deleting a system confirms cascading removal of its records.
- Scheduled, completed, cancelled, upcoming, and overdue maintenance; database triggers recalculate dates after insert, edit, move, and delete.
- Water-quality history with units, method, source, and source-attributed verification references.
- Issues with priorities, status, and resolution notes.
- Record-derived dashboard, date-filtered reports, accessible charts, and formula-safe CSV export.
- Realtime invalidation plus refresh on focus, reconnect, successful writes, and every 30 seconds while visible.
- Optimistic edit/delete checks against server timestamps; a stale edit displays a conflict rather than overwriting a newer one.
- Responsive sidebar/bottom navigation, native modal focus handling, labels, loading/error/empty states, manifest, icons, and offline help.

## Important product limits

Hydroloo organizes recorded information. It is not a purification device, laboratory, certification authority, or substitute for qualified professionals. It does not independently verify drinking-water safety. Service completion and measurements must never be treated as safety certification.

**Every record in the public demonstration is fictional**, including newly created records and source/verification labels. All visitors can edit or delete this demo data. Never enter personal, confidential, or real operational information.

## Run locally

Prerequisites: Node.js 22.12+ (tested with 26.13), npm, and a free Supabase project. No Docker is required for the hosted-backend development workflow.

```sh
git clone <your-github-repository-url>
cd <repository-directory>
npm ci
```

If working from this delivered directory, start with `npm ci`. A GitHub remote is not required to run or deploy the application; see [source control](docs/DEPLOYMENT.md#source-code-on-github).

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from Supabase Project Settings / API keys. Use the **publishable** key, never a secret or service-role key.
3. In a **new dedicated** Supabase project's SQL Editor, run `supabase/setup.sql` once. This combines the initial migration and fictional seed data. Do not run both setup.sql and the migration separately on the same database.
4. Start the app:

```sh
npm run dev
```

Open **http://127.0.0.1:4179**. This dedicated port avoids collisions with other local apps. Windows PowerShell with restricted script execution can use `npm.cmd` and `npx.cmd` instead of `npm` and `npx`.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4180
```

The development server does not register a service worker. The production preview does. A real phone needs the public HTTPS URL for installation; localhost on a phone points to the phone, not this computer.

### Environment variables

| Variable                        | Purpose                                                            |
| ------------------------------- | ------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`             | Public Supabase HTTPS project origin                               |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public publishable key; legacy anon JWT accepted for compatibility |
| `VITE_ENABLE_REALTIME`          | `true` by default; set `false` to use polling/focus refresh alone  |
| `HYDROLOO_TEST_URL`             | Test-runner only: URL for testing a preview or public deployment   |

Vite exposes `VITE_*` values in the browser. These public settings are not privileged credentials. **Never add a service-role key, `sb_secret_*`, database password, or management token to a VITE variable.** `.env.local` is ignored by Git. The client rejects secret keys and privileged JWT roles. Changing frontend configuration requires rebuilding and redeploying.

## Database setup and security

See [architecture and access controls](docs/ARCHITECTURE.md).

- The migration is in `supabase/migrations/20261128040121_hydroloo.sql`.
- `supabase/seed.sql` seeds fictional records with stable IDs and relative dates; it is safe to re-run and leaves existing IDs unchanged.
- `supabase/setup.sql` is the initial one-shot SQL Editor installation bundle.
- `supabase/reset-demo.sql` clears **only** the fixed demo organization’s systems; follow it with `seed.sql`. Only a database administrator should run a reset, after ensuring judges are not editing. It deletes demo changes permanently.
- Every exposed table has Row Level Security. Composite foreign keys prevent records from being attached to another tenant’s system.
- Public `anon` and authenticated visitors can access only the fixed demo organization plus, for provisioned signed-in users, their own organization according to their role.
- Profiles/membership cannot be modified through the public API. No `SECURITY DEFINER` functions or frontend privileged keys are used.
- Private organization administration/sign-in screens are not part of this public-demo release. The schema and policies support administrator-provisioned membership; do not treat the demo UI as a production private-tenant application.

Realtime publication is added by the migration when `supabase_realtime` exists. Polling/focus refresh remains functional if Realtime is disabled or unavailable.

## Maintenance rules

Dates use UTC calendar days, stored as PostgreSQL `date` values. Last maintenance is the most recent **completed** record, ordered by service date then creation time and ID. Next service uses that record’s explicit recommendation, or its service date plus the system interval. Without completed history, installation date plus interval is used. Blank next-service fields deliberately mean “use the configured interval”.

A date before today is overdue; today through seven days ahead is due. Inspection and inactive equipment states take precedence in the system badge. Scheduling totals include inspection systems but exclude inactive systems. A planned maintenance record is a separate task and does not update the system’s completed-service history. The UI never presents any of these statuses as a drinking-water safety result.

## Testing

```sh
npm test
npm run test:db
npm run build
npx playwright install chromium webkit
# Keep the dev server running in another terminal:
npm run test:e2e
```

Unit tests cover validation, calendar arithmetic, status boundaries, and CSV injection prevention. Database tests run the actual SQL migration and seed in PGlite (PostgreSQL compiled to WASM), including tenant isolation and trigger behavior. PGlite is **only a test dependency**, never an application data source.

Browser acceptance tests use the **real configured Supabase backend**. They create clearly named fictional QA systems and clean up only those IDs, including child records. Run tests only against the demo project. [Testing details and limits](docs/TESTING.md).

## Deploy for free

Follow [the full deployment guide](docs/DEPLOYMENT.md). This app is a static Vite build on Cloudflare Pages; its backend remains Supabase. No Cloudflare Functions, paid domain, paid API, or subscription is necessary for the intended demonstration.

```sh
npm run build
npx wrangler login
npx wrangler pages deploy dist --project-name hydroloo --branch main
```

Use the actual project name from your Cloudflare account; another account may need a different available name. The latest CLI may offer a Workers conversion when creating new projects; this project was explicitly created using static Pages hosting. Subsequent deployments reuse it.

## Install on a phone

Open the public HTTPS URL and launch the app. On iPhone/iPad Safari: Share → Add to Home Screen → Add. On Android Chrome: browser menu → Install app or Add to Home screen. Desktop supporting browsers offer installation in their address bar. A regular browser tab works when installation is not offered.

The service worker only caches an offline help page. It does **not** cache database responses or queue offline mutations. The app blocks saves while offline. No offline operation is represented as synchronized.

## Free-tier conditions and known limits

See [current free-tier requirements](docs/FREE-TIERS.md). Free tiers have quotas and are not promises of permanent free availability. Supabase may pause inactive projects; restore/check your project before the judging session. Public editing permits vandalism and consumes shared quotas. Keep an administrator able to restore the demo and monitor usage.

Other limits: no sensor telemetry, notifications, immutable audit trail, real lab validation, or measured SDG impact. Realtime can lag; fallback refresh is at most approximately 30 seconds while the page is visible, excluding outages. Background tabs resume refresh when focused. Concurrent inserts are allowed; edits and deletes use timestamp conflict checks. Simultaneous multi-client load has not been stress-tested. Real iOS/Android hardware installation should be checked by the project owner in addition to WebKit/Chromium emulation.

## Project layout

```text
src/components/     Shared interface, modal forms, installation instructions
src/pages/          Public site and application routes
src/lib/            Shared validation/types, scheduling, Supabase service, store
public/             Manifest, service worker, icons, headers, SPA fallback
supabase/           Migration, seed, setup and administrator reset scripts
scripts/            Database test harness and icon generation
tests/              Unit and real-backend browser acceptance tests
docs/               Architecture, hosting, quotas, and verification evidence
```
