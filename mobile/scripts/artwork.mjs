// Composes store screenshots, the Play feature graphic, and an overview from `tour.mjs capture` output.
import { existsSync } from 'node:fs';
import { at, C, dataUrl, renderer, wordmark } from './render.mjs';

const SHOTS = [
  ['lookup', 'Tap any word for its meaning', 'Instant definitions that fit the sentence.', C.purpleSoft],
  ['library', 'Learn a language by reading', 'Short stories in Spanish, French, and English.', C.greenSoft],
  ['translation', 'Keep the translation close', 'Show it for one sentence or the whole page.', C.purpleSoft],
  ['check', 'Remember words as you read', 'Quick checks bring back the words you saved.', C.greenSoft],
  ['review', 'Review in the original sentence', 'Practice is spaced out so words stick.', C.purpleSoft],
  ['progress', 'See your progress', 'A daily plan and books that match your level.', C.greenSoft],
  ['dark', 'Read comfortably at night', 'Adjust text size, pages, and theme.', '#2a2638'],
];

const SETS = [
  { src: 'ios', name: 'iphone', w: 1320, h: 2868, head: 0.2, title: 104, radius: 90 },
  { src: 'ipad', name: 'ipad', w: 2064, h: 2752, head: 0.17, title: 120, radius: 60 },
  { src: 'android', name: 'android', w: 1080, h: 1920, head: 0.2, title: 72, radius: 56 },
];

const r = await renderer();
const shot = (src, n) => dataUrl(at(`out/${src}/${n}.png`));

for (const s of SETS) {
  if (!existsSync(at(`out/${s.src}/lookup.png`))) continue;
  const headH = Math.round(s.h * s.head);
  const imgH = s.h - headH - Math.round(s.h * 0.035);
  for (const [i, [n, title, sub, bg]] of SHOTS.entries()) {
    const dark = n === 'dark';
    await r.shot(
      at(`out/store/${s.name}/${i + 1}-${n}.png`),
      s.w,
      s.h,
      `<header><h1>${title}</h1><p>${sub}</p></header><img src="${shot(s.src, n)}">`,
      {
        css: `body{background:${bg};color:${dark ? '#fff' : C.ink};display:flex;flex-direction:column;align-items:center}
        header{height:${headH}px;display:flex;flex-direction:column;justify-content:center;text-align:center;padding:0 7%}
        h1{font:600 ${s.title}px/1.12 Literata;text-wrap:balance}
        p{font-size:${Math.round(s.title * 0.5)}px;margin-top:.5em;opacity:.75}
        img{height:${imgH}px;max-width:90%;object-fit:contain;border-radius:${s.radius}px;border:${Math.round(s.w / 110)}px solid ${C.ink};background:${C.ink}}`,
      },
    );
  }
}

const art = dataUrl(at('../public/art/voyages.jpg'));
await r.shot(
  at('store/feature-graphic.png'),
  1024,
  500,
  `<div class="l"><div class="w">${wordmark()}</div><h1>Learn languages by reading</h1><p><b class="p">ES</b><b class="g">EN</b><b class="p">FR</b></p></div><img src="${art}">`,
  {
    css: `body{background:#f9f7eb;display:flex;align-items:center}.l{width:500px;padding-left:72px}.w{height:84px;margin-bottom:28px}
    h1{font:600 50px/1.12 Literata}p{margin-top:28px;display:flex;gap:10px}b{font-size:22px;padding:6px 12px;border-radius:6px}.p{background:${C.purple}}.g{background:${C.green}}
    img{width:524px;height:500px;object-fit:cover;object-position:50% 50%;mask-image:linear-gradient(90deg,transparent,#000 12%)}`,
  },
);

const phone = (src, n, label) =>
  `<figure><img class="${src}" src="${shot(src, n)}"><figcaption>${label}</figcaption></figure>`;
if (existsSync(at('out/ios/lookup.png')) && existsSync(at('out/android/lookup.png')))
  await r.shot(
    at('out/overview.png'),
    2400,
    1400,
    `<header><div class="w">${wordmark()}</div><h1>Now on iPhone and Android</h1></header><main>${phone('ios', 'library', 'iPhone')}${phone('ios', 'lookup', 'iPhone')}${phone('android', 'check', 'Android')}${phone('android', 'dark', 'Android')}</main>`,
    {
      css: `body{background:${C.greenSoft};padding:70px 0}header{display:flex;align-items:center;justify-content:center;gap:48px;margin-bottom:60px}.w{height:90px}h1{font:600 72px Literata}
      main{display:flex;justify-content:center;gap:56px}figure{text-align:center}img{height:1040px;border:10px solid ${C.ink};background:${C.ink};display:block}
      img.ios{border-radius:64px}img.android{border-radius:40px}figcaption{font-size:34px;font-weight:650;margin-top:22px}`,
    },
  );
await r.close();
