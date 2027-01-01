// Shared helpers for rendering artwork with headless Chromium.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { chromium } from '@playwright/test';

export const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

export const C = {
  bg: '#fbfaf6',
  ink: '#15141a',
  muted: '#5f5d68',
  green: '#8fe78a',
  greenSoft: '#e3f6e0',
  purple: '#bd99fe',
  purpleSoft: '#efe7ff',
  dark: '#16151b',
};

const pathOf = (f) => readFileSync(at(`brand/${f}`), 'utf8').match(/ d="([^"]+)"/)[1];
export const markPath = pathOf('mark.svg');
export const wordPath = pathOf('wordmark.svg');

/** The Lahilo mark, centered in a square viewBox. `scale` is the mark height as a share of the box. */
export function mark({ scale = 0.62, circle = C.green, ink = C.ink, bg = 'none' } = {}) {
  const h = 14.2;
  const k = (100 * scale) / h;
  const tx = 50 - 5.5 * k;
  const ty = 50 - 12.9 * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%"><g><rect width="100" height="100" fill="${bg}"/><g transform="translate(${tx} ${ty}) scale(${k})">${circle ? `<circle cx="5.5" cy="14.5" r="5.5" fill="${circle}"/>` : ''}<path fill="${ink}" d="${markPath}"/></g></g></svg>`;
}

export const wordmark = (ink = C.ink) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 5.4 48.6 16.6" style="display:block;height:100%"><rect y="11" width="37" height="11" rx="5.5" fill="${C.green}"/><path fill="${ink}" d="${wordPath}"/></svg>`;

export const dataUrl = (file) =>
  `data:image/${file.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(file).toString('base64')}`;

const font = (pkg, file) =>
  `data:font/woff2;base64,${readFileSync(at(`../node_modules/@fontsource-variable/${pkg}/files/${file}`)).toString('base64')}`;

export const fonts = () => `
@font-face{font-family:Figtree;font-weight:300 900;src:url(${font('figtree', 'figtree-latin-wght-normal.woff2')})}
@font-face{font-family:Literata;font-weight:200 900;src:url(${font('literata', 'literata-latin-wght-normal.woff2')})}`;

/** Re-encode an opaque 8-bit PNG with 3 channels (App Store) or 4 (Google Play icon). */
export function opaque(png, channels = 3) {
  let w = 0;
  let h = 0;
  let type = 0;
  const idat = [];
  for (let o = 8; o < png.length; ) {
    const len = png.readUInt32BE(o);
    const name = png.toString('ascii', o + 4, o + 8);
    const d = png.subarray(o + 8, o + 8 + len);
    if (name === 'IHDR') [w, h, type] = [d.readUInt32BE(0), d.readUInt32BE(4), d[9]];
    if (name === 'IDAT') idat.push(d);
    o += len + 12;
  }
  const n = type === 6 ? 4 : 3;
  if (n === channels) return png;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * n;
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  const out = Buffer.alloc((w * channels + 1) * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= n ? cur[i - n] : 0;
      const b = prev[i];
      const c = i >= n ? prev[i - n] : 0;
      let p = 0;
      if (f === 1) p = a;
      else if (f === 2) p = b;
      else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) {
        const q = a + b - c;
        const [pa, pb, pc] = [Math.abs(q - a), Math.abs(q - b), Math.abs(q - c)];
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = (row[i] + p) & 255;
    }
    const o = y * (w * channels + 1);
    out[o] = 1;
    for (let x = 0; x < w; x++)
      for (let k = 0; k < channels; k++) {
        const v = k === 3 ? 255 : cur[x * n + k];
        const left = !x ? 0 : k === 3 ? 255 : cur[x * n - n + k];
        out[o + 1 + x * channels + k] = (v - left) & 255;
      }
    cur.copy(prev);
  }
  const chunk = (name, d) => {
    const b = Buffer.alloc(d.length + 12);
    b.writeUInt32BE(d.length, 0);
    b.write(name, 4, 'ascii');
    d.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, d.length + 8)), d.length + 8);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  return Buffer.concat([
    png.subarray(0, 8),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(out, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export async function renderer() {
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
  const page = await browser.newPage();
  const base = `${fonts()}*{box-sizing:border-box;margin:0}html,body{width:100%;height:100%;overflow:hidden}body{font-family:Figtree;color:${C.ink}}`;
  return {
    async shot(file, w, h, html, { alpha = false, channels = 3, css = '' } = {}) {
      await page.setViewportSize({ width: w, height: h });
      await page.setContent(`<!doctype html><style>${base}${css}</style>${html}`);
      await page.evaluate(() => document.fonts.ready);
      const png = await page.screenshot({ omitBackground: alpha });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, alpha ? png : opaque(png, channels));
    },
    close: () => browser.close(),
  };
}
