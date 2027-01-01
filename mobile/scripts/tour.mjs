// Usage: node scripts/tour.mjs <ios|android> <device id> <test|capture|demo> [output dir]
// Reinstalls the debug build on the device, which erases its Lahilo data.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { at, device, sleep } from './device.mjs';

const [platform, id, mode = 'test', out = at(`out/${platform}`)] = process.argv.slice(2);
if (!['ios', 'android'].includes(platform) || !id) {
  console.error('Usage: node scripts/tour.mjs <ios|android> <device id> <test|capture|demo> [output dir]');
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const d = device(platform, id);
const sample = () =>
  JSON.parse(execFileSync('pnpm', ['exec', 'tsx', at('scripts/sample.ts')], { cwd: at('..'), encoding: 'utf8' }));
const withSettings = (s, patch) => ({ ...s, settings: { ...s.settings, ...patch } });

async function step(name, fn) {
  await fn();
  console.log(`ok  ${name}`);
}

async function test() {
  await step('starts from bundled files', async () => {
    await d.see('.welcome');
    const hosts = await d.js(() => [
      ...new Set(performance.getEntriesByType('resource').map((r) => new URL(r.name).host)),
    ]);
    const own = await d.js(() => location.host);
    assert.deepEqual(
      hosts.filter((h) => h !== own),
      [],
    );
  });
  await step('onboarding', async () => {
    await d.tap('button', 'Continue');
    if (d.back) {
      d.back();
      await d.see('button', 'Continue');
      await d.tap('button', 'Continue');
    }
    await d.tap('button', 'Elementary');
    await d.see('.book-card');
  });
  await step('layout stays inside the safe area', async () => {
    const r = await d.js(() => {
      const cs = getComputedStyle(document.body);
      const nav = document.querySelector('.topbar nav');
      return {
        top: document.querySelector('.topbar').getBoundingClientRect().top - parseFloat(cs.paddingTop),
        inset: parseFloat(cs.paddingTop),
        navPad: parseFloat(getComputedStyle(nav).paddingBottom),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.equal(r.top, 0);
    assert.ok(r.overflow <= 0);
    if (platform === 'ios') assert.ok(r.inset > 0 && r.navPad > 0);
  });
  await step('word lookup and saving', async () => {
    await d.go('/book/market');
    await d.tap('a[href^="#/read/market"]');
    await d.tap('.w', 'mercado');
    await d.until(() => t.text('.sheet').includes('market'));
    await d.tap('.sheet button', 'Save word');
    await d.until(() => !!t.state().words['es-en:mercado']);
  });
  await step('text to speech', async () => {
    const { languages } = await d.js(() => t.call('voices'));
    assert.deepEqual([...languages].sort(), ['en', 'es', 'fr']);
    assert.equal((await d.js(() => t.call('speak', { text: 'Hola', locale: 'es-ES', rate: 1 }))).done, true);
    const stopped = await d.js(async () => {
      const p = t.call('speak', {
        text: 'Esta es una frase bastante larga para leer en voz alta.',
        locale: 'es-ES',
        rate: 1,
      });
      await new Promise((r) => setTimeout(r, 300));
      await t.call('stopSpeaking');
      return p;
    });
    assert.equal(stopped.done, false);
    await d.tap('button', 'Close definition');
    await d.tap('button', 'Read aloud');
    await d.see('.passage.lit');
    await d.tap('button', 'Stop reading aloud');
    await d.see('button', 'Read aloud');
  });
  if (d.back) {
    await step('back navigation', async () => {
      await d.tap('.w', 'mercado');
      await d.see('.sheet');
      d.back();
      await d.gone('.sheet');
      await d.tap('button', 'Display settings');
      await d.see('.popover');
      d.back();
      await d.gone('.popover');
      d.back();
      await d.until(() => location.hash === '#/book/market');
      d.back();
      await d.see('.book-card');
      await d.go('/settings');
      await d.tap('button', 'Erase all data');
      await d.see('dialog[open]');
      d.back();
      await d.gone('dialog[open]');
      d.back();
      await d.see('.book-card');
    });
  }
  await step('data survives a restart and lost web storage', async () => {
    await d.js(() => localStorage.clear());
    d.launch();
    await d.ready();
    await d.see('.book-card');
    assert.ok(await d.js(() => !!t.state().words['es-en:mercado']));
  });
  await step('file export opens the system sheet', async () => {
    await d.go('/settings');
    await d.tap('button', 'Export backup');
    await sleep(2500);
    d.shot(`${out}/export.png`);
    if (d.back) {
      assert.match(d.sh('dumpsys activity activities | grep -m1 ResumedActivity'), /documentsui/);
      d.back();
      await sleep(800);
    } else {
      d.launch();
      await d.ready();
    }
  });
  await step('backup restore', async () => {
    await d.go('/settings');
    await d.see('input[type=file]');
    await d.js(() => {
      const s = t.state();
      s.settings.dailyGoal = 20;
      t.file('input[type=file]', 'backup.json', JSON.stringify(s));
    });
    await d.until(() => t.state().settings.dailyGoal === 20);
  });
  await step('text import', async () => {
    await d.go('/studio/new');
    await d.see('input[type=file]');
    await d.js(() =>
      t.file('input[type=file]', 'cuento.txt', 'El perro corre por el parque. La niña busca a su perro cerca del río.'),
    );
    await d.until(() => document.querySelector('textarea').value.includes('perro'));
  });
  await step('reading pack import', async () => {
    const book = JSON.parse(readFileSync(at('../public/content/cat.json'), 'utf8'));
    await d.go('/studio');
    await d.see('input[type=file]');
    await d.js(
      (b) => t.file('input[type=file]', 'pack.lahilo.json', b),
      JSON.stringify({ format: 'lahilo-pack', version: 1, book }),
    );
    await d.until(() => t.state().imports.length === 1);
  });
  if (existsSync(at('www/privacy.html'))) {
    await step('privacy policy and attribution open offline', async () => {
      await d.go('/settings');
      await d.tap('a[href$=".md"]');
      await d.see('dialog[open] .local-doc', 'Wiktionary');
      if (d.back) d.back();
      else await d.tap('dialog button', 'Close');
      await d.gone('dialog[open]');
      await d.tap('a[href="#/privacy"]');
      await d.see('#delete-account');
      if (d.back) {
        d.back();
        await d.until(() => location.hash === '#/settings');
      }
    });
  }
}

async function capture() {
  const s = sample();
  const calm = withSettings(s, { nudges: 'off' });
  const snap = async (name) => {
    await sleep(900);
    d.shot(`${out}/${name}.png`);
  };
  await d.seed(calm);
  await d.see('.book-card');
  await snap('library');
  await d.seed(calm, '/read/lighthouse');
  await d.tap('.w', 'faro');
  await d.see('.sheet');
  await snap('lookup');
  await d.seed(withSettings(calm, { view: 'parallel' }), '/read/lighthouse');
  await d.see('.w');
  await snap('translation');
  await d.seed(s, '/read/lighthouse');
  await d.see('.nudge');
  await snap('check');
  await d.seed(s, '/review');
  await d.see('.exercise');
  await snap('review');
  await d.seed(s, '/words');
  await d.see('.vocab-row');
  await snap('words');
  await d.seed(s, '/progress');
  await d.see('h1');
  await snap('progress');
  await d.seed(withSettings(calm, { theme: 'dark' }), '/read/train');
  await d.see('.w');
  await snap('dark');
}

async function demo() {
  const s = sample();
  await d.seed(withSettings(s, { nudges: 'off' }));
  await d.see('.book-card');
  const answer = () =>
    d.js(() => {
      const el = t.find('.exercise');
      let f = el[Object.keys(el).find((k) => k.startsWith('__reactFiber'))];
      while (f && !f.memoizedProps?.ex) f = f.return;
      const opts = t.all('.option');
      (opts.find((o) => o.querySelector('span')?.textContent === f?.memoizedProps.ex.answer) ?? opts[0])?.click();
    });
  const scroll = (y) => d.js((y) => scrollTo({ top: y, behavior: 'smooth' }), y);
  // Recorders drop still frames, so keep one nearly invisible pixel changing.
  await d.js(() => {
    const px = document.body.appendChild(document.createElement('i'));
    px.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;z-index:99;background:#888';
    let on = false;
    setInterval(() => {
      on = !on;
      px.style.opacity = on ? '0.02' : '0.01';
    }, 100);
  });
  const stop = d.record(`${out}/demo-raw.mp4`);
  await sleep(2000);
  await scroll(500);
  await sleep(1500);
  await scroll(0);
  await sleep(1200);
  await d.go('/book/lighthouse');
  await sleep(1800);
  await d.tap('a[href^="#/read/lighthouse"]');
  await sleep(1500);
  await d.tap('.w', 'faro');
  await sleep(1800);
  await d.tap('.sheet button', 'Save word');
  await sleep(1200);
  await d.tap('button', 'Close definition');
  await sleep(600);
  await d.tap('button', 'Show translation');
  await sleep(2200);
  await d.tap('button', 'Show translation');
  await d.tap('button', 'Read aloud');
  await sleep(3500);
  await d.tap('button', 'Stop reading aloud');
  await d.go('/review');
  await d.see('.exercise');
  await sleep(1500);
  await answer();
  await sleep(1800);
  await d.go('/words');
  await sleep(1800);
  await d.go('/progress');
  await sleep(2500);
  await stop();
}

try {
  d.install();
  d.cleanBars();
  d.launch();
  await d.ready();
  await { test, capture, demo }[mode]();
} catch (e) {
  d.shot(`${out}/failure.png`);
  throw e;
} finally {
  d.close();
}
