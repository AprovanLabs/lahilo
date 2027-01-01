// Prints sample reader progress for screenshots and the demo recording.
import { readFileSync } from 'node:fs';
import { candidates, focusWords } from '../../src/core/analyze';
import { Lexicon } from '../../src/core/lexicon';
import { DAY, newWord, type Word } from '../../src/core/srs';
import { dayKey, emptyState, progressKey } from '../../src/core/state';
import type { Book } from '../../src/core/types';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../public/${p}`, import.meta.url), 'utf8'));
const lex = Lexicon.fromPack('es', 'en', read('lexicon/es.json'), read('lexicon/es-en.json'));
const now = Date.now();
const s = emptyState();
Object.assign(s.settings, { onboarded: true, level: 'A2', nudges: 'active', recallGate: false });

const plan: [string, number, number][] = [
  ['market', 6, 2],
  ['cat', 5, 2],
  ['bike', 5, 1],
  ['train', 4, 1],
  ['lighthouse', 3, 0],
];
let n = 0;
plan.forEach(([id, count, done], b) => {
  const book: Book = read(`content/${id}.json`);
  const seen = new Set(Object.values(s.words).map((w) => w.lemma));
  const pool = [...focusWords(book, lex, 'A2'), ...candidates(book, lex, 'A2')].filter(
    (c) => !seen.has(c.lemma) && (id !== 'lighthouse' || !['isla', 'faro', 'abuelo'].includes(c.lemma)),
  );
  let added = 0;
  for (const c of pool) {
    if (added === count) break;
    if (seen.has(c.lemma)) continue;
    seen.add(c.lemma);
    added++;
    const stage = id === 'lighthouse' ? 0 : (n * 7) % 5;
    const due = id === 'lighthouse' || n % 3 === 0;
    const w: Word = {
      ...newWord({ lang: 'es', to: 'en', lemma: c.lemma, gloss: c.gloss, pos: c.pos, context: c.context }),
      stage: due && id !== 'lighthouse' ? 1 + (n % 2) : stage,
      added: now - (12 - b * 2) * DAY - n * 60_000,
      due: due ? now - 3_600_000 : now + (2 + n) * DAY,
      reviewed: id === 'lighthouse' ? undefined : now - 2 * DAY,
      right: stage * 2,
      wrong: id !== 'lighthouse' && n === 4 ? 1 : 0,
      streak: stage,
      seen: 2 + (n % 5),
    };
    s.words[w.key] = w;
    if (w.reviewed) s.history.push({ key: w.key, grade: 'good', at: w.reviewed });
    n++;
  }
  s.progress[progressKey(id, 'es')] = {
    bookId: id,
    lang: 'es',
    chapter: id === 'train' ? 0 : Math.min(done, 1),
    passage: 0,
    done: [0, 1].slice(0, done),
    lookups: 14 + b * 3,
    read: done * 180 + 60,
    updated: now - (5 - b) * 3_600_000,
    finished: done === 2 ? now - 4 * DAY : undefined,
    score: done ? 0.8 : undefined,
    lookedUp: [],
  };
});
s.shelf = ['garden', 'quixote'];
for (let i = 0; i < 12; i++) {
  if (i === 8) continue;
  const reviews = 6 + ((i * 5) % 11);
  s.days[dayKey(now - i * DAY)] = {
    words: 150 + ((i * 97) % 320),
    reviews,
    correct: reviews - 1 - (i % 3),
    saved: 1 + (i % 4),
    seconds: i === 0 ? 300 : 360 + ((i * 173) % 600),
  };
}
console.log(JSON.stringify(s));
