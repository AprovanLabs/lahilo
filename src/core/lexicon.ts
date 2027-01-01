import { fold, isCapitalized, normalize, type Token, words } from './text';
import type { Lang, Pos, RawSense, Sense } from './types';

export const POS_NAMES: Record<Pos, string> = {
  n: 'noun',
  v: 'verb',
  a: 'adjective',
  d: 'adverb',
  x: 'function word',
  i: 'expression',
  p: 'name',
};

export type LangPack = { forms: Record<string, string>; rank: string; core?: string; unfit?: string };
export type Dict = Record<string, RawSense[]>;
export type Shard = {
  forms: Record<string, string>;
  rank: Record<string, number>;
  core?: string;
  unfit?: string;
  dicts: Partial<Record<Lang, Dict>>;
};

export type Entry = { form: string; lemma: string; senses: Sense[]; rank?: number; phrase?: Entry };

const STOP = new Set(
  'to a an the be of in on at for with and or is it one s le la les un une de des du el los las lo se en y et à au'.split(
    ' ',
  ),
);

/** Content words of a gloss, used to compare senses. */
export function glossTerms(gloss: string): string[] {
  return words(gloss.replace(/\([^)]*\)/g, ' ').replace(/^[^:]{2,30}:\s*/, '')).filter((w) => !STOP.has(w));
}

const stem = (w: string) => {
  const f = fold(w);
  return f.length > 5 ? f.slice(0, Math.max(4, f.length - 2)) : f;
};

export class Lexicon {
  readonly forms = new Map<string, string>();
  readonly ranks = new Map<string, number>();
  readonly dict: Dict;
  complete: boolean;
  /** Hand-checked everyday headwords. */
  core: string[] = [];
  private unfit = new Set<string>();
  private folded?: Map<string, string>;

  constructor(
    readonly from: Lang,
    readonly to: Lang,
    dict: Dict,
    complete = true,
  ) {
    this.dict = dict;
    this.complete = complete;
  }

  static fromPack(from: Lang, to: Lang, pack: LangPack, dict: Dict) {
    const lex = new Lexicon(from, to, dict);
    for (const m in pack.forms) for (const f of pack.forms[m].split(' ')) lex.forms.set(f, m);
    pack.rank.split(' ').forEach((w, i) => {
      lex.ranks.set(w, i + 1);
    });
    lex.core = pack.core ? pack.core.split(' ') : [];
    lex.unfit = new Set(pack.unfit?.split(' '));
    return lex;
  }

  static fromShard(from: Lang, to: Lang, shard: Shard) {
    const lex = new Lexicon(from, to, shard.dicts[to] ?? {}, false);
    for (const [f, m] of Object.entries(shard.forms)) lex.forms.set(f, m);
    for (const [w, r] of Object.entries(shard.rank)) lex.ranks.set(w, r);
    lex.core = shard.core ? shard.core.split(' ') : [];
    lex.unfit = new Set(shard.unfit?.split(' '));
    return lex;
  }

  private has(w: string) {
    return Object.hasOwn(this.dict, w);
  }

  private direct(w: string): string | undefined {
    const m = this.forms.get(w);
    if (m && this.has(m)) return m;
    if (this.has(w)) return w;
    return undefined;
  }

  /** Resolve an inflected form to a headword, or undefined. */
  resolve(word: string): string | undefined {
    const w = normalize(word);
    const hit = this.direct(w);
    if (hit) return hit;
    for (const c of this.fallbacks(w)) {
      const h = this.direct(c);
      if (h) return h;
    }
    if (w.length > 3 && this.complete) {
      if (!this.folded) {
        this.folded = new Map();
        for (const k of this.ranks.keys()) if (this.has(k) && !this.folded.has(fold(k))) this.folded.set(fold(k), k);
      }
      return this.folded.get(fold(w));
    }
    return undefined;
  }

