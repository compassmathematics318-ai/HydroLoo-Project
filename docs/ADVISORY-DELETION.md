# Fictional advisory deletion

Open https://hydroloo.pages.dev/app/advisories and enable **Demo management mode**. Select individual rows, or use **Select All** for the matching fictional rows. The count includes selections hidden by filters. Click **Delete Selected Records**, review the count and optional record list, then **Confirm Deletion**. **Cancel** makes no database request. Records without an explicit fictional designation cannot be selected.

Deletion removes records from active lists, duplicate detection, analytics and recommendations on all devices. Refresh, Supabase Realtime and the existing 30-second foreground polling retrieve the changed state. Historical advisory copies remain attached to community requests; responses and status histories are preserved. Reimporting a deleted original creates a new internal identity while preserving its original record ID and informational content.

## Database prerequisite

Run the entire `supabase/migrations/20261129153153_advisory_demo_deletion.sql` in the Hydroloo Supabase SQL Editor using **New query → Run**, after the earlier migrations. This incremental migration does not reset or remove existing data. It adds `deleted_at`, active-row uniqueness, an atomic deletion RPC, RLS, immutable-history checks and protection against new requests referencing archived advisories.

Only explicitly fictional rows in the existing public demo organization can be deleted. Demo management is a public hackathon capability, not a private authenticated operator role. Private tenant rows and false/unknown sample designations are protected by database policies. No service-role credentials are used. Hard deletion is not granted. Archived rows remain readable for history.

The RPC requires confirmation and 1–2,000 distinct IDs. If any selected row is protected, already deleted, missing or inaccessible, the entire transaction fails without partial deletion. Errors retain selection and offer retry; an ambiguous network failure is never presented as success. Refresh before retrying an ambiguous result.

## Verification

`npm.cmd run check` includes service tests and PostgreSQL deletion checks. `npx.cmd playwright test tests/e2e/advisory-deletion.spec.ts` exercises the UI against hosted Supabase using unique temporary fictional records. It verifies selection, cancellation, injected failure and retry, individual and mobile bulk deletion, automatic cross-context synchronization, counts, archived request/response preservation and reimport. The test compares all pre-existing active advisory rows before/after and deletes only its own temporary records from active use.

Production verification uses `HYDROLOO_TEST_URL=https://hydroloo.pages.dev`. The service worker cache is version 4, HTML routes require cache revalidation, and `node scripts/verify-production.mjs` verifies current built assets, route responses, caching and PWA offline behavior.

## Production release, 29 November 2026

Deployment `d1db8685-fb01-4661-88d9-9469cc3faa77` is Cloudflare Pages **Production**, branch `main`, project `hydroloo`. The public origin is https://hydroloo.pages.dev and the immutable deployment is https://d1db8685.hydroloo.pages.dev.

The project owner applied the migration; the hosted column check and full production deletion test passed. Fresh desktop and phone-sized browser contexts verified the current built entry asset at `/`, `/app`, and `/app/advisories`, including management mode, selection, the bulk deletion dialog, confirmation button and cancellation. The live test also verified actual individual/bulk deletion, failure/retry, reimport, automatic cross-context updates and unchanged community request/response history. All pre-existing active advisory rows were compared before/after and remained unchanged. Temporary QA advisory archives and their explicitly simulated history remain as evidence.

An importer compatibility fallback supports the earlier schema only if PostgreSQL explicitly rejects the missing `deleted_at` column. Ambiguous failures are never retried automatically. With the migration applied, imports use the new active-record uniqueness constraint normally.
