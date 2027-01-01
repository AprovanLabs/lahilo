// Compiles the plain-text library in content/ into JSON under public/content,
// and copies the lexicon packs to public/lexicon.
//
// Source format:
//   @key: value            metadata (title holds one value per language)
//   # Chapter | Chapitre   chapter heading
//   passage | passage      one aligned passage per line; blank line ends a paragraph
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'public/content');
const lessons = JSON.parse(fs.readFileSync(path.join(root, 'content/lessons.json'), 'utf8'));

const ORDER = [
  'market',
  'cat',
  'lighthouse',
  'bike',
  'train',
  'garden',
  'alice',
  'marianela',
  'treasure-island',
  'eighty-days',
  'candide',
  'odyssey',
  'quixote',
  'carol',
  'inferno',
];

function parse(file, kind) {
  const meta = {};
  let langs = ['es', 'en', 'fr'];
  const chapters = [];
  let para = null;
  const cells = (line) => {
    const parts = line.split(' | ').map((s) => s.trim());
    if (parts.length !== langs.length || parts.some((p) => !p))
      throw new Error(`${file}: expected ${langs.length} cells in "${line}"`);
    return Object.fromEntries(langs.map((l, i) => [l, parts[i]]));
  };
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (line.startsWith('@')) {
      const i = line.indexOf(':');
      const key = line.slice(1, i);
      meta[key] = line.slice(i + 1).trim();
      if (key === 'langs') langs = meta.langs.split(/\s+/);
    } else if (line.startsWith('# ')) {
      chapters.push({ title: cells(line.slice(2)), paragraphs: [] });
      para = null;
    } else if (!line) {
      para = null;
    } else {
      if (!chapters.length) throw new Error(`${file}: text before first chapter`);
      if (!para) {
        para = [];
        chapters.at(-1).paragraphs.push(para);
      }
      para.push(cells(line));
    }
  }
  const words = {};
  for (const l of langs) {
    words[l] = chapters.flatMap((c) => c.paragraphs.flat()).reduce((n, p) => n + p[l].split(/\s+/).length, 0);
  }
  const book = {
    id: meta.id,
    kind,
    level: meta.level,
    cover: meta.cover,
    author: meta.author ?? 'Lahilo',
    langs,
    title: cells(meta.title),
    blurb: meta.blurb,
    source: meta.source ?? 'Written for Lahilo.',
    names: meta.names ? meta.names.split(/\s+/) : [],
    words,
    chapterCount: chapters.length,
  };
  return { meta: book, full: { ...book, chapters, lesson: lessons[meta.id] } };
}

const books = [];
for (const [dir, kind] of [
  ['stories', 'story'],
  ['classics', 'classic'],
]) {
  for (const f of fs.readdirSync(path.join(root, 'content', dir))) {
    if (f.endsWith('.txt')) books.push(parse(path.join(root, 'content', dir, f), kind));
  }
}
// Books missing from ORDER go last.
const rankOf = (b) => (ORDER.includes(b.meta.id) ? ORDER.indexOf(b.meta.id) : ORDER.length);
books.sort((a, b) => rankOf(a) - rankOf(b));

// App store listings for the earlier app may still point at this address.
fs.mkdirSync(path.join(root, 'public/account/privacy-policy'), { recursive: true });
fs.copyFileSync(
  path.join(root, 'public/privacy/index.html'),
  path.join(root, 'public/account/privacy-policy/index.html'),
);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(books.map((b) => b.meta)));
for (const b of books) fs.writeFileSync(path.join(out, `${b.meta.id}.json`), JSON.stringify(b.full));

