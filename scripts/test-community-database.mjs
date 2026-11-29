import assert from 'node:assert/strict';
import { createDatabase, DEMO } from './database.mjs';
const db = await createDatabase();
let checks = 0;
async function pass(name, fn) {
  await fn();
  checks++;
  console.log('PASS', name);
}
const other = '00000000-0000-4000-8000-000000000002';
const aid = '10000000-0000-4000-8000-000000000001',
  rid = '20000000-0000-4000-8000-000000000001';
try {
  await db.query('insert into organizations(id,name) values($1,$2)', [other, 'Private QA']);
  await db.exec('set role anon');
  await pass('Public demo imports preserve original identifiers and unknown values', async () => {
    await db.query(
      "insert into water_advisories(id,organization_id,record_id,fingerprint,source_file) values($1,$2,'0001',$3,'qa.json')",
      [aid, DEMO, 'a'.repeat(64)],
    );
    const r = (await db.query('select * from water_advisories where id=$1', [aid])).rows[0];
    assert.equal(r.record_id, '0001');
    assert.equal(r.is_sample, null);
    assert.equal(r.advisory_status, null);
  });
  await pass('Repeated imports are idempotent under database uniqueness', async () => {
    await db.query(
      "insert into water_advisories(organization_id,record_id,fingerprint,source_file) values($1,'0001',$2,'qa.json') on conflict(organization_id,fingerprint,deleted_at) do nothing",
      [DEMO, 'a'.repeat(64)],
    );
    assert.equal((await db.query('select count(*)::int as n from water_advisories')).rows[0].n, 1);
  });
  await pass('Changed versions preserve distinct rows with the same original ID', async () => {
    await db.query(
      "insert into water_advisories(organization_id,record_id,fingerprint,source_file) values($1,'0001',$2,'qa.json')",
      [DEMO, 'b'.repeat(64)],
    );
    assert.equal((await db.query('select count(*)::int as n from water_advisories')).rows[0].n, 2);
  });
  await pass('RLS rejects private-tenant advisory writes', () =>
    assert.rejects(
      db.query(
        "insert into water_advisories(organization_id,record_id,fingerprint,source_file) values($1,'x',$2,'qa')",
        [other, 'c'.repeat(64)],
      ),
    ),
  );
  await pass('Invalid statuses and date order are rejected', async () => {
    await assert.rejects(
      db.query(
        "insert into water_advisories(organization_id,record_id,fingerprint,source_file,advisory_status) values($1,'x',$2,'qa','safe')",
        [DEMO, 'd'.repeat(64)],
      ),
    );
    await assert.rejects(
      db.query(
        "insert into water_advisories(organization_id,record_id,fingerprint,source_file,date_issued,date_last_updated) values($1,'x',$2,'qa','2026-11-01','2026-10-01')",
        [DEMO, 'd'.repeat(64)],
      ),
    );
  });
  await pass('Requests persist and associate explicitly with imported advisories', () =>
    db.query(
      "insert into community_requests(id,organization_id,advisory_id,category,description) values($1,$2,$3,'clarification','Fictional QA concern')",
      [rid, DEMO, aid],
    ),
  );
  await pass('Lifecycle cannot skip acknowledgement', () =>
    assert.rejects(
      db.query(
        "insert into request_updates(organization_id,request_id,status,message) values($1,$2,'responded','Not allowed')",
        [DEMO, rid],
      ),
    ),
  );
  await pass('Full lifecycle stores all responses with server timestamps', async () => {
    for (const status of ['acknowledged', 'under_review', 'responded', 'resolved'])
      await db.query(
        "insert into request_updates(organization_id,request_id,status,message,created_at) values($1,$2,$3,'Fictional documented action','2000-01-01')",
        [DEMO, rid, status],
      );
    const rows = (await db.query('select * from request_updates order by created_at')).rows;
    assert.equal(rows.length, 4);
    assert.ok(rows.every((r) => r.is_simulated && new Date(r.created_at).getUTCFullYear() > 2000));
  });
  await pass('History cannot be edited or deleted through public API', async () => {
    await assert.rejects(db.exec("update request_updates set message='overwrite'"));
    await assert.rejects(db.exec('delete from request_updates'));
  });
  await pass('Lifecycle cannot go backwards', () =>
    assert.rejects(
      db.query(
        "insert into request_updates(organization_id,request_id,status,message) values($1,$2,'acknowledged','backwards')",
        [DEMO, rid],
      ),
    ),
  );
  await pass('Cross-tenant request associations are blocked by composite FK', async () => {
    await db.exec('reset role');
    await db.query(
      "insert into water_advisories(id,organization_id,record_id,fingerprint,source_file) values('10000000-0000-4000-8000-000000000002',$1,'private',$2,'qa')",
      [other, 'e'.repeat(64)],
    );
    await db.exec('set role anon');
    assert.equal((await db.query('select count(*)::int as n from water_advisories')).rows[0].n, 2);
    await assert.rejects(
      db.query(
        "insert into community_requests(organization_id,advisory_id,category,description) values($1,'10000000-0000-4000-8000-000000000002','clarification','bad link')",
        [DEMO],
      ),
    );
  });
  await pass(
    'Explicit none is persisted separately from unknown and null; other types are still rejected',
    async () => {
      for (const [i, type] of ['none', 'unknown', null].entries()) {
        const r = await db.query(
          "insert into water_advisories(organization_id,record_id,fingerprint,source_file,advisory_type) values($1,$2,$3,'normalization-qa',$4) returning advisory_type",
          [DEMO, `type-${i}`, String(i + 1).repeat(64), type],
        );
        assert.equal(r.rows[0].advisory_type, type);
      }
      await assert.rejects(
        db.query(
          "insert into water_advisories(organization_id,record_id,fingerprint,source_file,advisory_type) values($1,'invalid-type',$2,'qa','safe')",
          [DEMO, 'f'.repeat(64)],
        ),
      );
    },
  );
  console.log(`${checks} community database checks passed.`);
} finally {
  await db.close();
}
