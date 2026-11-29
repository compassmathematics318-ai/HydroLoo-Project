import { createClient } from '@supabase/supabase-js';
import { DEMO_ORG, schemas, type Data, type Table } from './domain';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
function publicKey(value: string | undefined) {
  if (!value || value.includes('YOUR_') || value.startsWith('sb_secret_')) return false;
  if (value.startsWith('sb_publishable_')) return true;
  try {
    return (
      JSON.parse(atob(value.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).role ===
      'anon'
    );
  } catch {
    return false;
  }
}
export const configured = Boolean(
  url && /^https?:\/\//.test(url) && !url.includes('YOUR_') && publicKey(key),
);
export const db = configured
  ? createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  : null;
export const tables: Exclude<keyof Data, 'archived_water_advisories'>[] = [
  'water_advisories',
  'community_requests',
  'request_updates',
  'filtration_systems',
  'maintenance_records',
  'water_quality_records',
  'issue_reports',
];
async function allRows(table: keyof Data) {
  if (!db)
    throw new Error(
      'The shared backend has not been connected. Follow the setup instructions in README.md.',
    );
  const rows = [];
  for (let from = 0; ; from += 500) {
    const result = await db
      .from(table)
      .select('*')
      .eq('organization_id', DEMO_ORG)
      .order('id')
      .range(from, from + 499)
      .abortSignal(AbortSignal.timeout(15000));
    if (result.error) throw new Error(result.error.message);
    rows.push(...result.data);
    if (result.data.length < 500) break;
  }
  return rows;
}
export async function loadData(): Promise<Data> {
  const values = await Promise.all(tables.map(allRows));
  const data = Object.fromEntries(tables.map((table, i) => [table, values[i]])) as Data;
  data.archived_water_advisories = data.water_advisories.filter((r) => r.deleted_at);
  data.water_advisories = data.water_advisories.filter((r) => !r.deleted_at);
  return data;
}
export async function saveRecord(table: Table, input: unknown, id?: string, version?: string) {
  if (!db) throw new Error('Backend not connected');
  if (!navigator.onLine) throw new Error('You are offline. Connect to the internet before saving.');
  const parsed = schemas[table].parse(input);
  const query = id
    ? db
        .from(table)
        .update(parsed)
        .eq('id', id)
        .eq('organization_id', DEMO_ORG)
        .eq('updated_at', version!)
    : db.from(table).insert({ ...parsed, organization_id: DEMO_ORG, is_demo: true });
  const result = await query.select().abortSignal(AbortSignal.timeout(15000));
  if (result.error)
    throw new Error(
      result.error.code === '23505'
        ? 'That system identifier is already in use.'
        : result.error.message,
    );
  if (!result.data?.length)
    throw new Error(
      'This record was changed or deleted by another visitor. Close this form, refresh, and try again.',
    );
  return result.data[0];
}
export async function deleteRecord(table: Table, id: string, version: string) {
  if (!db) throw new Error('Backend not connected');
  if (!navigator.onLine) throw new Error('You are offline. Nothing has been deleted.');
  const result = await db
    .from(table)
    .delete()
    .eq('id', id)
    .eq('organization_id', DEMO_ORG)
    .eq('updated_at', version)
    .select()
    .abortSignal(AbortSignal.timeout(15000));
  if (result.error) throw new Error(result.error.message);
  if (!result.data?.length) throw new Error('This record changed. Refresh before deleting it.');
}