// A small per-book lexicon shard so the first tap works before the full pack arrives.
const lexDir = path.join(root, 'data/lexicon');
fs.rmSync(path.join(root, 'public/lexicon'), { recursive: true, force: true });
fs.mkdirSync(path.join(root, 'public/lexicon'), { recursive: true });
fs.cpSync(lexDir, path.join(root, 'public/lexicon'), { recursive: true });
const read = (n) => JSON.parse(fs.readFileSync(path.join(lexDir, `${n}.json`), 'utf8'));
const LANGS = ['es', 'en', 'fr'];
const lex = {};
// Hand-checked headwords make the cleanest quiz distractors and study sets.
const curated = { en: new Set(), es: new Set(), fr: new Set() };
for (const line of fs.readFileSync(path.join(root, 'content/core-glossary.txt'), 'utf8').split('\n')) {
  const [pos, ...cells] = line.split('|');
  if (!/^[nvad]$/.test(pos)) continue;
  ['en', 'es', 'fr'].forEach((l, i) => {
    const w = cells[i]?.split(',')[0].trim().toLowerCase();
    if (w && w !== '-' && !w.includes(' ')) curated[l].add(w);
  });
}
// Words that may appear in a text but are never offered as study material or quiz filler.
const UNFIT =
  /\b(damn\w*|hell|ass|arse|asshole|crap\w*|piss\w*|bastard|bitch|shit\w*|fuck\w*|twat|sex|sexy|sexual\w*|erotic\w*|porn\w*|naked|nude|breast\w*|boobs?|nipple\w*|condom|sperm|erection|horny|virgin\w*|seduc\w*|lust|lewd|obscene|suicid\w*|cocaine|heroin|narcotic\w*|drug\w*|murder\w*|kill\w*|corpse|cadaver|idiot\w*|moron\w*|imbecile|retard\w*|negro|jew|gypsy|urine|urinate|fart|excrement|feces|sodom\w*|lesbian|pimp|whore|rape|blood|bloody|devil|demon|god|drunk\w*|alcohol\w*|weapon|gun|pistol|bomb|terror\w*|torture|slave\w*|prison|dead|death|die|stupid|fool|ugly|fat|insult\w*|curse|abuse|violen\w*|attack|crime|criminal|police|jail|cancer)\b/i;
for (const l of LANGS) {
  const { forms, rank } = read(l);
  const map = new Map();
  for (const [m, fs_] of Object.entries(forms)) for (const f of fs_.split(' ')) map.set(f, m);
  const ranks = new Map(rank.split(' ').map((w, i) => [w, i + 1]));
  const dicts = Object.fromEntries(LANGS.filter((o) => o !== l).map((o) => [o, read(`${l}-${o}`)]));
  const unfit = new Set(
    l === 'en'
      ? [...new Set(Object.values(dicts).flatMap(Object.keys))].filter((w) => UNFIT.test(w))
      : Object.entries(dicts.en)
          .filter(([, s]) => UNFIT.test(s[0][1]))
          .map(([w]) => w),
  );
  const core = [...curated[l]].filter((w) => !unfit.has(w));
  const pack = { forms, rank, core: core.join(' '), unfit: [...unfit].join(' ') };
  fs.writeFileSync(path.join(root, 'public/lexicon', `${l}.json`), JSON.stringify(pack));
  lex[l] = { map, ranks, dicts, core, unfit };
}
const strip = (w) =>
  w
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');
for (const { full } of books) {
  for (const l of full.langs) {
    const { map, ranks, dicts, core, unfit } = lex[l];
    const seen = new Set();
    for (const p of full.chapters.flatMap((c) => c.paragraphs.flat())) {
      for (const w of p[l].match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu) ?? []) {
        const n = w.normalize('NFC').toLowerCase().replace(/’/g, "'");
        for (const v of [n, ...n.split(/['-]/), strip(n), ...strip(n).split(/['-]/)]) seen.add(v);
      }
    }
    for (const w of full.lesson?.focus?.[l] ?? []) seen.add(w);
    // A rotating slice of curated words so quizzes work from the shard alone.
    const offset = [...full.id].reduce((n, c) => n + c.charCodeAt(0), 0);
    const extra = Array.from({ length: 90 }, (_, i) => core[(offset + i * 7) % core.length]);
    const shard = { forms: {}, rank: {}, core: extra.join(' '), dicts: {} };
    const lemmas = new Set(extra);
    for (const w of seen) {
      lemmas.add(w);
      const m = map.get(w);
      if (m) {
        shard.forms[w] = m;
        lemmas.add(m);
      }
    }
    for (const m of lemmas) if (ranks.has(m)) shard.rank[m] = ranks.get(m);
    shard.unfit = [...lemmas].filter((m) => unfit.has(m)).join(' ');
    for (const [o, d] of Object.entries(dicts)) {
      const sub = {};
      for (const m of lemmas) if (d[m]) sub[m] = d[m];
      for (const k in d) if (k.includes(' ')) sub[k] = d[k];
      shard.dicts[o] = sub;
    }
    fs.writeFileSync(path.join(out, `${full.id}.${l}.lex.json`), JSON.stringify(shard));
  }
}
console.log(`Built ${books.length} books`);
