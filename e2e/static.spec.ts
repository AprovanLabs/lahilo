import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Smoke test of dist/ as the public host serves it: static files, no API, and a strict policy.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const PRIVACY = ['/privacy', '/account/privacy-policy', '/account/request-android-account-deletion'];
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.md': 'text/plain; charset=utf-8',
};

let server: http.Server;
let origin = '';

test.beforeAll(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x').pathname;
    const rel = url === '/' ? '/index.html' : PRIVACY.includes(url) ? '/privacy.html' : url;
    const file = path.join('dist', rel);
    const headers = { 'content-security-policy': CSP };
    if (url.startsWith('/api/') || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
      res.writeHead(404, headers).end('Not found');
      return;
    }
    res.writeHead(200, { ...headers, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.afterAll(() => {
  server.close();
});

test('static hosting works under the content security policy', async ({ page }) => {
  const problems: string[] = [];
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(`${origin}/`) && !/^(data|blob):/.test(u)) problems.push(`cross-origin: ${u}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('/api/ai/status')) problems.push(`${r.status()}: ${r.url()}`);
  });
  page.on('console', (m) => {
    if (/content security policy/i.test(m.text())) problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  await page.exposeFunction('reportViolation', (v: string) => problems.push(`blocked: ${v}`));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as any).reportViolation(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });

  const version = await (await page.request.get(`${origin}/version.json`)).json();
  expect(version.commit).toMatch(/^[0-9a-f]{40}$/);

  await page.goto(origin);
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.getByRole('button', { name: /Beginner/ }).click();
  await page.locator('a.book-card[href="#/book/market"]').click();
  await page.locator('a[href="#/read/market"]').first().click();
  await page.locator('.w').getByText('mercado', { exact: true }).first().click();
  await expect(page.getByRole('complementary', { name: 'Definition' })).toContainText('market');
  await page.getByRole('button', { name: 'Close definition' }).click();
  await page.locator('.peek').first().click();
  await expect(page.getByRole('button', { name: 'Break it down' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: /Explain in depth/ })).toHaveCount(0);

  await page.goto(`${origin}/#/settings`);
  await expect(page.getByText(/Lookups, explanations, quizzes, and lesson drafts all run/)).toBeVisible();
  await expect(page.getByLabel('AI access code')).toHaveCount(0);
  await page.getByRole('link', { name: 'Read the privacy policy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();

  for (const p of PRIVACY) {
    await page.goto(origin + p);
    await expect(page.locator('#delete-account')).toBeVisible();
  }
  await page.waitForLoadState('networkidle');
  expect(problems).toEqual([]);
});
