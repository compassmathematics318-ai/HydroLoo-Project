import { test, expect, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import {
  advisoryTypeLabel,
  advisoryTypeLabels,
  advisoryTypeKey,
  fingerprint,
  validateDataset,
} from '../../src/lib/advisories';
const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
test('database advisory types match table, sample details and chart filters on desktop and mobile', async ({
  browser,
  baseURL,
}) => {
  const stored = await db
    .from('water_advisories')
    .select('*')
    .eq('organization_id', '00000000-0000-4000-8000-000000000001')
    .is('deleted_at', null)
    .order('id');
  expect(stored.error).toBeNull();
  const records = stored.data!;
  const samples = validateDataset(
    readFileSync('feed_in_data/sample_water_advisories.json', 'utf8'),
    'json',
    new Date().toISOString().slice(0, 10),
  ).records;
  const sampleFingerprints = await Promise.all(samples.map(fingerprint));
  for (const mobile of [false, true]) {
    const context = await browser.newContext(
      mobile ? ({ ...devices['iPhone 13'], defaultBrowserType: undefined } as any) : {},
    );
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    try {
      await page.goto(`${baseURL}/app/advisories`);
      const table = page.getByRole('table', { name: 'Saved water advisories' });
      await expect(table.locator('tbody tr')).toHaveCount(records.length);
      await expect(
        table.getByRole('columnheader', { name: 'Advisory Type', exact: true }),
      ).toBeVisible();
      await expect(
        table.getByRole('columnheader', { name: 'Recorded status', exact: true }),
      ).toBeVisible();
      await expect(
        table.getByRole('columnheader', { name: 'Review flags', exact: true }),
      ).toBeVisible();
      expect(await table.locator('tbody .advisory-type-badge').allTextContents()).toEqual(
        records.map((r) => advisoryTypeLabel(r.advisory_type)),
      );
      for (const hash of sampleFingerprints) {
        const index = records.findIndex((r) => r.fingerprint === hash);
        expect(index).toBeGreaterThanOrEqual(0);
        await table.locator('tbody tr').nth(index).getByRole('button').click();
        await expect(page.getByRole('dialog').locator('.advisory-type-summary')).toContainText(
          'Advisory Type',
        );
        await expect(page.getByRole('dialog').locator('.advisory-type-badge')).toHaveText(
          advisoryTypeLabel(records[index].advisory_type),
        );
        if (records[index].record_id === 'SAMPLE-003') {
          await expect(page.getByRole('dialog')).toContainText(
            'advisory type (advisory_type), issue date (date_issued)',
          );
          await expect(page.getByRole('dialog')).toContainText('source agency (source_agency)');
        }
        if (records[index].record_id === 'SAMPLE-004')
          await page.screenshot({
            path: `test-results/type-popup-${mobile ? 'mobile' : 'desktop'}.png`,
          });
        await page.getByRole('button', { name: 'Close dialog' }).click();
      }
      for (const [key, label] of Object.entries(advisoryTypeLabels)) {
        const matching = records.filter((r) => advisoryTypeKey(r.advisory_type) === key);
        await page.getByLabel('Search advisories').fill('no-matching-record');
        if (matching.length) {
          const button = page.getByRole('button', {
            name: `${label}: ${matching.length} records; filter advisories`,
            exact: true,
          });
          await button.focus();
          await button.press('Enter');
          await expect(
            page.getByRole('heading', { name: 'Advisory records', exact: true }),
          ).toBeFocused();
          await expect(page.getByLabel('Search advisories')).toHaveValue('');
          await expect(page.getByLabel('Advisory Type filter', { exact: true })).toHaveValue(key);
          await expect(table.locator('tbody tr')).toHaveCount(matching.length);
          await expect(table.locator('thead')).toBeInViewport();
          expect(await table.locator('tbody .advisory-type-badge').allTextContents()).toEqual(
            matching.map(() => label),
          );
          await expect(page.getByRole('heading', { name: 'Advisory records', exact: true })).toBeInViewport();
        } else {
          await page.getByRole('button', { name: 'Clear Filters', exact: true }).click();
          await page.getByLabel('Advisory Type filter', { exact: true }).selectOption(key);
          await expect(page.getByText('No matching advisories', { exact: true })).toBeVisible();
        }
        await page.getByRole('button', { name: 'Clear Filters', exact: true }).click();
        await expect(table.locator('tbody tr')).toHaveCount(records.length);
      }
      await page.getByLabel('Advisory Type filter', { exact: true }).selectOption('none');
      await expect(table.locator('tbody tr')).toHaveCount(
        records.filter((r) => r.advisory_type === 'none').length,
      );
      expect(await page.locator('body').evaluate((el) => el.scrollWidth <= innerWidth)).toBe(true);
    } finally {
      await context.close();
    }
  }
});
