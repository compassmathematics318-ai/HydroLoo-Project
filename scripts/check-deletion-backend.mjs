import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.includes('=')).map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]));
const db = createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY);
const result = await db.from('water_advisories').select('deleted_at').limit(1).abortSignal(AbortSignal.timeout(15000));
if (result.error) { console.error(result.error.message); process.exitCode=1; }
else console.log('PASS Hosted database exposes advisory deleted_at. No records changed.');
