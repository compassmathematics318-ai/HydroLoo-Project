-- Soft deletion preserves advisory context referenced by community histories.
-- No existing records are removed or marked deleted by this migration.
begin;
alter table public.water_advisories add column deleted_at timestamptz;
alter table public.water_advisories drop constraint water_advisories_organization_id_fingerprint_key;
alter table public.water_advisories add constraint water_advisories_active_fingerprint_key
 unique nulls not distinct (organization_id,fingerprint,deleted_at);
comment on column public.water_advisories.deleted_at is
 'Server-authored demo deletion time. Excluded from active lists/analysis; retained for request history. Reimport creates a new active row.';

grant update(deleted_at) on public.water_advisories to anon,authenticated;
create policy delete_fictional_demo_advisories on public.water_advisories for update to anon,authenticated
 using (organization_id='00000000-0000-4000-8000-000000000001'::uuid and is_sample is true and deleted_at is null)
 with check (organization_id='00000000-0000-4000-8000-000000000001'::uuid and is_sample is true and deleted_at is not null);
create policy insert_active_advisories on public.water_advisories as restrictive for insert to anon,authenticated
 with check (deleted_at is null);

create function private.stamp_advisory_deletion() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if old.deleted_at is not null or new.deleted_at is null then
  raise exception 'Deleted advisory history cannot be edited or restored; import a new active record';
 end if;
 if new.organization_id<>'00000000-0000-4000-8000-000000000001'::uuid or new.is_sample is distinct from true then
  raise exception 'Only fictional public-demo advisories can be deleted';
 end if;
 if (to_jsonb(new)-'deleted_at') is distinct from (to_jsonb(old)-'deleted_at') then
  raise exception 'Advisory contents and identity cannot be changed';
 end if;
 new.deleted_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.stamp_advisory_deletion() from public;
create trigger stamp_advisory_deletion before update on public.water_advisories
 for each row execute function private.stamp_advisory_deletion();

-- Invoker privileges and RLS remain in force. No privileged browser credential.
create function public.delete_demo_advisories(record_ids uuid[], confirm_deletion boolean default false)
 returns integer language plpgsql security invoker set search_path='' as $$
declare expected integer; affected integer;
begin
 if confirm_deletion is distinct from true then raise exception 'Explicit deletion confirmation is required';end if;
 expected:=cardinality(record_ids);
 if expected is null or expected<1 or expected>2000 or
   expected<>(select count(distinct x) from unnest(record_ids) x) then
  raise exception 'Select 1 to 2000 distinct advisory records';
 end if;
 update public.water_advisories set deleted_at=clock_timestamp()
 where id=any(record_ids) and organization_id='00000000-0000-4000-8000-000000000001'::uuid
   and is_sample is true and deleted_at is null;
 get diagnostics affected=row_count;
 if affected<>expected then
  raise exception 'Selection changed or contains protected records. Nothing was deleted. Refresh and select again';
 end if;
 return affected;
end $$;
revoke all on function public.delete_demo_advisories(uuid[],boolean) from public;
grant execute on function public.delete_demo_advisories(uuid[],boolean) to anon,authenticated;

create function private.require_active_request_advisory() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if new.advisory_id is not null and exists(select 1 from public.water_advisories
   where id=new.advisory_id and organization_id=new.organization_id and deleted_at is not null) then
  raise exception 'This advisory was deleted. Choose an active advisory or submit an unassociated request';
 end if;
 return new;
end $$;
revoke all on function private.require_active_request_advisory() from public;
create trigger require_active_request_advisory before insert on public.community_requests
 for each row execute function private.require_active_request_advisory();
notify pgrst, 'reload schema';
commit;
