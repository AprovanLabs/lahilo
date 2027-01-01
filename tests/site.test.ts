import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const SITE = 'https://lahilo.aprovan.com';
const html = fs.readFileSync('index.html', 'utf8');
const meta = (key: string) => html.match(new RegExp(`(?:property|name)="${key}" content="([^"]+)"`))?.[1];
const exists = (url: string) => fs.existsSync(`public${url.replace(SITE, '')}`);

describe('public site', () => {
  it('has link preview metadata and a preview image', () => {
    expect(html).toContain(`<link rel="canonical" href="${SITE}/" />`);
    for (const k of ['description', 'og:title', 'og:description', 'og:url', 'twitter:card', 'twitter:title'])
      expect(meta(k), k).toBeTruthy();
    for (const k of ['og:image', 'twitter:image']) {
      expect(meta(k)).toMatch(new RegExp(`^${SITE}/`));
      expect(exists(meta(k)!)).toBe(true);
    }
  });

  it('links icons that exist at their stated sizes', () => {
    for (const [, href] of html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"/g))
      expect(exists(href), href).toBe(true);
    expect(fs.readFileSync('public/favicon.ico').readUInt32LE(0)).toBe(0x00010000);
    const { icons } = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
    expect(icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    for (const i of icons) {
      const png = fs.readFileSync(`public${i.src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(i.sizes);
    }
  });

  it('keeps the privacy contact in one place', () => {
    const page = fs.readFileSync('public/privacy.html', 'utf8');
    expect(page.match(/mailto:/g)).toHaveLength(1);
    expect(page).toContain('id="delete-account"');
    expect(page).toContain('id="contact"');
    expect(page).not.toMatch(/<script|(?:src|srcset)="https?:/);
  });

  it('lists real pages in the sitemap', () => {
    expect(fs.readFileSync('public/robots.txt', 'utf8')).toContain(`${SITE}/sitemap.xml`);
    for (const [, loc] of fs.readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g))
      if (loc !== `${SITE}/`) expect(exists(`${loc}.html`), loc).toBe(true);
  });
});
