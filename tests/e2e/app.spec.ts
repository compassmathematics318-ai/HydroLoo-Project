import { test, expect, chromium, webkit, devices } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
const config = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const db = createClient(config.VITE_SUPABASE_URL, config.VITE_SUPABASE_PUBLISHABLE_KEY, {
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) },
});
const origin = process.env.HYDROLOO_TEST_URL || 'http://127.0.0.1:4179';
const today = new Date().toISOString().slice(0, 10);
const save = async (page: any) => {
  await page.getByRole('button', { name: 'Save record', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
test('public pages, responsive layouts and PWA metadata', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const path of ['/', '/about', '/features', '/impact', '/access', '/demo']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(
      true,
    );
  }
  await page.goto('/');
  await page.screenshot({ path: 'test-results/home-desktop.png', fullPage: true });
  await page.getByRole('link', { name: 'Launch Hydroloo', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Workspace overview' })).toBeVisible();
  await expect(page.getByText('Hydroloo Demo System A').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/dashboard-desktop.png', fullPage: true });
  for (const path of [
    '/app/systems',
    '/app/maintenance',
    '/app/quality',
    '/app/issues',
    '/app/reports',
    '/app/education',
    '/app/settings',
  ]) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
  }
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('/app');
  expect(manifest.icons).toHaveLength(2);
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).status()).toBe(200);
  expect(errors).toEqual([]);
});
test('real Supabase writes synchronize mobile to desktop and desktop to mobile', async () => {
  const browser = await chromium.launch();
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const mobile = await browser.newContext({
    ...devices['iPhone 13'],
    defaultBrowserType: undefined,
  } as any);
  const phone = await mobile.newPage();
  const laptop = await desktop.newPage();
  const name = `Fictional QA ${Date.now()}`;
  let systemId: string | undefined;
  try {
    await phone.goto(`${origin}/app/systems`);
    await expect(phone.getByRole('heading', { name: 'Filtration systems' })).toBeVisible();
    await phone.getByRole('button', { name: 'Add system', exact: true }).click();
    await phone.getByLabel('System name').fill(name);
    await phone.getByLabel('Unique identifier').fill(name);
    await phone.getByLabel(/^Location/).fill('Fictional test facility');
    await phone.getByLabel('System type').fill('Test filter');
    await phone.getByLabel('Maintenance interval (days)').fill('30');
    await save(phone);
    const result = await db.from('filtration_systems').select('*').eq('name', name).single();
    expect(result.error).toBeNull();
    systemId = result.data.id;
    await phone.reload();
    await expect(phone.getByRole('link', { name, exact: true })).toBeVisible();
    await laptop.goto(`${origin}/app/systems`);
    await expect(laptop.getByRole('link', { name, exact: true })).toBeVisible();
    await phone.getByRole('link', { name, exact: true }).click();
    await phone.getByRole('button', { name: 'Add record', exact: true }).click();
    await phone.getByLabel('Maintenance type').fill('Fictional cross-device service');
    await phone.getByLabel(/^Description/).fill('Created on the mobile browser context');
    await phone.getByLabel('Completion status').selectOption('completed');
    await save(phone);
    await laptop.goto(`${origin}/app/systems/${systemId}`);
    await expect(
      laptop.getByRole('heading', { name: 'Fictional cross-device service' }),
    ).toBeVisible();
    await laptop.getByRole('button', { name: 'Water quality', exact: true }).click();
    await laptop.getByRole('button', { name: 'Add record', exact: true }).click();
    await laptop.getByLabel('Testing location').fill('Fictional test outlet');
    await laptop.getByLabel('pH', { exact: true }).fill('7.2');
    await laptop.getByLabel('Testing method').fill('Fictional method');
    await laptop.getByLabel('Testing organization / source').fill('Fictional lab');
    await save(laptop);
    await phone.getByRole('button', { name: 'Water quality', exact: true }).click();
    await phone.getByRole('button', { name: 'Refresh shared records' }).click();
    await expect(phone.getByRole('heading', { name: 'Fictional test outlet' })).toBeVisible();
    await laptop.getByRole('button', { name: 'Issues', exact: true }).click();
    await laptop.getByRole('button', { name: 'Add record', exact: true }).click();
    await laptop.getByLabel(/^Description/).fill('Fictional leak test');
    await laptop.getByLabel('Issue category').selectOption('leak');
    await save(laptop);
    await laptop.getByRole('button', { name: 'Edit', exact: true }).click();
    await laptop.getByLabel('Issue status').selectOption('resolved');
    await laptop.getByLabel('Resolution notes').fill('Fictional fitting repaired');
    await save(laptop);
    await expect(laptop.locator('.badge-resolved')).toBeVisible();
    await phone.goto(`${origin}/app/systems/${systemId}`);
    await phone.getByRole('button', { name: 'Edit system', exact: true }).click();
    await phone.getByLabel(/^Location/).fill('Fictional updated location');
    await save(phone);
    await expect(phone.getByText('Fictional updated location', { exact: true })).toBeVisible();
    await laptop.getByRole('button', { name: 'Refresh shared records' }).click();
    await expect(laptop.getByText('Fictional updated location', { exact: true })).toBeVisible();
    await laptop.goto(`${origin}/app/reports`);
    await expect(laptop.getByRole('heading', { name: 'Reports & insights' })).toBeVisible();
    const download = laptop.waitForEvent('download');
    await laptop.getByRole('button', { name: /Export CSV/ }).click();
    expect((await download).suggestedFilename()).toContain('maintenance_records');
    await phone.goto(`${origin}/app/systems`);
    await phone.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
    await expect(
      phone.getByText(
        'Its maintenance history, water-quality records, and issue reports will also be deleted.',
      ),
    ).toBeVisible();
    await phone.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(phone.getByRole('dialog')).toHaveCount(0);
    await expect(phone.getByRole('link', { name, exact: true })).toHaveCount(0);
    for (const table of ['maintenance_records', 'water_quality_records', 'issue_reports']) {
      const r = await db.from(table).select('id').eq('system_id', systemId);
      expect(r.error).toBeNull();
      expect(r.data).toHaveLength(0);
    }
  } finally {
    if (systemId) await db.from('filtration_systems').delete().eq('id', systemId);
    await browser.close();
  }
});
test('WebKit phone layout, navigation, and offline save handling', async () => {
  const browser = await webkit.launch();
  const context = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/app`);
    await expect(page.getByRole('heading', { name: 'Workspace overview' })).toBeVisible();
    await page.screenshot({ path: 'test-results/dashboard-mobile.png', fullPage: true });
    for (const path of [
      '/',
      '/app/systems',
      '/app/maintenance',
      '/app/quality',
      '/app/issues',
      '/app/reports',
      '/app/settings',
    ]) {
      await page.goto(origin + path);
      await expect(page.locator('main h1')).toBeVisible();
      expect(await page.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(
        true,
      );
    }
    await page.getByRole('button', { name: 'More navigation' }).click();
    await expect(page.getByRole('navigation', { name: 'Application', exact: true })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Application', exact: true })
      .getByRole('link', { name: 'Systems', exact: true })
      .click();
    await page.getByRole('button', { name: 'Add system', exact: true }).click();
    await context.setOffline(true);
    await expect(page.getByRole('button', { name: 'Offline — cannot save' })).toBeDisabled();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  } finally {
    await context.setOffline(false);
    await browser.close();
  }
});

test('stale edits and rejected database writes remain visible without false success', async ({
  page,
}) => {
  const id = crypto.randomUUID();
  const org = '00000000-0000-4000-8000-000000000001';
  const name = `Fictional conflict QA ${Date.now()}`;
  const created = await db
    .from('filtration_systems')
    .insert({
      id,
      organization_id: org,
      name,
      system_identifier: name,
      location: 'Fictional conflict test',
      system_type: 'Filter',
      installation_date: today,
      is_demo: true,
    })
    .select()
    .single();
  expect(created.error).toBeNull();
  try {
    await page.goto(`${origin}/app/systems/${id}`);
    await page.getByRole('button', { name: 'Edit system', exact: true }).click();
    await page.getByLabel('System name').fill('Should not overwrite a newer record');
    const changed = await db
      .from('filtration_systems')
      .update({ notes: 'Changed by another fictional visitor' })
      .eq('id', id);
    expect(changed.error).toBeNull();
    await page.getByRole('button', { name: 'Save record', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('changed or deleted by another visitor');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit system', exact: true }).click();
    await page.getByLabel('Unique identifier').fill('DEMO-A');
    await page.getByRole('button', { name: 'Save record', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('identifier is already in use');
    await expect(page.getByRole('dialog')).toBeVisible();
    const denied = await db.from('organizations').insert({ name: 'Must be rejected' });
    expect(denied.error).not.toBeNull();
    const profiles = await db.from('profiles').select('*');
    expect(profiles.data).toEqual([]);
  } finally {
    await db.from('filtration_systems').delete().eq('id', id);
  }
});

test('shared changes appear automatically without pressing Refresh', async ({ page }) => {
  const id = crypto.randomUUID();
  const name = `Fictional live QA ${Date.now()}`;
  const result = await db.from('filtration_systems').insert({
    id,
    organization_id: '00000000-0000-4000-8000-000000000001',
    name,
    system_identifier: name,
    location: 'Fictional automatic refresh test',
    system_type: 'Filter',
    installation_date: today,
    is_demo: true,
  });
  expect(result.error).toBeNull();
  try {
    await page.goto(`${origin}/app/systems/${id}`);
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    const changed = await db
      .from('filtration_systems')
      .update({ name: `${name} updated` })
      .eq('id', id);
    expect(changed.error).toBeNull();
    await expect(page.getByRole('heading', { name: `${name} updated`, exact: true })).toBeVisible({
      timeout: 40000,
    });
  } finally {
    await db.from('filtration_systems').delete().eq('id', id);
  }
});