  private *fallbacks(w: string): Generator<string> {
    const f = fold(w);
    if (f !== w) yield f;
    if (this.from === 'fr' && w.includes("'")) yield w.slice(w.indexOf("'") + 1);
    if (this.from === 'en') {
      if (w.endsWith("'s")) yield w.slice(0, -2);
      const arch = w.match(/^(.+)'d$/);
      if (arch) {
        yield `${arch[1]}ed`;
        yield `${arch[1]}d`;
        yield arch[1];
      }
      if (w.endsWith('ily')) yield `${w.slice(0, -3)}y`;
      if (w.endsWith('ly') && w.length > 5) {
        yield w.slice(0, -2);
        yield `${w.slice(0, -2)}e`;
      }
      if (w.endsWith('our')) yield `${w.slice(0, -3)}or`;
      if (w.endsWith('ies')) yield `${w.slice(0, -3)}y`;
      if (w.endsWith('es')) yield w.slice(0, -2);
      if (w.endsWith('s')) yield w.slice(0, -1);
      if (w.endsWith('ed')) {
        yield w.slice(0, -1);
        yield w.slice(0, -2);
      }
      if (w.endsWith('ing')) {
        yield w.slice(0, -3);
        yield `${w.slice(0, -3)}e`;
      }
    }
    if (this.from === 'es') {
      const m = f.match(/^(.{3,}?)(me|te|se|nos|os|lo|la|le|los|las|les)(lo|la|los|las)?$/);
      if (m) {
        const base = m[1];
        if (/(ar|er|ir|ndo)$/.test(base)) yield base;
        else if (f !== w) {
          yield base;
          if (base.endsWith('emo') || base.endsWith('amo')) yield `${base}s`;
        }
      }
      if (w.endsWith('mente') && w.length > 8) {
        const b = w.slice(0, -5);
        yield b;
        if (b.endsWith('a')) yield `${b.slice(0, -1)}o`;
      }
    }
    if (this.from !== 'en') {
      if (w.endsWith('es')) yield w.slice(0, -2);
      if (w.endsWith('s') || w.endsWith('x')) yield w.slice(0, -1);
      if (this.from === 'es' && /as?$/.test(w)) yield `${w.replace(/as?$/, '')}o`;
      if (this.from === 'fr' && /es?$/.test(w)) yield w.replace(/es?$/, '');
      if (this.from === 'fr' && w.endsWith('ment')) yield w.slice(0, -4);
    }
    if (w.includes('-')) {
      const parts = w.split('-');
      yield parts[0];
      yield parts.at(-1)!;
    }
  }

  lemma(word: string) {
    return this.resolve(word) ?? normalize(word);
  }

  senses(lemma: string): Sense[] {
    if (!this.has(lemma)) return [];
    const seen = new Set<string>();
    const out: Sense[] = [];
    for (const [pos, gloss, note] of this.dict[lemma]) {
      const k = gloss.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(note ? { pos, gloss, note } : { pos, gloss });
    }
    return out;
  }

  rank(lemma: string) {
    return this.ranks.get(lemma);
  }

  lookup(word: string, context?: string): Entry | undefined {
    const lemma = this.resolve(word);
    if (!lemma) return undefined;
    const senses = this.senses(lemma);
    return {
      form: normalize(word),
      lemma,
      senses: context ? rankByContext(senses, context) : senses,
      rank: this.rank(lemma),
    };
  }

  /** Longest multiword expression covering token index i. */
  phraseAt(tokens: Token[], i: number): Entry | undefined {
    const idx: number[] = [];
    tokens.forEach((t, j) => {
      if (t.word) idx.push(j);
    });
    const at = idx.indexOf(i);
    if (at < 0) return undefined;
    for (let n = 4; n >= 2; n--) {
      for (let s = Math.max(0, at - n + 1); s <= at && s + n <= idx.length; s++) {
        const span = idx.slice(s, s + n);
        if (
          span.some(
            (j, k) =>
              k > 0 &&
              !/^\s+$/.test(
                tokens
                  .slice(span[k - 1] + 1, j)
                  .map((t) => t.text)
                  .join(''),
              ),
          )
        )
          continue;
        const key = span.map((j) => tokens[j].norm).join(' ');
        if (this.has(key)) return { form: key, lemma: key, senses: this.senses(key) };
      }
    }
    return undefined;
  }

  /** Whether a headword is clean, plain study material. */
  isStudyWord(lemma: string) {
    if (!this.isContent(lemma) || this.unfit.has(lemma) || lemma.includes(' ') || lemma.includes("'")) return false;
    const g = this.dict[lemma][0][1];
    if (g.length > 36 || /[(:…]/.test(g) || /^\p{Lu}/u.test(g) || g.split(/[,;]/).length > 3) return false;
    return !(this.to === 'en' && /^(a|an|the|any|one who|someone) /i.test(g));
  }

  isContent(lemma: string) {
    const s = this.has(lemma) ? this.dict[lemma][0] : undefined;
    return !!s && 'nvad'.includes(s[0]) && lemma.length > 2;
  }
}

/** Cheap sense disambiguation: prefer the sense whose words appear in the aligned translation. */
export function rankByContext(senses: Sense[], translation: string): Sense[] {
  if (senses.length < 2 || !translation) return senses;
  const ctx = words(translation);
  const exact = new Set(ctx);
  const stems = ctx.map(stem);
  const score = (s: Sense) => {
    const terms = glossTerms(s.gloss);
    let best = 0;
    for (const t of terms) {
      if (exact.has(t)) best = Math.max(best, 2);
      else if (t.length > 3) {
        const st = stem(t);
        if (stems.some((c) => c.length > 3 && (c.startsWith(st) || st.startsWith(c)))) best = Math.max(best, 1);
      }
    }
    return best;
  };
  const scored = senses.map((s, i) => ({ s, i, v: score(s) }));
  const top = Math.max(...scored.map((x) => x.v));
  if (!top) return senses;
  const winner = scored.find((x) => x.v === top)!;
  return [{ ...winner.s, inContext: true }, ...scored.filter((x) => x !== winner).map((x) => x.s)];
}

/** Character names in a book: listed names, or capitalized words the dictionary lacks. */
export function looksLikeName(token: string, names: string[], entry?: Entry) {
  if (!isCapitalized(token)) return false;
  if (names.includes(token)) return true;
  return !entry || entry.senses[0]?.pos === 'p';
}

export const shortGloss = (g: string) => g.split(/[;,]/).slice(0, 2).join(',').trim();
