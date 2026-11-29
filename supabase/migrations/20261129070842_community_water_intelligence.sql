begin;
create table public.water_advisories (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 record_id text not null check(length(trim(record_id)) between 1 and 160),
 location_name text, municipality text, province text, neighbourhood text,
 advisory_status text check(advisory_status in ('active','clear','unknown')),
 advisory_type text check(advisory_type in ('boil_water','do_not_drink','do_not_use','other','unknown')),
 date_issued date, date_last_updated date, source_agency text, notes text, is_sample boolean,
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'), source_file text not null check(length(source_file) between 1 and 255),
 created_at timestamptz not null default now(), unique(organization_id,id), unique(organization_id,fingerprint),
 check(date_last_updated is null or date_issued is null or date_last_updated >= date_issued)
);
create index advisories_record_idx on public.water_advisories(organization_id,record_id);
create index advisories_geography_idx on public.water_advisories(organization_id,municipality);
create table public.community_requests (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), advisory_id uuid,
 category text not null check(category in ('water_concern','updated_information','clarification','source_verification','infrastructure','maintenance')),
 description text not null check(length(trim(description)) between 1 and 4000),
 is_simulated boolean not null default true check(is_simulated), created_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,advisory_id) references public.water_advisories(organization_id,id)
);
create index requests_advisory_idx on public.community_requests(organization_id,advisory_id);
create index requests_created_idx on public.community_requests(organization_id,created_at);
alter table public.maintenance_records add constraint maintenance_org_id_unique unique(organization_id,id);
alter table public.water_quality_records add constraint quality_org_id_unique unique(organization_id,id);
create table public.request_updates (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), request_id uuid not null,
 status text not null check(status in ('acknowledged','under_review','responded','resolved')),
 message text not null check(length(trim(message)) between 1 and 4000), is_simulated boolean not null default true check(is_simulated), created_at timestamptz not null default now(),
 system_id uuid, maintenance_id uuid, quality_id uuid,
 foreign key(organization_id,request_id) references public.community_requests(organization_id,id),
 foreign key(organization_id,system_id) references public.filtration_systems(organization_id,id) on delete set null (system_id),
 foreign key(organization_id,maintenance_id) references public.maintenance_records(organization_id,id) on delete set null (maintenance_id),
 foreign key(organization_id,quality_id) references public.water_quality_records(organization_id,id) on delete set null (quality_id)
);
create index updates_history_idx on public.request_updates(organization_id,request_id,created_at);
create index updates_system_idx on public.request_updates(organization_id,system_id) where system_id is not null;
create index updates_maintenance_idx on public.request_updates(organization_id,maintenance_id) where maintenance_id is not null;
create index updates_quality_idx on public.request_updates(organization_id,quality_id) where quality_id is not null;
create function private.validate_community_insert() returns trigger language plpgsql security invoker set search_path='' as $$
declare previous text; step integer; item record;
begin
 for item in select key,value from jsonb_each_text(to_jsonb(new)) loop
  if length(item.value)>4000 then raise exception 'Field % exceeds 4000 characters',item.key;end if;
 end loop;
 if TG_TABLE_NAME='water_advisories' then
  if new.date_issued>current_date or new.date_last_updated>current_date then raise exception 'Advisory dates cannot be in the future';end if;
 elsif TG_TABLE_NAME='request_updates' then
  perform pg_advisory_xact_lock(hashtextextended(new.request_id::text,0));
  if exists(select 1 from public.request_updates where id=new.id) then return null;end if;
  select status into previous from public.request_updates where request_id=new.request_id and organization_id=new.organization_id order by created_at desc,id desc limit 1;
  previous:=coalesce(previous,'submitted');
  step:=array_position(array['submitted','acknowledged','under_review','responded','resolved'],previous);
  if new.status<>previous and new.status is distinct from (array['submitted','acknowledged','under_review','responded','resolved'])[step+1] then
   raise exception 'Status changed or transition invalid. Refresh; follow Submitted, Acknowledged, Under Review, Responded, Resolved';
  end if;
  if new.system_id is not null and new.maintenance_id is not null and not exists(select 1 from public.maintenance_records where id=new.maintenance_id and system_id=new.system_id and organization_id=new.organization_id) then raise exception 'Maintenance record does not belong to selected system';end if;
  if new.system_id is not null and new.quality_id is not null and not exists(select 1 from public.water_quality_records where id=new.quality_id and system_id=new.system_id and organization_id=new.organization_id) then raise exception 'Quality record does not belong to selected system';end if;
 end if;
 new.created_at:=clock_timestamp();return new;
end $$;
revoke all on function private.validate_community_insert() from public;
do $$ declare t text; begin
 foreach t in array array['water_advisories','community_requests','request_updates'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select,insert on public.%I to anon,authenticated',t);
  execute format('create policy read_community on public.%I for select to anon,authenticated using(private.can_access(organization_id))',t);
  execute format('create policy insert_community on public.%I for insert to anon,authenticated with check(private.can_access(organization_id,true))',t);
  execute format('create trigger validate_community_insert before insert on public.%I for each row execute function private.validate_community_insert()',t);
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then execute format('alter publication supabase_realtime add table public.%I',t);end if;
 end loop;
end $$;
commit;
