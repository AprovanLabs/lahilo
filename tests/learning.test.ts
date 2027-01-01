import { describe, expect, it } from 'vitest';
import { localPlan, recommend, streakDays, suggestedLevel } from '../src/core/plan';
import { blank, buildExercise, checkTyped, distractorPool, gradeFor, localHint, type QuizItem } from '../src/core/quiz';
import { DAY, grade, INTERVALS, markKnown, newWord, queue, status } from '../src/core/srs';
import { browserStorage, emptyState, logDay, type Progress, parseState, toCsv } from '../src/core/state';
import { esEn, library, makeBook } from './helpers';

const now = 1_800_000_000_000;
const context = {
  text: 'Lucía va al mercado del pueblo.',
  translation: 'Lucía goes to the village market.',
  form: 'mercado',
};
const word = (lemma = 'mercado') => newWord({ lang: 'es', to: 'en', lemma, gloss: 'market', pos: 'n', context }, now);

describe('spaced repetition', () => {
  it('grows intervals on success and drops on failure', () => {
    let w = grade(word(), 'good', now);
    expect(w.stage).toBe(1);
    w = grade(w, 'good', w.due);
    w = grade(w, 'good', w.due);
    expect(status(w)).toBe('familiar');
    const missed = grade(w, 'again', w.due);
    expect(missed.stage).toBe(1);
    expect(missed.wrong).toBe(1);
  });
  it('does not reward cramming', () => {
    const w = grade(word(), 'easy', now);
    expect(grade(w, 'good', now + 1000).stage).toBe(w.stage);
    expect(grade(w, 'good', now + INTERVALS[2]).stage).toBe(3);
  });
  it('queues only due words, weakest first', () => {
    const a = { ...word('a'), right: 5 };
    const b = { ...word('b'), wrong: 5 };
    expect(queue([a, b, markKnown(word('c'), now)], now).map((w) => w.lemma)).toEqual(['b', 'a']);
  });
});

describe('quizzes', () => {
  const pool = distractorPool(esEn);
  const item = (stage: number): QuizItem => ({ id: 'k', lemma: 'mercado', gloss: 'market', pos: 'n', stage, context });

  it('escalates from recognition to production', () => {
    expect(buildExercise(item(0), pool, 's').kind).toBe('choose');
    expect(buildExercise(item(1), pool, 's').kind).toBe('cloze');
    expect(buildExercise(item(3), pool, 's').kind).toBe('type');
    expect(buildExercise({ ...item(3), context: undefined }, pool, 's').kind).toBe('recall');
    expect(buildExercise(item(0), pool, 's', { listen: true, index: 2 }).kind).toBe('listen');
  });
  it('offers four distinct options', () => {
    const ex = buildExercise(item(0), pool, 's');
    if (ex.kind !== 'choose') throw new Error('expected choose');
    expect(new Set(ex.options).size).toBe(4);
    expect(ex.options).toContain('market');
    expect(localHint(ex)).not.toContain('market');
  });
  it('falls back to recall without distractors', () => {
    expect(buildExercise(item(0), [], 's').kind).toBe('recall');
  });
  it('forgives accents and single typos', () => {
    expect(checkTyped(' Árbol ', 'árbol')).toBe('exact');
    expect(checkTyped('arbol', 'árbol')).toBe('close');
    expect(checkTyped('mercdo', 'mercado')).toBe('close');
    expect(checkTyped('casa', 'mesa')).toBe('wrong');
    expect(checkTyped('', 'mesa')).toBe('wrong');
  });
  it('maps answers to grades', () => {
    expect(gradeFor('choose', 'wrong', 1000, false)).toBe('again');
    expect(gradeFor('choose', 'exact', 1000, true)).toBe('hard');
    expect(gradeFor('type', 'exact', 1000, false)).toBe('easy');
  });
  it('trims long context around the gap', () => {
    const g = blank({ text: `${'palabra '.repeat(40)}mercado ${'otra '.repeat(40)}`, form: 'mercado' })!;
    expect(g.before.length).toBeLessThan(120);
    expect(g.after.endsWith('…')).toBe(true);
  });
});

describe('planning', () => {
  const books = [...library.values()];
  const prog = (bookId: string, p: Partial<Progress>): Progress => ({
    bookId,
    lang: 'es',
    chapter: 0,
    passage: 0,
    done: [],
    lookups: 0,
    read: 200,
    updated: now,
    lookedUp: [],
    ...p,
  });
  it('recommends at the reader’s level and puts assignments first', () => {
    const s = emptyState();
    s.settings.level = 'A1';
    expect(recommend(books, s)[0].book.level).toBe('A1');
    const task = makeBook([], { level: 'C1', assignment: { note: 'Read' } });
    expect(recommend([...books, task], s)[0].book.id).toBe(task.id);
  });
  it('suggests a level change from reading behavior', () => {
    const s = emptyState();
    s.progress.a = prog('a', { lookups: 40 });
    expect(suggestedLevel(s).level).toBe('A1');
    s.progress = { a: prog('a', { finished: now, score: 1 }), b: prog('b', { finished: now, score: 0.9 }) };
    expect(suggestedLevel(s).level).toBe('B1');
  });
  it('builds a daily plan and counts streaks', () => {
    let s = emptyState();
    s.words.k = word();
    expect(localPlan(books, s, now).steps.map((x) => x.kind)).toEqual(['review', 'read', 'study']);
    s = logDay(logDay(s, { words: 10 }, now - DAY), { words: 10 }, now - 2 * DAY);
    expect(streakDays(s, now)).toBe(2);
  });
});

describe('storage', () => {
  it('round-trips state and ignores corrupt data', () => {
    const m = new Map<string, string>();
    const st = browserStorage({
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => void m.set(k, v),
      removeItem: (k) => void m.delete(k),
    });
    const s = emptyState();
    const w = word();
    s.words[w.key] = w;
    st.save(s);
    expect(st.load()?.words[w.key].lemma).toBe('mercado');
    m.set('lahilo.v1', '{oops');
    expect(st.load()).toBeUndefined();
  });
  it('sanitizes imported backups', () => {
    expect(() => parseState({ hello: 1 })).toThrow();
    const s = parseState({ version: 1, settings: { learn: 'en', know: 'en', fontSize: 900 }, words: { x: {} } });
    expect(s.settings.know).toBe('es');
    expect(s.settings.fontSize).toBe(30);
    expect(s.words).toEqual({});
    const odd = parseState({ version: 1, settings: { theme: 'neon', view: 'x', dailyGoal: 0, speechRate: 50 } });
    expect(odd.settings).toMatchObject({ theme: 'light', view: 'original', dailyGoal: 1, speechRate: 1.3 });
  });
  it('escapes CSV', () => {
    const csv = toCsv([{ ...word(), gloss: '=cmd, "x"' }]);
    expect(csv).toContain(`"'=cmd, ""x"""`);
  });
});
