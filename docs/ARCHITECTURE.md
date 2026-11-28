# Architecture and access model

Hydroloo has one browser application and one PostgreSQL backend. Public pages route to `/app`; the same React application adapts its navigation/layout to desktop and mobile. There is no native mobile application and no browser-local record database.

## Request flow

1. Browser validates form input with shared Zod schemas.
2. The Supabase JS client sends a request using a public publishable key.
3. PostgreSQL grants and RLS enforce organization access; constraints and triggers validate and maintain records.
4. A successful response is required before closing the save dialog. Errors leave the form available for correction.
5. The shared store reloads database records. Realtime events, focus, reconnect, and a 30-second visible-tab interval refresh other sessions.

Reads page through 500-row ranges, rather than silently truncating at Supabase’s default API limit. This is suitable for a small demo; large deployments should add server-filtered pagination and aggregate queries.

## Relationships

`organizations` → `filtration_systems` → `maintenance_records`, `water_quality_records`, `issue_reports`.

`profiles` links an `auth.users` identity to one organization and an admin/operator/viewer role. It is administrator-provisioned. The demo frontend deliberately uses a public client without persisting an auth session.

Every child record has `(organization_id, system_id)` referencing the same composite pair on the parent system. This prevents cross-tenant association even if a user knows another tenant’s UUID. Parent deletion cascades. Indexes cover organization, system/date relationships, and schedules. Timestamps are database-authored; record identity and tenancy cannot be reassigned.

## Public demo boundary

Demo organization ID: `00000000-0000-4000-8000-000000000001`.

Anonymous/public access is explicitly permitted only to this ID. Every demo record must have `is_demo=true`, enforced by a check constraint and an immutable-identity trigger. Other organization records must have `is_demo=false`. Public callers cannot create organizations or profiles, edit membership, or choose their own role.

There is intentionally no secrecy or ownership between demo visitors. Anyone with the public demo URL/key can read, edit, and delete demo records. This tradeoff makes no-registration cross-device judging simple. Do not store real data here. Account-free public writing has no per-person abuse limit in this release; an administrator should monitor quotas and reset vandalized sample data when appropriate.

## Private organization boundary

For authenticated users, RLS checks the server-stored profile linked to `auth.uid()`. Viewers can read their own organization; operators/admins can modify it. All can also access the public fictional workspace. User-editable JWT metadata is not used for authorization. No client membership writes are granted. All policy helpers are security-invoker functions with a fixed empty search path, located in the non-exposed `private` schema. Only the policy helper receives an explicit EXECUTE grant. Trigger functions are not Data API endpoints.

Private registration, sign-in, invitations, and administrative role management are future UI work. The release exposes the public demo only. RLS isolation is still tested with multiple private organizations and auth identities in the database harness.

## Schedule integrity and conflicts

Maintenance mutations lock the parent system before updating its derived dates. The latest completed record controls the schedule. Cancelling, deleting, moving, or backdating a record recomputes affected systems. Editing the interval recalculates the next service unless a recorded recommendation overrides it. A system with no completed record has a null last-maintenance date and an installation-based next date.

Browser edit/delete requests include the original `updated_at`. A zero-row response is a conflict, not a success. Database triggers generate fresh timestamps. No success is inferred from an optimistic UI update. Deletes use a confirmation dialog naming cascading effects. Saves during offline state are disabled; network failures remain visible.

## Water-quality meaning

pH is bounded 0–14; optional physical measurements are nonnegative, at least one measurement is required, and source/method are required. Verified entries require a reference identifying a qualified verifier and report. These are attributed claims in the record, not Hydroloo certification. There is no “safe water” score, threshold traffic light, or inferred safety status.

## Hosting and cache boundary

Cloudflare serves only static assets and SPA routes. All application records remain in Supabase. CSP restricts scripts to this origin and database connections to Supabase origins. No third-party font, analytics, paid API, or user tracking is included. The service worker caches only `/offline.html`; database APIs remain network-only. Browser-installed PWA state is not a second data source.
