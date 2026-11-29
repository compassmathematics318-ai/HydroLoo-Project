import { test, expect, devices, type BrowserContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
// A test-only REST bridge exercises the actual migration under the anon role.
// Production always uses hosted Supabase; this bridge never ships in the app.
import { createDatabase } from '../../scripts/database.mjs';
const sample = JSON.parse(readFileSync('feed_in_data/sample_water_advisories.json', 'utf8'));
const newTables = [
  'water_advisories',
  'community_requests',
  'request_updates',
  'filtration_systems',
  'maintenance_records',
  'water_quality_records',
  'issue_reports',
];
async function bridge(context: BrowserContext, pg: any, control: { fail: boolean }) {
  await context.route('**/rest/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      table = url.pathname.split('/').at(-1)!;
    if (table === 'delete_demo_advisories') {
      if (control.fail)
        return route.fulfill({ status: 503, json: { message: 'Simulated deletion failure' } });
      try {
        const input = req.postDataJSON();
        const result = await pg.query('select public.delete_demo_advisories($1::uuid[],$2) as n', [
          input.record_ids,
          input.confirm_deletion,
        ]);
        return route.fulfill({ status: 200, json: result.rows[0].n });
      } catch (e) {
        return route.fulfill({ status: 400, json: { message: (e as Error).message } });
      }
    }
    if (!newTables.includes(table)) return route.continue();
    try {
      if (req.method() === 'POST') {
        if (control.fail)
          return route.fulfill({ status: 503, json: { message: 'Simulated save failure' } });
        const payload = req.postDataJSON(),
          rows = Array.isArray(payload) ? payload : [payload];
        const inserted = await pg.transaction(async (tx: any) => {
          const out = [];
          for (const r of rows) {
            const keys = Object.keys(r);
            if (keys.some((k) => !/^\w+$/.test(k))) throw new Error('Invalid field');
            const conflict =
              table === 'water_advisories' ? 'organization_id,fingerprint,deleted_at' : 'id';
            const result = await tx.query(
              `insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => '$' + (i + 1)).join(',')}) on conflict (${conflict}) do nothing returning *`,
              Object.values(r),
            );
            out.push(...result.rows);
          }
          return out;
        });
        return route.fulfill({ status: 201, json: inserted });
      }
      const terms = [],
        values = [];
      for (const key of ['organization_id', 'id']) {
        const v = url.searchParams.get(key);
        if (v?.startsWith('eq.')) {
          values.push(v.slice(3));
          terms.push(`${key}=$${values.length}`);
        }
      }
      const rows = (
        await pg.query(
          `select * from ${table}${terms.length ? ' where ' + terms.join(' and ') : ''} order by id`,
          values,
        )
      ).rows;
      for (const row of rows)
        for (const k of [
          'date_issued',
          'date_last_updated',
          'installation_date',
          'maintenance_date',
          'testing_date',
          'reported_date',
          'last_maintenance_date',
          'next_maintenance_date',
        ])
          if (row[k] instanceof Date) row[k] = row[k].toISOString().slice(0, 10);
      const singleton = req.headers().accept?.includes('vnd.pgrst.object');
      return route.fulfill({ status: 200, json: singleton ? rows[0] : rows });
    } catch (e) {
      return route.fulfill({ status: 400, json: { message: (e as Error).message } });
    }
  });
}

