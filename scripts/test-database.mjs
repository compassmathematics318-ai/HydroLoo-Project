import assert from 'node:assert/strict';
import { createDatabase, DEMO } from './database.mjs';
const db = await createDatabase();
let checks = 0;
function check(value, message) {
  assert.ok(value, message);
  checks++;
  console.log('PASS', message);
}
async function query(sql, params = []) {
  return (await db.query(sql, params)).rows;
}
async function rejected(sql, params, message) {
  let failed = false;
  try {
    await db.query(sql, params);
  } catch {
    failed = true;
  }
  check(failed, message);
}
const A = '10000000-0000-4000-8000-000000000001';
const PRIVATE = '90000000-0000-4000-8000-000000000001';
const OTHER = '90000000-0000-4000-8000-000000000002';
const USER = '90000000-0000-4000-8000-000000000003';
await db.exec(
  `insert into public.organizations(id,name) values('${PRIVATE}','Private tenant'),('${OTHER}','Other tenant');insert into auth.users(id) values('${USER}');insert into public.profiles(id,organization_id,display_name,role) values('${USER}','${PRIVATE}','Private user','operator');insert into public.filtration_systems(organization_id,name,system_identifier,location,system_type,installation_date) values('${PRIVATE}','Private system','PRIVATE','Private location','Filter',current_date),('${OTHER}','Other system','OTHER','Elsewhere','Filter',current_date);set role anon;`,
);
check(
  (await query('select * from filtration_systems')).length === 3,
  'Anonymous readers see only three fictional demo systems',
);
check(
  (await query('select * from profiles')).length === 0,
  'Anonymous readers cannot see profiles',
);
await rejected(
  'insert into organizations(name) values($1)',
  ['Escalation'],
  'Anonymous cannot create organizations',
);
await rejected(
  `insert into filtration_systems(organization_id,name,system_identifier,location,system_type,installation_date) values($1,'Attack','ATTACK','X','X',current_date)`,
  [PRIVATE],
  'Anonymous cannot write private records',
);
await rejected(
  `update filtration_systems set organization_id=$1 where id=$2`,
  [PRIVATE, A],
  'Cannot move a demo system to a private tenant',
);
await rejected(
  `update filtration_systems set is_demo=false where id=$1`,
  [A],
  'Fictional marker cannot be removed',
);
await rejected(
  `update filtration_systems set maintenance_interval_days=0 where id=$1`,
  [A],
  'Reject invalid maintenance interval',
);
const m = (
  await query(
    `insert into maintenance_records(organization_id,system_id,maintenance_date,maintenance_type,description,status,is_demo) values($1,$2,current_date,'QA service','Fictional database test','completed',true) returning *`,
    [DEMO, A],
  )
)[0];
let sys = (await query('select * from filtration_systems where id=$1', [A]))[0];
check(
  String(sys.last_maintenance_date).slice(0, 10) === String(m.maintenance_date).slice(0, 10),
  'Completion updates parent maintenance date',
);
check(
  (
    await query(
      'select next_maintenance_date=current_date+90 as ok from filtration_systems where id=$1',
      [A],
    )
  )[0].ok,
  'Interval calculates next service',
);
await query(`update maintenance_records set next_service_date=current_date+14 where id=$1`, [m.id]);
check(
  (
    await query(
      'select next_maintenance_date=current_date+14 as ok from filtration_systems where id=$1',
      [A],
    )
  )[0].ok,
  'Explicit next service date overrides interval',
);
await query(`update maintenance_records set status='cancelled' where id=$1`, [m.id]);
check(
  (
    await query(
      'select last_maintenance_date=current_date-20 as ok from filtration_systems where id=$1',
      [A],
    )
  )[0].ok,
  'Cancelling completion restores previous history',
);
await query(`update maintenance_records set status='completed' where id=$1`, [m.id]);
await query('delete from maintenance_records where id=$1', [m.id]);
check(
  (
    await query(
      'select last_maintenance_date=current_date-20 as ok from filtration_systems where id=$1',
      [A],
    )
  )[0].ok,
  'Deleting completion recalculates history',
);
await rejected(
  `insert into water_quality_records(organization_id,system_id,testing_date,testing_location,ph,testing_method,testing_source,is_demo) values($1,$2,current_date,'Test',15,'Test','Test',true)`,
  [DEMO, A],
  'Reject impossible pH',
);
await rejected(
  `insert into water_quality_records(organization_id,system_id,testing_date,testing_location,ph,testing_method,testing_source,verification_status,is_demo) values($1,$2,current_date,'Test',7,'Test','Test','verified',true)`,
  [DEMO, A],
  'Verification requires a report and verifier reference',
);
await rejected(
  `insert into maintenance_records(organization_id,system_id,maintenance_date,maintenance_type,description,status,is_demo) values($1,$2,current_date+1,'Test','Test','completed',true)`,
  [DEMO, A],
  'Future service cannot be marked completed',
);
await rejected(
  `update issue_reports set status='resolved' where status='open'`,
  [],
  'Resolved issue requires resolution notes',
);
await db.exec(
  `reset role; select set_config('request.jwt.claim.sub','${USER}',false);set role authenticated;`,
);
check(
  (await query('select * from filtration_systems')).length === 4,
  'Authenticated tenant sees own organization and public demo only',
);
await rejected(
  `update profiles set organization_id=$1 where id=$2`,
  [OTHER, USER],
  'Users cannot reassign membership',
);
const otherId = await query(`select id from filtration_systems where organization_id=$1`, [OTHER]);
check(otherId.length === 0, 'Cross-tenant read is denied');
await rejected(
  `insert into maintenance_records(organization_id,system_id,maintenance_date,maintenance_type,description,is_demo) values($1,$2,current_date,'Test','Test',false)`,
  [PRIVATE, A],
  'Composite foreign key blocks cross-tenant system references',
);
await db.exec(
  `reset role;update profiles set role='viewer' where id='${USER}';set role authenticated;`,
);
check(
  (
    await query(
      `update filtration_systems set notes='Unauthorized' where organization_id=$1 returning id`,
      [PRIVATE],
    )
  ).length === 0,
  'Viewer cannot edit private records',
);
await db.exec('reset role;set role anon;');
const temporary = (
  await query(
    `insert into filtration_systems(organization_id,name,system_identifier,location,system_type,installation_date,is_demo) values($1,'Cascade test','QA-CASCADE','Demo','Filter',current_date,true) returning id`,
    [DEMO],
  )
)[0];
await query(
  `insert into issue_reports(organization_id,system_id,category,description,reported_date,is_demo) values($1,$2,'other','Fictional cascade test',current_date,true)`,
  [DEMO, temporary.id],
);
await query('delete from filtration_systems where id=$1', [temporary.id]);
check(
  (await query('select * from issue_reports where system_id=$1', [temporary.id])).length === 0,
  'System deletion cascades to related records',
);
await db.close();
console.log(`\n${checks} database checks passed.`);
