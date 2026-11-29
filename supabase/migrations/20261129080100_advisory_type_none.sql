-- Upgrade an existing Hydroloo database. No rows, IDs, grants or RLS policies change.
-- "none" records an explicit absence of an advisory type; NULL/unknown remain unknown.
begin;
alter table public.water_advisories
  drop constraint if exists water_advisories_advisory_type_check;
alter table public.water_advisories
  add constraint water_advisories_advisory_type_check
  check (advisory_type in ('boil_water','do_not_drink','do_not_use','none','other','unknown'));
comment on column public.water_advisories.advisory_type is
  'Recorded advisory type. none is explicit no advisory type, distinct from NULL or unknown; never a water-safety determination.';
commit;
