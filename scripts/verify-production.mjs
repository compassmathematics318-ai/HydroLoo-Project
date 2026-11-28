import { chromium } from '@playwright/test';
const base = process.env.HYDROLOO_TEST_URL || 'https://hydroloo.pages.dev';
const paths = [
  '/',
  '/app',
  '/app/systems',
  '/manifest.webmanifest',
  '/sw.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];
for (const path of paths) {
  const r = await fetch(base + path, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  console.log('HTTP', r.status, path);
  if (path === '/')
    console.log('CSP', r.headers.get('content-security-policy') ? 'present' : 'MISSING');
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
