export type Token = { text: string; word: boolean; norm: string; start: number };

const WORD_RE = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;

export const normalize = (w: string) => w.normalize('NFC').toLowerCase().replace(/’/g, "'");
export const fold = (w: string) =>
  w
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD_RE)) {
    const i = m.index;
    if (i > last) out.push({ text: text.slice(last, i), word: false, norm: '', start: last });
    out.push({ text: m[0], word: true, norm: normalize(m[0]), start: i });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), word: false, norm: '', start: last });
  return out;
}

export const words = (text: string) =>
  tokenize(text)
    .filter((t) => t.word)
    .map((t) => t.norm);

export const isCapitalized = (w: string) => w[0] !== w[0]?.toLowerCase();

/** Split prose into sentences, keeping abbreviations and dialogue dashes intact. */
export function splitSentences(text: string): string[] {
  const guarded = text.replace(/\b(Mr|Mrs|Ms|Dr|St|Sr|Sra|Srta|Mme|Mlle|M|D|etc|vs)\./g, '$1\uE000');
  const parts = guarded.match(/[^.!?…]+(?:[.!?…]+["'”’»)\]]*(?:\s*»)?\s*|$)|[.!?…]+\s*/g) ?? [guarded];
  const out: string[] = [];
  for (const raw of parts) {
    const p = raw.replace(/\uE000/g, '.').trim();
    if (!p) continue;
    const prev = out.at(-1);
    // A lowercase continuation or a dialogue tag belongs to the previous sentence.
    if (prev && (/^[—–-]?\s*\p{Ll}/u.test(p) || (/^[—–]/.test(p) && /[?!]["”»]?$/.test(prev)) || !/\p{L}/u.test(p))) {
      out[out.length - 1] = `${prev} ${p}`;
    } else out.push(p);
  }
  return out;
}

/** Paragraphs are separated by blank lines; single line breaks are preserved inside them. */
export function splitParagraphs(text: string): string[] {
  const clean = text.replace(/\r\n?/g, '\n').trim();
  if (!clean) return [];
  const blocks = /\n\s*\n/.test(clean) ? clean.split(/\n\s*\n/) : clean.split('\n');
  return blocks
    .map((b) =>
      b
        .split('\n')
        .map((l) => l.replace(/[ \t]+/g, ' ').trim())
        .filter(Boolean)
        .join('\n'),
    )
    .filter(Boolean);
}

/** Units for alignment: lines when a paragraph has several, otherwise sentences. */
export function splitUnits(paragraph: string): { text: string; sep: string }[] {
  const lines = paragraph.split('\n');
  if (lines.length > 1) return lines.map((text, i) => ({ text, sep: i ? '\n' : '' }));
  return splitSentences(paragraph).map((text, i) => ({ text, sep: i ? ' ' : '' }));
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed: number | string) {
  let a = typeof seed === 'string' ? hash(seed) : seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: readonly T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
