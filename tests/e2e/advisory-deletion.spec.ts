import { test, expect, devices, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
const org = '00000000-0000-4000-8000-000000000001';

test('fictional advisory selection, cancel, failure, individual/bulk deletion, history, reimport and mobile sync', async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const marker = `DELETE-QA-${Date.now()}`;
  const records = [1, 2, 3].map((n) => ({
    record_id: `${marker}-${n}`,
    location_name: `${marker} fictional site ${n}`,
    municipality: 'Fictional test municipality',
    province: 'Ontario',
    advisory_status: 'Unknown',
    advisory_type: 'None',
    date_issued: '2026-01-01',
    date_last_updated: null,
    source_agency: null,
    notes: 'Temporary fictional production deletion verification.',
    is_sample: 'true',
  }));
  const baseline = await db
    .from('water_advisories')
    .select('*')
    .eq('organization_id', org)
    .is('deleted_at', null);
  expect(baseline.error).toBeNull();
  const initialNone = baseline.data!.filter(r => r.advisory_type === 'none').length;
  const expectNoneCount = async (count: number) => {
    const chart = page.getByRole('region', { name: 'Advisory types', exact: true });
    if (count) await expect(chart.getByRole('button', { name: `None: ${count} records; filter advisories`, exact: true })).toBeVisible();
    else await expect(chart.getByRole('button', { name: /^None:/ })).toHaveCount(0);
  };
  const active = async () => {
    const result = await db
      .from('water_advisories')
      .select('*')
      .in(
        'record_id',
        records.map((r) => r.record_id),
      )
      .is('deleted_at', null);
    expect(result.error).toBeNull();
    return result.data!;
  };
  const upload = async (p: Page, rows = records) => {
    await p.getByLabel('Advisory dataset').setInputFiles({
      name: `${marker}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(rows)),
    });
    await expect(p.getByText(new RegExp(`${rows.length} valid records`))).toBeVisible();
    await p.getByRole('checkbox', { name: /I reviewed/ }).check();
    await p.getByRole('button', { name: 'Confirm import', exact: true }).click();
    await expect(p.getByRole('status').filter({ hasText: 'Import complete' })).toContainText(
      `${rows.length} records saved`,
    );
  };
  const total = page
    .locator('.stat-card')
    .filter({ has: page.getByText('Total records', { exact: true }) })
    .locator('strong');
  await page.goto('/app/advisories');
  await expect(total).toHaveText(String(baseline.data!.length));
  await upload(page);
  await expectNoneCount(initialNone + 3);
  const initial = await active();
  expect(initial).toHaveLength(3);
  const first = initial.find((r) => r.record_id === records[0].record_id)!;
  const requestId = randomUUID();
  expect(
    (
      await db.from('community_requests').insert({
        id: requestId,
        organization_id: org,
        advisory_id: first.id,
        category: 'clarification',
        description: `${marker}: fictional history preservation test`,
        is_simulated: true,
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await db.from('request_updates').insert({
        id: randomUUID(),
        organization_id: org,
        request_id: requestId,
        status: 'acknowledged',
        message: `${marker}: simulated response retained after deletion`,
        is_simulated: true,
      })
    ).error,
  ).toBeNull();
  const historyBefore = await db
    .from('request_updates')
    .select('*')
    .eq('request_id', requestId)
    .order('id');
  await page.getByLabel('Search advisories').fill(marker);
  const table = page.getByRole('table', { name: 'Saved water advisories' });
  const select = (n: number) =>
    table.getByRole('checkbox', {
      name: `Select ${records[n].record_id} at ${records[n].location_name}`,
      exact: true,
    });
  const remove = page.getByRole('button', { name: 'Delete Selected Records', exact: true });
  await expect(remove).toBeDisabled();
  await expect(select(0)).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Demo management mode' }).check();
  await table.getByRole('checkbox', { name: 'Select All', exact: true }).check();
  await expect(page.getByText('3 records selected', { exact: true })).toBeVisible();
  await select(1).uncheck();
  await expect(page.getByText('2 records selected', { exact: true })).toBeVisible();
  expect(
    await table
      .getByRole('checkbox', { name: 'Select All', exact: true })
      .evaluate((el: HTMLInputElement) => el.indeterminate),
  ).toBe(true);
  await select(1).check();
  await table.getByRole('checkbox', { name: 'Select All', exact: true }).uncheck();
  await expect(remove).toBeDisabled();
  await select(0).check();
  let calls = 0;
  page.on('request', (r) => {
    if (r.url().includes('/rpc/delete_demo_advisories')) calls++;
  });
  await remove.click();
  await expect(page.getByRole('dialog')).toContainText('1 records will be deleted');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(calls).toBe(0);
  expect(await active()).toHaveLength(3);
  await expect(select(0)).toBeChecked();
  await page.route('**/rest/v1/rpc/delete_demo_advisories', (route) =>
    route.fulfill({ status: 503, json: { message: 'Temporary deletion test failure' } }),
  );
  await remove.click();
  await page.getByRole('button', { name: 'Confirm Deletion', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    'Temporary deletion test failure',
  );
  await expect(page.getByRole('dialog')).toContainText('Your selection is retained');
  expect(await active()).toHaveLength(3);
  await expect(page.getByRole('status').filter({ hasText: 'records deleted' })).toHaveCount(0);
  await page.unroute('**/rest/v1/rpc/delete_demo_advisories');
  const phoneContext = await browser.newContext({
    ...devices['iPhone 13'],
    defaultBrowserType: undefined,
  } as any);
  try {
    const phone = await phoneContext.newPage();
    phone.setDefaultTimeout(15000);
    await phone.goto(new URL('/app/advisories', page.url()).href);
    await phone.getByLabel('Search advisories').fill(marker);
    await expect(
      phone.getByRole('table', { name: 'Saved water advisories' }).locator('tbody tr'),
    ).toHaveCount(3);
    await page.getByRole('button', { name: 'Confirm Deletion', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'records deleted' })).toContainText(
      '1 records deleted',
    );
    expect(await active()).toHaveLength(2);
    await expect(total).toHaveText(String(baseline.data!.length + 2));
    await expectNoneCount(initialNone + 2);
    await expect(
      phone.getByRole('table', { name: 'Saved water advisories' }).locator('tbody tr'),
    ).toHaveCount(2, { timeout: 40000 });
    await phone.getByRole('checkbox', { name: 'Demo management mode' }).check();
    await phone.getByRole('checkbox', { name: 'Select All', exact: true }).check();
    await phone.getByRole('button', { name: 'Delete Selected Records', exact: true }).click();
    await expect(phone.getByRole('dialog')).toContainText('2 records will be deleted');
    expect(await phone.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(
      true,
    );
    await phone.screenshot({
      path: 'test-results/deletion-mobile-confirmation.png',
      fullPage: true,
    });
    await phone.getByRole('button', { name: 'Confirm Deletion', exact: true }).click();
    await expect(phone.getByRole('status').filter({ hasText: 'records deleted' })).toContainText(
      '2 records deleted',
    );
    expect(await active()).toHaveLength(0);
    await expect(table).toHaveCount(0, { timeout: 40000 });
    await expect(total).toHaveText(String(baseline.data!.length));
    await expectNoneCount(initialNone);
    await page.reload();
    await upload(page, [records[0]]);
    await expectNoneCount(initialNone + 1);
    const restored = await active();
    expect(restored).toHaveLength(1);
    expect(restored[0].id).not.toBe(first.id);
    expect(restored[0].record_id).toBe(first.record_id);
    const original = await db.from('water_advisories').select('*').eq('id', first.id).single();
    expect(original.data.deleted_at).toBeTruthy();
    const request = await db.from('community_requests').select('*').eq('id', requestId).single();
    expect(request.data.advisory_id).toBe(first.id);
    expect(
      (await db.from('request_updates').select('*').eq('request_id', requestId).order('id')).data,
    ).toEqual(historyBefore.data);
    await page.getByLabel('Search advisories').fill(marker);
    await page.getByRole('checkbox', { name: 'Demo management mode' }).check();
    await table.getByRole('checkbox', { name: 'Select All', exact: true }).check();
    await remove.click();
    await page.getByRole('button', { name: 'Confirm Deletion', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'records deleted' })).toContainText(
      '1 records deleted',
    );
    expect(await active()).toHaveLength(0);
    await page.goto(`/app/community?id=${requestId}`);
    await expect(page.getByRole('dialog')).toContainText(
      'simulated response retained after deletion',
    );
    await page.getByRole('link', { name: /View associated advisory/ }).click();
    await expect(page.getByRole('dialog')).toContainText('archived original');
    await expect(
      page.getByRole('button', { name: 'Submit community request', exact: true }),
    ).toHaveCount(0);
    const after = await db
      .from('water_advisories')
      .select('*')
      .in(
        'id',
        baseline.data!.map((r) => r.id),
      );
    expect(after.error).toBeNull();
    expect(after.data!.sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      baseline.data!.sort((a, b) => a.id.localeCompare(b.id)),
    );
  } finally {
    await phoneContext.close();
  }
});
