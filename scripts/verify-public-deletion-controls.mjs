import { chromium, devices, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const base = 'https://hydroloo.pages.dev';
const entry = readFileSync('dist/index.html', 'utf8').match(/src="(\/assets\/[^\"]+\.js)"/)?.[1];
const browser = await chromium.launch();
mkdirSync('test-results', { recursive: true });
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext(mobile ? { ...devices['iPhone 13'], defaultBrowserType: undefined } : {});
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    let mutations = 0;
    page.on('request', req => { if (req.url().includes('/rest/v1/') && req.method() !== 'GET' && req.method() !== 'OPTIONS') mutations++; });
    for (const path of ['/', '/app', '/app/advisories']) {
      const response = await page.goto(base + path);
      assert.equal(response.status(), 200);
      assert.ok((await response.text()).includes(entry));
      await expect(page.locator('main h1')).toBeVisible();
      console.log('PASS Fresh', mobile ? 'mobile' : 'desktop', base + path, 'current build');
    }
    await expect(page.getByRole('checkbox', { name: 'Demo management mode' })).toBeVisible();
    const remove = page.getByRole('button', { name: 'Delete Selected Records', exact: true });
    await expect(remove).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Demo management mode' }).check();
    const table = page.getByRole('table', { name: 'Saved water advisories' });
    const boxes = table.locator('tbody input[type=checkbox]:enabled');
    await expect(boxes.first()).toBeEnabled();
    await boxes.nth(0).check(); await boxes.nth(1).check();
    await expect(page.getByText('2 records selected', { exact: true })).toBeVisible();
    await expect(table.getByRole('checkbox', { name: 'Select All', exact: true })).toBeEnabled();
    await remove.click();
    await expect(page.getByRole('dialog')).toContainText('2 records will be deleted');
    await expect(page.getByRole('button', { name: 'Confirm Deletion', exact: true })).toBeEnabled();
    await page.screenshot({ path: `test-results/public-deletion-${mobile ? 'mobile' : 'desktop'}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('2 records selected', { exact: true })).toBeVisible();
    assert.equal(mutations, 0, 'Read-only verification must not change existing records');
    assert.ok(await page.locator('body').evaluate(el => el.scrollWidth <= innerWidth));
    console.log('PASS Demo management, row checkboxes, Select All, selected count, bulk delete dialog, confirmation button and cancellation; no writes');
    await context.close();
  }
} finally { await browser.close(); }
