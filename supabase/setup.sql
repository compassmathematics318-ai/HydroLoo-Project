-- Hydroloo: PostgreSQL schema, database-enforced tenancy, and schedule maintenance.
-- Apply once to an empty Hydroloo Supabase project. All privileged code stays outside public.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
create table public.organizations (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 160),
 is_demo boolean not null default false, created_at timestamptz not null default now(),
 check(is_demo = (id = '00000000-0000-4000-8000-000000000001'::uuid))
);
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 1 and 160),
 role text not null default 'viewer' check(role in ('admin','operator','viewer')),
 created_at timestamptz not null default now()
);
create index profiles_organization_idx on public.profiles(organization_id);
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
create policy own_profile on public.profiles for select to authenticated using (id = (select auth.uid()));
-- Membership is provisioned by a trusted database administrator. Clients cannot grant themselves roles.
create function private.can_access(org uuid, writing boolean default false) returns boolean
 language sql stable security invoker set search_path = '' as $$
 select org = '00000000-0000-4000-8000-000000000001'::uuid
 or exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.organization_id = org and (not writing or p.role in ('admin','operator')))
$$;
revoke all on function private.can_access(uuid,boolean) from public;
grant execute on function private.can_access(uuid,boolean) to anon,authenticated;
create policy visible_organization on public.organizations for select to anon,authenticated using(private.can_access(id));
create table public.filtration_systems (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 160), system_identifier text not null check(length(trim(system_identifier)) between 1 and 80),
 location text not null check(length(trim(location)) between 1 and 250), system_type text not null check(length(trim(system_type)) between 1 and 100),
 manufacturer text not null default '', model text not null default '', installation_date date not null,
 maintenance_interval_days integer not null default 90 check(maintenance_interval_days between 1 and 3650),
 last_maintenance_date date, next_maintenance_date date,
 status text not null default 'operational' check(status in ('operational','under_inspection','inactive')),
 notes text not null default '', is_demo boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(organization_id,id), unique(organization_id,system_identifier),
 check(is_demo = (organization_id = '00000000-0000-4000-8000-000000000001'::uuid))
);
create table public.maintenance_records (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 system_id uuid not null, maintenance_date date not null,
 maintenance_type text not null check(length(trim(maintenance_type)) between 1 and 120),
 description text not null check(length(trim(description)) between 1 and 4000),
 technician text not null default '', parts_replaced text not null default '', notes text not null default '', next_service_date date,
 status text not null default 'scheduled' check(status in ('scheduled','completed','cancelled')),
 is_demo boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(organization_id,system_id) references public.filtration_systems(organization_id,id) on delete cascade,
 check(next_service_date is null or next_service_date > maintenance_date),
 check(is_demo = (organization_id = '00000000-0000-4000-8000-000000000001'::uuid))
);
create index maintenance_system_date_idx on public.maintenance_records(organization_id,system_id,maintenance_date desc);
create table public.water_quality_records (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 system_id uuid not null, testing_date date not null,
 testing_location text not null check(length(trim(testing_location)) between 1 and 250),
 ph numeric check(ph between 0 and 14), turbidity numeric check(turbidity between 0 and 1000000),
 total_dissolved_solids numeric check(total_dissolved_solids between 0 and 1000000), chlorine numeric check(chlorine between 0 and 1000000),
 testing_method text not null check(length(trim(testing_method)) between 1 and 250), testing_source text not null check(length(trim(testing_source)) between 1 and 250),
 verification_status text not null default 'unverified' check(verification_status in ('unverified','documented','verified')),
 verification_reference text not null default '', notes text not null default '', is_demo boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(organization_id,system_id) references public.filtration_systems(organization_id,id) on delete cascade,
 check(ph is not null or turbidity is not null or total_dissolved_solids is not null or chlorine is not null),
 check(verification_status <> 'verified' or length(trim(verification_reference)) > 0),
 check(is_demo = (organization_id = '00000000-0000-4000-8000-000000000001'::uuid))
);
create index quality_system_date_idx on public.water_quality_records(organization_id,system_id,testing_date desc);
create table public.issue_reports (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 system_id uuid not null,
 category text not null check(category in ('maintenance_concern','equipment_malfunction','leak','unusual_observation','testing_concern','other')),
 description text not null check(length(trim(description)) between 1 and 4000), reported_date date not null,
 priority text not null default 'medium' check(priority in ('low','medium','high','urgent')),
 status text not null default 'open' check(status in ('open','in_progress','resolved')), resolution_notes text not null default '',
 is_demo boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(organization_id,system_id) references public.filtration_systems(organization_id,id) on delete cascade,
 check(status <> 'resolved' or length(trim(resolution_notes)) > 0),
 check(is_demo = (organization_id = '00000000-0000-4000-8000-000000000001'::uuid))
);
create index issues_system_status_idx on public.issue_reports(organization_id,system_id,status);
create index systems_schedule_idx on public.filtration_systems(organization_id,next_maintenance_date);
create function private.stamp_record() returns trigger language plpgsql security invoker set search_path='' as $$
declare item record;
begin
 if TG_OP = 'UPDATE' then
  if new.id is distinct from old.id or new.organization_id is distinct from old.organization_id or new.is_demo is distinct from old.is_demo or new.created_at is distinct from old.created_at then
   raise exception 'Record identity and organization cannot be changed';
  end if;
 end if;
 for item in select key,value from jsonb_each_text(to_jsonb(new)) loop
  if length(item.value)>4000 then raise exception 'Field % exceeds 4000 characters', item.key; end if;
 end loop;
 new.updated_at := clock_timestamp();
 if TG_OP = 'INSERT' then new.created_at := new.updated_at; end if;
 return new;