test('protected advisory checkboxes and failed deletion preserve records and selections', async ({
  browser,
}) => {
  const pg = await createDatabase();
  await pg.exec('set role anon');
  for (const [id, sample] of [
    ['fictional', true],
    ['protected', false],
    ['unknown', null],
  ] as const) {
    await pg.query(
      "insert into water_advisories(organization_id,record_id,is_sample,fingerprint,source_file) values('00000000-0000-4000-8000-000000000001',$1,$2,$3,'test')",
      [id, sample, createHash('sha256').update(id).digest('hex')],
    );
  }
  const context = await browser.newContext();
  const control = { fail: false };
  await bridge(context, pg, control);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  try {
    await page.goto('/app/advisories');
    await page.getByRole('checkbox', { name: 'Demo management mode' }).check();
    await expect(
      page.getByRole('checkbox', { name: 'Select protected at Unknown location', exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole('checkbox', { name: 'Select unknown at Unknown location', exact: true }),
    ).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Select All', exact: true }).check();
    await expect(page.getByText('1 records selected', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Delete Selected Records', exact: true }).click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    expect(
      (await pg.query('select count(*)::int as n from water_advisories where deleted_at is null'))
        .rows[0].n,
    ).toBe(3);
    await page.getByRole('button', { name: 'Delete Selected Records', exact: true }).click();
    control.fail = true;
    await page.getByRole('button', { name: 'Confirm Deletion', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Simulated deletion failure');
    expect(
      (await pg.query('select count(*)::int as n from water_advisories where deleted_at is null'))
        .rows[0].n,
    ).toBe(3);
    control.fail = false;
    await page.getByRole('button', { name: 'Confirm Deletion', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('1 records deleted');
    await expect(
      page.getByRole('checkbox', { name: 'Select fictional at Unknown location', exact: true }),
    ).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: 'Select All', exact: true })).toBeDisabled();
    expect(
      (await pg.query('select count(*)::int as n from water_advisories where deleted_at is null'))
        .rows[0].n,
    ).toBe(2);
  } finally {
    await context.close();
    await pg.close();
  }
});
test('complete advisory workflow, failed-save drafts, duplicate imports, mobile and cross-context retrieval', async ({
  browser,
}) => {
  const pg = await createDatabase();
  await pg.exec('set role anon');
  const control = { fail: false };
  const desktop = await browser.newContext();
  const mobile = await browser.newContext({
    ...devices['iPhone 13'],
    defaultBrowserType: undefined,
  } as any);
  await bridge(desktop, pg, control);
  await bridge(mobile, pg, control);
  const page = await desktop.newPage(),
    phone = await mobile.newPage();
  page.setDefaultTimeout(15000);
  phone.setDefaultTimeout(15000);
  try {
    await page.goto('/app/advisories');
    await expect(
      page.getByRole('heading', { name: 'Water Advisories', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Advisory dataset').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('[{"record_id":"bad","date_issued":"2026-02-30"}]'),
    });
    await expect(page.getByRole('alert')).toContainText('validation errors');
    await page
      .getByLabel('Advisory dataset')
      .setInputFiles('feed_in_data/sample_water_advisories.json');
    await expect(page.getByText(/6 valid records/)).toBeVisible();
    await page.getByRole('checkbox', { name: /I reviewed/ }).check();
    control.fail = true;
    await page.getByRole('button', { name: 'Confirm import' }).click();
    await expect(page.getByRole('alert')).toContainText('Preview preserved');
    control.fail = false;
    await page.getByRole('button', { name: 'Confirm import' }).click();
    await expect(page.getByRole('status')).toContainText('6 records saved');
    await page.getByRole('button', { name: 'Load fictional sample' }).click();
    await expect(page.getByText(/0 new · 6 exact repeats/)).toBeVisible();
    await page
      .getByLabel('Advisory dataset')
      .setInputFiles('feed_in_data/sample_water_advisories.csv');
    await expect(page.getByText(/0 new · 6 exact repeats/)).toBeVisible();
    const changed = [
      { ...sample[0], notes: 'Distinct revision retained for QA' },
      { ...sample[0], record_id: 'OTHER-ID' },
    ];
    await page.getByLabel('Advisory dataset').setInputFiles({
      name: 'revision.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(changed)),
    });
    await expect(page.getByText(/2 potential duplicates retained as distinct/)).toBeVisible();
    await page.getByRole('checkbox', { name: /I reviewed/ }).check();
    await page.getByRole('button', { name: 'Confirm import' }).click();
    await expect(page.getByRole('status')).toContainText('2 records saved');
    await page.getByRole('button', { name: 'SAMPLE-003', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Request source verification');
    await page.getByRole('link', { name: 'Submit community request', exact: true }).click();
    await page
      .getByRole('combobox', { name: 'Request category', exact: true })
      .selectOption('source_verification');
    await page
      .getByLabel('Concern or information request')
      .fill('Fictional QA: please verify the missing source.');
    control.fail = true;
    await page.getByRole('button', { name: 'Submit request', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Draft retained');
    await page.reload();
    await expect(page.getByLabel('Concern or information request')).toHaveValue(
      'Fictional QA: please verify the missing source.',
    );
    control.fail = false;
    await page.getByRole('button', { name: 'Submit request', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Track community request');
    await expect(page.getByRole('dialog')).toContainText('Submitted');
    const requestURL = page.url();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await page.getByRole('checkbox', { name: /Simulated operator mode/ }).check();
    await page.getByRole('button', { name: 'Track request', exact: true }).click();
    for (const status of ['acknowledged', 'under_review', 'responded', 'resolved']) {
      await page.getByRole('combobox', { name: 'Update status', exact: true }).selectOption(status);
      await page
        .getByLabel('Response or action notes')
        .fill(`Fictional ${status} action: source information requested for demonstration.`);
      if (status === 'responded') {
        control.fail = true;
        await page.getByRole('button', { name: 'Save simulated response' }).click();
        await expect(page.getByRole('alert')).toContainText('Response draft retained');
        control.fail = false;
      }
      await page.getByRole('button', { name: 'Save simulated response' }).click();
      await expect(page.getByRole('status')).toContainText('Simulated response saved');
    }
    await phone.goto(requestURL);
    await expect(phone.getByRole('dialog')).toContainText('Resolved · Simulated operator');
    await phone.reload();
    await expect(phone.getByRole('dialog')).toContainText('Fictional responded action');
    await phone.getByRole('button', { name: 'Close dialog' }).click();
    await expect(
      phone.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth),
    ).resolves.toBe(true);
    await phone.goto('/app/advisories');
    await expect(phone.getByText('8 matching saved records')).toBeVisible();
    await expect(
      phone.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth),
    ).resolves.toBe(true);
    await phone.screenshot({ path: 'test-results/advisories-mobile.png', fullPage: true });
    await page.goto('/app/community');
    await expect(page.getByText('100.0%')).toHaveCount(2);
    await page.screenshot({ path: 'test-results/community-desktop.png', fullPage: true });
    await page.goto('/app/advisories');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export advisory CSV' }).click();
    expect((await download).suggestedFilename()).toContain('advisory-analysis');
  } finally {
    await desktop.close();
    await mobile.close();
    await pg.close();
  }
});
