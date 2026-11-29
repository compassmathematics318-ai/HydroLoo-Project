import assert from 'node:assert/strict';
import { createDatabase, DEMO } from './database.mjs';
const db = await createDatabase();
let checks = 0;
async function pass(name, fn) {
  await fn();
  checks++;
  console.log('PASS', name);
}
const insert = async (id, sample = true, org = DEMO) =>
  (
    await db.query(
      "insert into water_advisories(organization_id,record_id,fingerprint,source_file,is_sample) values($1,$2,$3,'deletion-qa', $4) returning *",
      [org, id, id.padEnd(64, 'a'), sample],
    )
  ).rows[0];
const remove = (ids, confirmed = true) =>
  db.query('select public.delete_demo_advisories($1::uuid[],$2) as n', [ids, confirmed]);
const active = async (id) =>
  (await db.query('select deleted_at is null as active from water_advisories where id=$1', [id]))
    .rows[0]?.active;
try {
  const other = '00000000-0000-4000-8000-000000000002';
  await db.query('insert into organizations(id,name) values($1,$2)', [
    other,
    'Private deletion QA',
  ]);
  const privateRow = await insert('e', true, other);
  await db.exec('set role anon');
  const a = await insert('a'),
    b = await insert('b'),
    c = await insert('c'),
    real = await insert('d', false),
    unknown = await insert('f', null);
  const req = (
    await db.query(
      "insert into community_requests(organization_id,advisory_id,category,description) values($1,$2,'clarification','Fictional retained request') returning id",
      [DEMO, a.id],
    )
  ).rows[0];
  await db.query(
    "insert into request_updates(organization_id,request_id,status,message) values($1,$2,'acknowledged','Fictional retained response')",
    [DEMO, req.id],
  );
  await pass('Unconfirmed deletion changes nothing', async () => {
    await assert.rejects(remove([a.id], false));
    assert.equal(await active(a.id), true);
  });
  await pass('Single deletion persists with server-authored time', async () => {
    assert.equal((await remove([a.id])).rows[0].n, 1);
    assert.equal(await active(a.id), false);
  });
  await pass('Request association and response history survive deletion unchanged', async () => {
    assert.equal(
      (await db.query('select advisory_id from community_requests where id=$1', [req.id])).rows[0]
        .advisory_id,
      a.id,
    );
    assert.equal(
      (await db.query('select message from request_updates where request_id=$1', [req.id])).rows[0]
        .message,
      'Fictional retained response',
    );
  });
  await pass(
    'Deleted history is immutable and unavailable for new request associations',
    async () => {
      const r = await db.query(
        'update water_advisories set deleted_at=null where id=$1 returning id',
        [a.id],
      );
      assert.equal(r.rows.length, 0);
      await assert.rejects(
        db.query(
          "insert into community_requests(organization_id,advisory_id,category,description) values($1,$2,'clarification','blocked')",
          [DEMO, a.id],
        ),
      );
      await assert.rejects(db.query('delete from water_advisories where id=$1', [a.id]));
    },
  );
  await pass(
    'Reimport creates a new active identity and preserves original ID and old history',
    async () => {
      const again = await insert('a');
      assert.notEqual(again.id, a.id);
      assert.equal(again.record_id, a.record_id);
      assert.equal(again.deleted_at, null);
      await assert.rejects(insert('a'));
      assert.equal(await active(a.id), false);
    },
  );
  await pass(
    'Mixed protected selection fails atomically; false and unknown remain protected',
    async () => {
      await assert.rejects(remove([b.id, real.id]));
      assert.equal(await active(b.id), true);
      assert.equal(await active(real.id), true);
      await assert.rejects(remove([b.id, unknown.id]));
      assert.equal(await active(b.id), true);
      assert.equal(await active(unknown.id), true);
    },
  );
  await pass('Private tenant and stale selections fail atomically', async () => {
    await assert.rejects(remove([b.id, privateRow.id]));
    assert.equal(await active(b.id), true);
    await assert.rejects(remove([b.id, a.id]));
    assert.equal(await active(b.id), true);
  });
  await pass('Empty, duplicate and null IDs are rejected', async () => {
    await assert.rejects(remove([]));
    await assert.rejects(remove([b.id, b.id]));
    await assert.rejects(remove([b.id, null]));
    assert.equal(await active(b.id), true);
  });
  await pass('Public caller cannot relabel a protected row or insert deleted history', async () => {
    await assert.rejects(
      db.query('update water_advisories set is_sample=true where id=$1', [real.id]),
    );
    await assert.rejects(
      db.query(
        "insert into water_advisories(organization_id,record_id,fingerprint,source_file,is_sample,deleted_at) values($1,'bad',$2,'qa',true,now())",
        [DEMO, '0'.repeat(64)],
      ),
    );
  });
  await pass('Bulk deletion returns exact count and leaves unselected records intact', async () => {
    assert.equal((await remove([b.id, c.id])).rows[0].n, 2);
    assert.equal(await active(b.id), false);
    assert.equal(await active(c.id), false);
    assert.equal(await active(real.id), true);
  });
  console.log(`${checks} advisory deletion database checks passed.`);
} finally {
  await db.close();
}
