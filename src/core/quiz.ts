import { glossTerms, type Lexicon, shortGloss } from './lexicon';
import type { Context, Grade } from './srs';
import { fold, normalize, rng, shuffle, tokenize, words } from './text';
import type { Pos } from './types';

export type QuizItem = { id: string; lemma: string; gloss: string; pos: Pos; stage: number; context?: Context };

export type Exercise =
  | { kind: 'choose'; item: QuizItem; options: string[]; answer: string }
  | { kind: 'cloze'; item: QuizItem; before: string; after: string; options: string[]; answer: string }
  | { kind: 'listen'; item: QuizItem; options: string[]; answer: string }
  | { kind: 'type'; item: QuizItem; before: string; after: string; answer: string }
  | { kind: 'recall'; item: QuizItem; answer: string };

export type Distractor = { lemma: string; gloss: string; pos: Pos; forms?: string[] };

const overlaps = (a: string, b: string) => {
  const ta = new Set(glossTerms(a).map(fold));
  return normalize(a) === normalize(b) || glossTerms(b).some((t) => ta.has(fold(t)));
};

/** Candidate distractors: hand-checked everyday words first, then other common content words. */
export function distractorPool(lex: Lexicon, seed = 'pool', size = 300): Distractor[] {
  const core = lex.core.filter((w) => lex.isStudyWord(w) && (lex.rank(w) ?? 500) > 100);
  const keys =
    core.length >= 40
      ? core
      : [...lex.ranks.entries()].filter(([w, r]) => r > 150 && r < 6000 && lex.isStudyWord(w)).map(([w]) => w);
  const src = keys.length > 40 ? keys : Object.keys(lex.dict).filter((w) => lex.isContent(w) && !w.includes(' '));
  const chosen = shuffle(src, rng(seed)).slice(0, size);
  const forms = new Map<string, string[]>(chosen.map((w) => [w, []]));
  for (const [f, m] of lex.forms) forms.get(m)?.push(f);
  return chosen.map((lemma) => {
    const s = lex.senses(lemma)[0];
    return { lemma, gloss: s.gloss, pos: s.pos, forms: forms.get(lemma) };
  });
}

/** Give a distractor the same ending as the answer so inflection doesn't give it away. */
export function matchForm(d: Distractor, answer: string): string {
  if (!d.forms?.length) return d.lemma;
  let best = d.lemma;
  let bestN = common(d.lemma, answer);
  for (const f of d.forms) {
    const n = common(f, answer);
    if (
      n > bestN ||
      (n === bestN && n > 0 && Math.abs(f.length - answer.length) < Math.abs(best.length - answer.length))
    ) {
      best = f;
      bestN = n;
    }
  }
  return best;
}

