import { glossTerms, type Lexicon } from './lexicon';
import { fold, splitParagraphs, splitUnits, words } from './text';
import type { Chapter, Lang, Passage } from './types';

export type Unit = { text: string; para: number; sep: string };
export type Pair = { a: string; b: string; para: number; sep: string; score: number };

export function units(text: string): Unit[] {
  return splitParagraphs(text).flatMap((p, para) => splitUnits(p).map((u) => ({ ...u, para })));
}

const key = (w: string) => fold(w).slice(0, 5);

/** Bag of comparable keys for a source text, projected into the target language. */
export function project(text: string, lex?: Lexicon): Set<string> {
  const out = new Set<string>();
  for (const w of words(text)) {
    if (w.length > 3) out.add(`=${key(w)}`);
    if (!lex) continue;
    const m = lex.resolve(w);
    if (!m || !lex.isContent(m)) continue;
    for (const s of lex.senses(m).slice(0, 3)) for (const t of glossTerms(s.gloss)) if (t.length > 2) out.add(key(t));
  }
  return out;
}

export function targetKeys(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of words(text)) {
    if (w.length > 2) out.add(key(w));
    if (w.length > 3) out.add(`=${key(w)}`);
  }
  return out;
}

export function overlap(a: Set<string>, b: Set<string>) {
  let n = 0;
  for (const k of a) if (b.has(k)) n += k.startsWith('=') ? 0.5 : 1;
  return n;
}

const join = (us: Unit[]) => us.map((u, i) => (i ? u.sep || ' ' : '') + u.text).join('');

const MOVES: [number, number, number][] = [
  [1, 1, 0],
  [2, 1, 1.2],
  [1, 2, 1.2],
  [3, 1, 2.4],
  [1, 3, 2.4],
  [2, 2, 2.6],
  [1, 0, 5],
  [0, 1, 5],
];

/** Dynamic-programming alignment on length ratio plus dictionary overlap. */
export function align(src: string, dst: string, lex?: Lexicon): Pair[] {
  const A = units(src);
  const B = units(dst);
  if (!A.length) return [];
  if (!B.length) return A.map((u) => ({ a: u.text, b: '', para: u.para, sep: u.sep, score: 0 }));
  const la = A.reduce((n, u) => n + u.text.length, 0);
  const lb = B.reduce((n, u) => n + u.text.length, 0);
  const ratio = lb / Math.max(1, la);
  const ka = A.map((u) => project(u.text, lex));
  const kb = B.map((u) => targetKeys(u.text));
  const n = A.length;
  const m = B.length;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  const back: ([number, number] | undefined)[][] = Array.from({ length: n + 1 }, () => []);
  cost[0][0] = 0;
  const band = Math.max(12, Math.ceil(Math.max(n, m) * 0.3));
  for (let i = 0; i <= n; i++) {
    const center = Math.round((i / n) * m);
    for (let j = Math.max(0, center - band); j <= Math.min(m, center + band); j++) {
      if (cost[i][j] === Infinity) continue;
      for (const [di, dj, pen] of MOVES) {
        if (i + di > n || j + dj > m) continue;
        let c = pen;
        if (di && dj) {
          let x = 0;
          let y = 0;
          for (let k = 0; k < di; k++) x += A[i + k].text.length;
          for (let k = 0; k < dj; k++) y += B[j + k].text.length;
          c += Math.abs(Math.log((y + 10) / (x * ratio + 10))) * 4;
          if (di > 1 && A[i].para !== A[i + di - 1].para) c += 2;
          if (dj > 1 && B[j].para !== B[j + dj - 1].para) c += 2;
          let o = 0;
          for (let p = 0; p < di; p++) for (let q = 0; q < dj; q++) o += overlap(ka[i + p], kb[j + q]);
          c -= Math.min(4, o) * 0.8 * (2 / (di + dj));
        }
        const total = cost[i][j] + c;
        if (total < cost[i + di][j + dj]) {
          cost[i + di][j + dj] = total;
          back[i + di][j + dj] = [di, dj];
        }
      }
    }
  }
  const out: Pair[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const mv = back[i][j];
    if (!mv) {
      // Band too narrow for a very lopsided pair: fall back to one block.
      return [{ a: join(A), b: join(B), para: 0, sep: '', score: 0 }];
    }
    const [di, dj] = mv;
    const as = A.slice(i - di, i);
    const bs = B.slice(j - dj, j);
    const a = join(as);
    const b = join(bs);
    out.push({
      a,
      b,
      para: as[0]?.para ?? A[i - 1]?.para ?? 0,
      sep: as[0]?.sep ?? ' ',
      score: pairScore(a, b, lex, ratio),
    });
    i -= di;
    j -= dj;
  }
  return out.reverse();
}

/** 0..1 confidence that two passages say the same thing. */
export function pairScore(a: string, b: string, lex?: Lexicon, ratio = 1): number {
  if (!a.trim() || !b.trim()) return 0;
  const len = Math.max(0, 1 - Math.abs(Math.log((b.length + 10) / (a.length * ratio + 10))));
  if (!lex) return len;
  const content = words(a).filter((w) => {
    const m = lex.resolve(w);
    return m && lex.isContent(m);
  }).length;
  if (!content) return len;
  const o = Math.min(1, overlap(project(a, lex), targetKeys(b)) / Math.max(1, content * 0.5));
  return 0.4 * len + 0.6 * o;
}

export function pairsToChapter(pairs: Pair[], from: Lang, to: Lang, title: string): Chapter {
  const paragraphs: Passage[][] = [];
  let cur = -1;
  for (const p of pairs) {
    if (p.para !== cur || !paragraphs.length) {
      paragraphs.push([]);
      cur = p.para;
    }
    const passage: Passage = { [from]: p.sep === '\n' && paragraphs.at(-1)!.length ? `\n${p.a}` : p.a };
    if (p.b) passage[to] = p.b;
    paragraphs.at(-1)!.push(passage);
  }
  return { title: { [from]: title }, paragraphs };
}

/** Split long imported text at lines like "# Title" or "Chapter 2". */
export function splitChapters(text: string): { title: string; body: string }[] {
  const re = /^(?:#{1,3}\s+(.+)|((?:chapter|cap[ií]tulo|chapitre|canto|book|libro|livre)\s+[\divxlc]+\b.{0,60}))$/i;
  const out: { title: string; body: string }[] = [];
  let cur = { title: '', body: '' };
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const m = line.trim().match(re);
    if (m) {
      if (cur.body.trim()) out.push(cur);
      cur = { title: (m[1] ?? m[2]).trim(), body: '' };
    } else cur.body += `${line}\n`;
  }
  if (cur.body.trim()) out.push(cur);
  return out;
}
