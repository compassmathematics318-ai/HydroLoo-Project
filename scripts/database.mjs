import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
export const DEMO = '00000000-0000-4000-8000-000000000001';
export async function createDatabase(path) {
  const db = new PGlite(path);
  await db.waitReady;
  const exists = await db.query("select to_regclass('public.organizations') as name");
  if (exists.rows[0].name) return db;
  await db.exec(
    `create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema public,auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const name of (await readdir('supabase/migrations'))
    .filter((x) => x.endsWith('.sql'))
    .sort())
    await db.exec(await readFile(`supabase/migrations/${name}`, 'utf8'));
  await db.exec(await readFile('supabase/seed.sql', 'utf8'));
  return db;
}