function common(a: string, b: string) {
  let n = 0;
  while (n < 3 && n < a.length - 2 && n < b.length - 2 && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}

function pick(item: QuizItem, pool: Distractor[], rand: () => number, n = 3): Distractor[] {
  const shuffled = shuffle(pool, rand);
  const ordered = [...shuffled.filter((d) => d.pos === item.pos), ...shuffled.filter((d) => d.pos !== item.pos)];
  const out: Distractor[] = [];
  for (const d of ordered) {
    if (d.lemma === item.lemma || overlaps(d.gloss, item.gloss)) continue;
    if (out.some((o) => o.lemma === d.lemma || overlaps(o.gloss, d.gloss))) continue;
    out.push(d);
    if (out.length === n) break;
  }
  return out;
}

/** Split a sentence around the target word, trimming long passages. */
export function blank(ctx: Context | undefined): { before: string; form: string; after: string } | undefined {
  if (!ctx) return undefined;
  const target = normalize(ctx.form);
  let start = -1;
  let end = -1;
  if (target.includes(' ')) {
    start = normalize(ctx.text).indexOf(target);
    end = start + target.length;
  } else {
    const t = tokenize(ctx.text).find((t) => t.word && t.norm === target);
    if (t) {
      start = t.start;
      end = t.start + t.text.length;
    }
  }
  if (start < 0) return undefined;
  let before = ctx.text.slice(0, start);
  let after = ctx.text.slice(end);
  if (before.length > 110) before = `…${before.slice(-110).replace(/^\S*\s/, '')}`;
  if (after.length > 110) after = `${after.slice(0, 110).replace(/\s\S*$/, '')}…`;
  return { before, form: ctx.text.slice(start, end), after };
}

export function chooseExercise(item: QuizItem, pool: Distractor[], seed: string): Exercise {
  const rand = rng(seed + item.id);
  const answer = shortGloss(item.gloss);
  const others = pick(item, pool, rand).map((d) => shortGloss(d.gloss));
  if (others.length < 2) return { kind: 'recall', item, answer };
  return { kind: 'choose', item, options: shuffle([answer, ...others], rand), answer };
}

/**
 * Exercises get harder as a word gets stronger:
 * recognize the meaning, then fill the gap, then type it from memory.
 */
export function buildExercise(
  item: QuizItem,
  pool: Distractor[],
  seed: string,
  opts: { listen?: boolean; index?: number } = {},
): Exercise {
  const rand = rng(`${seed}:${item.id}:${opts.index ?? 0}`);
  const gap = blank(item.context);
  const single = gap && !gap.form.includes(' ');
  if (item.stage >= 3) {
    if (gap && single) return { kind: 'type', item, before: gap.before, after: gap.after, answer: gap.form };
    return { kind: 'recall', item, answer: item.gloss };
  }
  if (item.stage >= 1 && gap && single && item.context?.translation) {
    const inSentence = new Set(words(item.context.text));
    const others = pick(item, pool, rand, 6)
      .map((d) => matchForm(d, normalize(gap.form)))
      .filter((l) => !inSentence.has(l) && !l.includes(' '))
      .slice(0, 3);
    if (others.length >= 2) {
      const answer = normalize(gap.form);
      return {
        kind: 'cloze',
        item,
        before: gap.before,
        after: gap.after,
        options: shuffle([answer, ...others], rand),
        answer,
      };
    }
  }
  const base = chooseExercise(item, pool, seed);
  if (opts.listen && base.kind === 'choose' && (opts.index ?? 0) % 3 === 2) return { ...base, kind: 'listen' };
  return base;
}

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

export type Verdict = 'exact' | 'close' | 'wrong';

export function checkTyped(input: string, answer: string, lemma?: string): Verdict {
  const a = normalize(input.trim());
  if (!a) return 'wrong';
  const targets = [answer, lemma].filter(Boolean).map((t) => normalize(t!));
  if (targets[0] === a) return 'exact';
  for (const t of targets) {
    if (fold(t) === fold(a)) return 'close';
    if (t.length >= 5 && distance(fold(t), fold(a)) <= 1) return 'close';
  }
  return 'wrong';
}

export function gradeFor(kind: Exercise['kind'], verdict: Verdict, ms: number, hinted: boolean): Grade {
  if (verdict === 'wrong') return 'again';
  if (verdict === 'close' || hinted) return 'hard';
  if (kind === 'type' && ms < 8000) return 'easy';
  if (ms > 15000) return 'hard';
  return 'good';
}

/** A local hint that narrows the answer without giving it away. */
export function localHint(ex: Exercise): string {
  const a = ex.answer;
  if (ex.kind === 'type') return `It starts with “${a.slice(0, a.length > 5 ? 2 : 1)}” and has ${a.length} letters.`;
  if (ex.kind === 'recall') return `The meaning starts with “${a.replace(/^to /, '').slice(0, 1)}”.`;
  const wrong = ex.options.find((o) => o !== a);
  return wrong ? `It isn't “${wrong}”.` : 'Read the sentence again.';
}