end $$;
create function private.system_schedule() returns trigger language plpgsql security invoker set search_path='' as $$
declare latest public.maintenance_records;
begin
 select * into latest from public.maintenance_records where organization_id=new.organization_id and system_id=new.id and status='completed' order by maintenance_date desc,created_at desc,id desc limit 1;
 new.last_maintenance_date:=latest.maintenance_date;
 new.next_maintenance_date:=coalesce(latest.next_service_date,coalesce(latest.maintenance_date,new.installation_date)+new.maintenance_interval_days);
 return new;
end $$;
create trigger system_schedule before insert or update on public.filtration_systems for each row execute function private.system_schedule();
create function private.validate_dates() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if TG_TABLE_NAME='maintenance_records' then
  if new.status='completed' and new.maintenance_date > current_date then raise exception 'Completed maintenance cannot be in the future';end if;
 elsif TG_TABLE_NAME='water_quality_records' then
  if new.testing_date > current_date then raise exception 'Testing date cannot be in the future';end if;
 elsif TG_TABLE_NAME='issue_reports' then
  if new.reported_date > current_date then raise exception 'Reported date cannot be in the future';end if;
 end if;
 return new;
end $$;
-- Serialize maintenance writes on their parent systems before recalculating schedules.
create function private.lock_maintenance_system() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if TG_OP='UPDATE' then perform id from public.filtration_systems where id in (old.system_id,new.system_id) order by id for update;
 elsif TG_OP='DELETE' then perform id from public.filtration_systems where id=old.system_id for update;
 else perform id from public.filtration_systems where id=new.system_id for update;end if;
 if TG_OP='DELETE' then return old;else return new;end if;
end $$;
create function private.refresh_maintenance_system() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if TG_OP <> 'INSERT' then update public.filtration_systems set updated_at=clock_timestamp() where id=old.system_id and organization_id=old.organization_id;end if;
 if TG_OP <> 'DELETE' then update public.filtration_systems set updated_at=clock_timestamp() where id=new.system_id and organization_id=new.organization_id;end if;
 return null;
