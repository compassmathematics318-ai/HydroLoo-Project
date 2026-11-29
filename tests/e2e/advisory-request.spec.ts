import { test, expect, devices } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { advisoryRequestDescription, fingerprint, validateDataset } from '../../src/lib/advisories';
const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
test('all six sample advisories submit linked requests with Submitted status, retry safely and persist across devices', async ({
  page,
  browser,
}) => {
  const samples = validateDataset(
    readFileSync('feed_in_data/sample_water_advisories.json', 'utf8'),
    'json',
    new Date().toISOString().slice(0, 10),
  ).records;
  const phoneContext = await browser.newContext({
    ...devices['iPhone 13'],
    defaultBrowserType: undefined,
  } as any);
  const phone = await phoneContext.newPage();
  phone.setDefaultTimeout(15000);
  try {
    for (const [i, sample] of samples.entries()) {
      const row = await db
        .from('water_advisories')
        .select('*')
        .eq('fingerprint', await fingerprint(sample))
        .is('deleted_at', null)
        .single();
      expect(row.error).toBeNull();
      await page.goto(`/app/advisories?id=${row.data.id}`);
      await expect(page.getByRole('dialog')).toContainText(sample.record_id);
      let retriedId = '';
      if (i === 0)
        await page.route('**/rest/v1/community_requests*', async (route) => {
          if (route.request().method() !== 'POST') return route.continue();
          retriedId = route.request().postDataJSON().id;
          // Simulate losing the acknowledgement after Supabase has committed the request.
          const response = await route.fetch();
          expect(response.ok()).toBe(true);
          await route.fulfill({ status: 503, json: { message: 'Simulated lost acknowledgement' } });
        });
      await page.getByRole('button', { name: 'Submit community request', exact: true }).click();
      if (i === 0) {
        await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
          'Your request is retained',
        );
        await page.unroute('**/rest/v1/community_requests*');
        await page.getByRole('button', { name: 'Submit community request', exact: true }).click();
      }
      await expect(page.getByRole('dialog')).toContainText('Track community request');
      await expect(page.getByRole('dialog').getByRole('status')).toContainText('Request saved');
      await expect(page.getByRole('dialog').locator('.request-current-status')).toHaveText(
        'Current status: Submitted',
      );
      const requestURL = page.url(),
        id = new URL(requestURL).searchParams.get('id')!;
      if (retriedId) expect(id).toBe(retriedId);
      const saved = await db.from('community_requests').select('*').eq('id', id).single();
      expect(saved.error).toBeNull();
      expect(saved.data.advisory_id).toBe(row.data.id);
      expect(saved.data.description).toBe(advisoryRequestDescription(sample));
      expect(saved.data.is_simulated).toBe(true);
      expect((await db.from('request_updates').select('id').eq('request_id', id)).data).toEqual([]);
      await page.getByRole('button', { name: 'View in request list', exact: true }).click();
      const card = page.locator(`#request-${id}`);
      await expect(card).toContainText(`Advisory: ${sample.record_id}`);
      await expect(card).toContainText('Current status: Submitted');
      await expect(card).toBeFocused();
      await page.getByLabel('Search requests').fill(sample.record_id);
      await page.getByLabel('Request status filter').selectOption('submitted');
      await expect(card).toBeVisible();
      await phone.goto(requestURL);
      await phone.reload();
      await expect(phone.getByRole('dialog').locator('.request-current-status')).toHaveText(
        'Current status: Submitted',
      );
      await phone.getByRole('button', { name: 'View in request list', exact: true }).click();
      await expect(phone.locator(`#request-${id}`)).toContainText(`Advisory: ${sample.record_id}`);
      if (i === 0) await phone.screenshot({ path: 'test-results/submitted-request-mobile.png' });
    }
  } finally {
    await phoneContext.close();
  }
});
