# Community ingestion compatibility

The original six-record dataset is in `feed_in_data/sample_water_advisories.json` and `.csv`. Its source specification is `feed_in_data/data_dictionary.md`. These input files are preserved unchanged. The public downloadable and one-click samples are byte-for-byte copies of these originals. The root eight-record files are earlier fictional examples and remain compatible.

Normalization runs in Zod preprocessing, shared by JSON and CSV, before validation and fingerprinting:

| Original values | Stored values |
| --- | --- |
| Active, Clear, Unknown | active, clear, unknown |
| Boil Water, Do Not Use | boil_water, do_not_use |
| None | none (explicit recorded absence; distinct from unknown) |
| Sample | true (the source dictionary's fictional marker) |
| true / false strings | Boolean true / false |
| Missing, null, empty or whitespace-only optional values | null |

Status/type capitalization, surrounding whitespace and word separators are normalized. Boolean strings are case-insensitive. Numbers, arbitrary Boolean strings, unsupported enums, invalid dates and unknown columns are still rejected. Original identifiers and nonblank narrative text are preserved. A record claiming active status with type none is retained and flagged for clarification. No value establishes current water safety.

## Existing database migration

1. Open the Hydroloo project in Supabase, choose SQL Editor, and create a new query.
2. Paste the entire contents of `supabase/migrations/20261129080100_advisory_type_none.sql` and click Run.
3. Expect successful completion. This replaces only the advisory-type check constraint, adding none; no rows, IDs, grants or RLS policies change.

The project owner reported this migration successful on 29 November 2026. Hosted import testing subsequently verified that the original none values persist correctly. No further SQL migration is required for this fix.

## Verification

- 53 unit tests pass, including the exact original JSON/CSV, formatting variants, Sample/true/false markers, null semantics, invalid inputs, unchanged IDs, analytical totals and duplicate fingerprints.
- 34 Postgres checks pass against the migrations, covering tenant isolation, relational constraints, sequential request histories, and none versus unknown/null.
- Strict TypeScript and the production Vite build pass.
- `tests/e2e/advisory-live.spec.ts` uses the real configured Supabase backend. It uploads the original CSV, validates the original JSON as exact repeats, compares every stored advisory field, completes a clearly fictional request lifecycle, and retrieves the result after refresh in an independent phone-sized browser context.
- `tests/e2e/community.spec.ts` uses a test-only Postgres REST bridge to exercise failed saves and retries. This bridge is never part of the deployed app.

Run `npm.cmd run check` and, with Vite running, `npx.cmd playwright test`. Live tests leave explicitly fictional normalization QA requests and their histories in the shared demo; existing filtration tests clean up only their own QA systems. Neither suite resets the database.

Production deployment verification is recorded in `docs/TESTING.md`.

Release completed on 29 November 2026: https://hydroloo.pages.dev and https://hydroloo.pages.dev/app serve the corrected build (Cloudflare deployment https://6e2096bb.hydroloo.pages.dev). All seven browser acceptance tests and the separate production asset/PWA verifier passed. Both original input files work without manual edits; the six original records are already persisted, so importing them again shows exact repeats.
