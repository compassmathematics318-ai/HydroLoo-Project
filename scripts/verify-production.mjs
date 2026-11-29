import { chromium } from '@playwright/test';
const base = process.env.HYDROLOO_TEST_URL || 'https://hydroloo.pages.dev';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const paths = [
  '/',
  '/app',
  '/app/systems',
  '/app/advisories',
  '/app/community',
  '/manifest.webmanifest',
  '/sw.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];
for (const path of paths) {
  const r = await fetch(base + path, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  console.log('HTTP', r.status, path);
  if (['/', '/app', '/app/advisories', '/sw.js'].includes(path)) {
    assert.match(r.headers.get('cache-control') || '', /no-cache/);
    console.log('PASS Cache revalidation:', path);
  }
  if (path === '/')
    console.log('CSP', r.headers.get('content-security-policy') ? 'present' : 'MISSING');
}
const deployedHTML = await (await fetch(base, { signal: AbortSignal.timeout(20000) })).text();
const builtHTML = readFileSync('dist/index.html', 'utf8');
const entry = builtHTML.match(/src="(\/assets\/[^\"]+\.js)"/)?.[1];
assert.ok(
  entry && deployedHTML.includes(entry),
  'Public origin must serve the current built entry asset',
);
console.log('PASS Current build is served by public origin');
for (const format of ['json', 'csv']) {
  const response = await fetch(`${base}/sample_water_advisories.${format}`, {
    signal: AbortSignal.timeout(20000),
  });
  assert.ok(response.ok);
  assert.equal(
    await response.text(),
    readFileSync(`feed_in_data/sample_water_advisories.${format}`, 'utf8'),
  );
  console.log('PASS Original sample served unchanged:', format);
}
const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
try {
  await page.goto(base + '/app');
  await page.getByRole('heading', { name: 'Workspace overview' }).waitFor();
  const scope = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return reg.scope;
  });
  console.log('Service worker ready:', scope);
  const worker = await (await fetch(base + '/sw.js')).text();
  assert.ok(worker.includes('hydroloo-offline-v5'));
  const keys = await page.evaluate(() => caches.keys());
  assert.ok(keys.includes('hydroloo-offline-v5'));
  assert.ok(!keys.some((k) => k.startsWith('hydroloo-') && k !== 'hydroloo-offline-v5'));
  console.log('PASS Latest service worker active; no old Hydroloo caches');
  await page.reload();
  await page.getByRole('heading', { name: 'Workspace overview' }).waitFor();
  await context.setOffline(true);
  await page.goto(base + '/app/systems');
  await page.getByRole('heading', { name: 'You’re offline' }).waitFor();
  console.log('PASS Offline navigation renders honest connection help');
} finally {
  await context.setOffline(false);
  await context.close();
  await browser.close();
}
