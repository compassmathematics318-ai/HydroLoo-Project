import {createClient} from '@supabase/supabase-js';
import fs from 'node:fs';
const env=Object.fromEntries(fs.readFileSync('.env.local','utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.includes('=')).map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]));
const db=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY);
for(const table of ['filtration_systems','water_advisories','community_requests','request_updates']){
const r=await db.from(table).select('id').limit(1).abortSignal(AbortSignal.timeout(15000));console.log(table,r.error?`ERROR ${r.error.code}: ${r.error.message}`:`OK result=${JSON.stringify(r.data)}`);
}
