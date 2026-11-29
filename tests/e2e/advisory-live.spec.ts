import { test, expect, devices } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { validateDataset, fingerprint, advisoryFields } from '../../src/lib/advisories';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
const org = '00000000-0000-4000-8000-000000000001';

test('original CSV and JSON import, Supabase persistence, and community response across devices', async ({
  page,
  browser,
}) => {
  const records = validateDataset(
    readFileSync('feed_in_data/sample_water_advisories.json', 'utf8'),
    'json',
    new Date().toISOString().slice(0, 10),
  ).records;
  const fingerprints = await Promise.all(records.map(fingerprint));
  await page.goto('/app/advisories');
  await expect(page.getByRole('heading', { name: 'Water Advisories', exact: true })).toBeVisible();
  await expect(page.getByText('Could not refresh shared records.')).toHaveCount(0);
  // CSV first; JSON then exercises equivalent-record detection without editing either original.
  for (const format of ['csv', 'json']) {
    await page
      .getByLabel('Advisory dataset')
      .setInputFiles(`feed_in_data/sample_water_advisories.${format}`);
    await expect(page.getByText(/6 valid records/)).toBeVisible();
    await expect(page.getByText(/Import blocked/)).toHaveCount(0);
    await page.getByRole('checkbox', { name: /I reviewed/ }).check();
    const button = page.getByRole('button', { name: 'Confirm import', exact: true });
    if (await button.isEnabled()) {
      await button.click();
      await expect(page.getByRole('status')).toContainText('Import complete');
    } else await expect(page.getByText(/0 new · 6 exact repeats/)).toBeVisible();
    const stored = await db
      .from('water_advisories')
      .select('*')
      .eq('organization_id', org)
      .is('deleted_at', null)
      .in('fingerprint', fingerprints)
      .abortSignal(AbortSignal.timeout(15000));
    expect(stored.error).toBeNull();
    expect(stored.data).toHaveLength(6);
    for (let i = 0; i < records.length; i++) {
      const row = stored.data!.find((r) => r.fingerprint === fingerprints[i]);
      for (const key of advisoryFields) expect(row[key]).toEqual(records[i][key]);
    }
  }
  await page.reload();
  const saved = await db
    .from('water_advisories')
    .select('*')
    .eq('fingerprint', fingerprints[2])
    .is('deleted_at', null)
    .single();
  expect(saved.error).toBeNull();
  await page.goto(`/app/advisories?id=${saved.data.id}`);
  await expect(page.getByRole('dialog')).toContainText('Riverside');
  await expect(page.getByRole('dialog')).toContainText('Request source verification');
  await page.getByRole('link', { name: 'Submit community request', exact: true }).click();
  const marker = `Fictional normalization QA ${Date.now()}: please clarify this recorded source.`;
  await page
    .getByRole('combobox', { name: 'Request category', exact: true })
    .selectOption('source_verification');
  await page.getByLabel('Concern or information request').fill(marker);
  await page.getByRole('button', { name: 'Submit request', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Track community request');
  const requestURL = page.url();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('checkbox', { name: /Simulated operator mode/ }).check();
  await page.getByLabel('Search requests').fill(marker);
  await page.getByRole('button', { name: 'Track request', exact: true }).click();
  for (const status of ['acknowledged', 'under_review', 'responded', 'resolved']) {
    await page.getByRole('combobox', { name: 'Update status', exact: true }).selectOption(status);
    await page
      .getByLabel('Response or action notes')
      .fill(`Fictional ${status} follow-up for importer verification. Not an authority response.`);
    await page.getByRole('button', { name: 'Save simulated response' }).click();
    await expect(page.getByRole('status')).toContainText('Simulated response saved');
    await expect(page.locator('.request-history li')).toHaveCount(
      ['acknowledged', 'under_review', 'responded', 'resolved'].indexOf(status) + 2,
    );
  }
  const phoneContext = await browser.newContext({
    ...devices['iPhone 13'],
    defaultBrowserType: undefined,
  } as any);
  try {
    const phone = await phoneContext.newPage();
    phone.setDefaultTimeout(15000);
    await phone.goto(requestURL);
    await expect(phone.getByRole('dialog')).toContainText('Resolved · Simulated operator');
    await phone.reload();
    await expect(phone.getByRole('dialog')).toContainText(marker);
    await phone.screenshot({
      path: 'test-results/normalization-request-mobile.png',
      fullPage: true,
    });
    await phone.getByRole('button', { name: 'Close dialog' }).click();
    await phone.goto(new URL('/app/advisories', requestURL).href);
    await expect(phone.getByRole('heading', { name: 'Analysis results' })).toBeVisible();
    expect(await phone.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(
      true,
    );
    await phone.screenshot({
      path: 'test-results/normalization-advisories-mobile.png',
      fullPage: true,
    });
  } finally {
    await phoneContext.close();
  }
});
