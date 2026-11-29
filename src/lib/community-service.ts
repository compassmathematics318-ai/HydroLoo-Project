import { db } from './backend';
import { DEMO_ORG, csv, today } from './domain';
import {
  fingerprint,
  type AdvisoryInput,
  type CommunityRequest,
  type RequestUpdate,
} from './advisories';
function connected() {
  if (!db) throw new Error('Backend not connected');
  if (!navigator.onLine) throw new Error('You are offline. Draft preserved; reconnect and retry.');
  return db;
}
export async function importAdvisories(records: AdvisoryInput[], file: string) {
  const client = connected();
  const rows = await Promise.all(
    records.map(async (r) => ({
      ...r,
      organization_id: DEMO_ORG,
      source_file: file,
      fingerprint: await fingerprint(r),
    })),
  );
  const write = (onConflict: string) =>
    client
      .from('water_advisories')
      .upsert(rows, { onConflict, ignoreDuplicates: true })
      .select('id')
      .abortSignal(AbortSignal.timeout(30000));
  let result = await write('organization_id,fingerprint,deleted_at');
  // Support the existing database while the incremental deletion migration is pending.
  // A missing-column error rolls back the first write; never retry ambiguous failures.
  if (result.error?.code === '42703' && result.error.message.includes('deleted_at'))
    result = await write('organization_id,fingerprint');
  const { data, error } = result;
  if (error) throw new Error(error.message);
  return { imported: data!.length, repeated: rows.length - data!.length };
}
export async function submitRequest(
  input: Pick<CommunityRequest, 'id' | 'advisory_id' | 'category' | 'description'>,
) {
  const client = connected();
  const { error } = await client
    .from('community_requests')
    .upsert(
      { ...input, organization_id: DEMO_ORG, is_simulated: true },
      { onConflict: 'id', ignoreDuplicates: true },
    )
    .abortSignal(AbortSignal.timeout(15000));
  if (error) throw new Error(error.message);
  const check = await client
    .from('community_requests')
    .select('*')
    .eq('id', input.id)
    .abortSignal(AbortSignal.timeout(15000))
    .single();
  if (check.error) throw new Error(check.error.message);
  if (Object.entries(input).some(([key, value]) => check.data[key] !== value))
    throw new Error(
      `Request ${input.id} was already saved with different content. Track that request before starting another`,
    );
  return check.data as CommunityRequest;
}
export async function deleteAdvisories(ids: string[], confirmed: boolean) {
  if (!confirmed) throw new Error('Confirm deletion before removing records.');
  if (!ids.length || new Set(ids).size !== ids.length || ids.length > 2000)
    throw new Error('Select 1 to 2,000 distinct advisory records.');
  const { data, error } = await connected()
    .rpc('delete_demo_advisories', {
      record_ids: ids,
      confirm_deletion: true,
    })
    .abortSignal(AbortSignal.timeout(30000));
  if (error?.code === 'PGRST202')
    throw new Error(
      'Deletion is not enabled on the shared database yet. The project owner must apply the advisory deletion migration.',
    );
  if (error) throw new Error(error.message);
  if (data !== ids.length)
    throw new Error(
      'The database did not confirm the requested deletion. Refresh before retrying.',
    );
  return data as number;
}
export async function submitUpdate(
  input: Pick<
    RequestUpdate,
    'id' | 'request_id' | 'status' | 'message' | 'system_id' | 'maintenance_id' | 'quality_id'
  >,
) {
  const client = connected();
  const { error } = await client
    .from('request_updates')
    .upsert(
      { ...input, organization_id: DEMO_ORG, is_simulated: true },
      { onConflict: 'id', ignoreDuplicates: true },
    )
    .abortSignal(AbortSignal.timeout(15000));
  if (error) throw new Error(error.message);
  const check = await client
    .from('request_updates')
    .select('*')
    .eq('id', input.id)
    .abortSignal(AbortSignal.timeout(15000))
    .single();
  if (check.error) throw new Error(check.error.message);
  if (Object.entries(input).some(([key, value]) => check.data[key] !== value))
    throw new Error(
      'This response was already saved with different content. Refresh the request history before adding another response',
    );
}
export function downloadCSV(name: string, rows: Record<string, unknown>[]) {
  const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `hydroloo-${name}-${today()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
