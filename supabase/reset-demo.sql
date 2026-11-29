-- ADMINISTRATOR ONLY: permanently reset only the fictional public workspace.
-- Run during a maintenance window, then run seed.sql to restore sample data.
begin;
delete from public.filtration_systems
where organization_id = '00000000-0000-4000-8000-000000000001'::uuid;
commit;