end $$;
create trigger maintenance_lock before insert or update or delete on public.maintenance_records for each row execute function private.lock_maintenance_system();
create trigger maintenance_recalculate after insert or update or delete on public.maintenance_records for each row execute function private.refresh_maintenance_system();
do $$
declare t text;
begin
 foreach t in array array['filtration_systems','maintenance_records','water_quality_records','issue_reports'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy read_records on public.%I for select to anon,authenticated using(private.can_access(organization_id))',t);
  execute format('create policy insert_records on public.%I for insert to anon,authenticated with check(private.can_access(organization_id,true))',t);
  execute format('create policy update_records on public.%I for update to anon,authenticated using(private.can_access(organization_id,true)) with check(private.can_access(organization_id,true))',t);
  execute format('create policy delete_records on public.%I for delete to anon,authenticated using(private.can_access(organization_id,true))',t);
  execute format('create trigger stamp_record before insert or update on public.%I for each row execute function private.stamp_record()',t);
  if t <> 'filtration_systems' then execute format('create trigger validate_dates before insert or update on public.%I for each row execute function private.validate_dates()',t);end if;
  execute format('grant select,insert,update,delete on public.%I to anon,authenticated',t);
 end loop;
end $$;
-- Revoke Supabase default privileges on membership tables explicitly.
revoke all on public.organizations,public.profiles from anon,authenticated;
grant select on public.organizations,public.profiles to anon,authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.can_access(uuid,boolean) to anon,authenticated;
-- Trigger execution does not require public EXECUTE grants. No SECURITY DEFINER functions.
do $$
declare t text;
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  foreach t in array array['filtration_systems','maintenance_records','water_quality_records','issue_reports'] loop
   if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then execute format('alter publication supabase_realtime add table public.%I',t);end if;
  end loop;
 end if;
end $$;
commit;

-- Fictional sample data only. Re-runnable: existing record IDs are left unchanged.
begin;
insert into public.organizations(id,name,is_demo) values('00000000-0000-4000-8000-000000000001','Hydroloo fictional public demonstration',true) on conflict do nothing;
insert into public.filtration_systems(id,organization_id,name,system_identifier,location,system_type,manufacturer,model,installation_date,maintenance_interval_days,status,notes,is_demo) values
('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','Hydroloo Demo System A','DEMO-A','North campus · Learning centre','Sediment + activated carbon','Fictional Clearbrook','CB-200',current_date-400,90,'operational','Fictional sample system. Not a real installation.',true),
('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','Hydroloo Demo System B','DEMO-B','Riverside · Community hall','Reverse osmosis','Fictional Bluefield','BF-450',current_date-250,60,'operational','Fictional sample system. Maintenance schedule intentionally overdue.',true),
('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','Hydroloo Demo System C','DEMO-C','West district · Recreation centre','UV + sediment','Fictional Streamline','SL-100',current_date-180,30,'under_inspection','Fictional sample system awaiting inspection.',true)
on conflict do nothing;
insert into public.maintenance_records(id,organization_id,system_id,maintenance_date,maintenance_type,description,technician,parts_replaced,status,is_demo) values
('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',current_date-20,'Filter replacement','Fictional: routine cartridge replacement and service log.','Fictional Demo Service Team','Carbon cartridge','completed',true),
('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',current_date-110,'Routine service','Fictional: previous scheduled service.','Fictional Demo Service Team','','completed',true),
('20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',current_date-75,'Membrane inspection','Fictional: inspection and service record.','Fictional Demo Operations','Pre-filter','completed',true),
('20000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',current_date-27,'UV equipment check','Fictional: equipment check recorded.','Fictional Demo Operations','','completed',true),
('20000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',current_date+3,'Follow-up inspection','Fictional: scheduled inspection, not yet completed.','','','scheduled',true)
on conflict do nothing;
insert into public.water_quality_records(id,organization_id,system_id,testing_date,testing_location,ph,turbidity,total_dissolved_solids,chlorine,testing_method,testing_source,verification_status,verification_reference,notes,is_demo) values
('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',current_date-18,'Fictional north outlet',7.2,0.4,120,null,'Fictional handheld instruments','Fictional Demo Operator','unverified','','Fictional measurements; no safety conclusion.',true),
('30000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',current_date-6,'Fictional hall outlet',7.0,0.8,185,0.2,'Fictional documented sample procedure','Fictional Sample Laboratory','documented','DEMO-REPORT-002 (fictional)','Fictional report reference; not an authentic laboratory result.',true),
('30000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',current_date-2,'Fictional west outlet',7.4,0.6,160,null,'Fictional lab method','Fictional Qualified Laboratory','verified','Fictional verifier: Demo Lab analyst; sample report DEMO-003','Fictional demonstration of a source-attributed verification label, not real verification.',true)
on conflict do nothing;
insert into public.issue_reports(id,organization_id,system_id,category,description,reported_date,priority,status,resolution_notes,is_demo) values
('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','maintenance_concern','Fictional: scheduled service is overdue.',current_date-5,'high','open','',true),
('40000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','equipment_malfunction','Fictional: indicator requires technician inspection.',current_date-2,'medium','in_progress','',true),
('40000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','leak','Fictional: minor fitting leak reported.',current_date-22,'low','resolved','Fictional: fitting replaced during scheduled service.',true)
on conflict do nothing;
commit;
