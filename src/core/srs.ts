import type { Lang, Pos } from './types';

export const MINUTE = 60_000;
export const DAY = 86_400_000;

export type Context = { text: string; translation?: string; form: string; bookId?: string; bookTitle?: string };

export type Word = {
  key: string;
  lang: Lang;
  to: Lang;
  lemma: string;
  gloss: string;
  pos: Pos;
  context?: Context;
  stage: number; // 0 new … 5 mastered
  due: number;
  added: number;
  reviewed?: number;
  right: number;
  wrong: number;
  streak: number;
  seen: number;
  lookups: number;
};

export type Grade = 'again' | 'hard' | 'good' | 'easy';

export const INTERVALS = [0, 10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 21 * DAY];
export const MAX_STAGE = INTERVALS.length - 1;

export const wordKey = (lang: Lang, to: Lang, lemma: string) => `${lang}-${to}:${lemma}`;

export function newWord(w: Pick<Word, 'lang' | 'to' | 'lemma' | 'gloss' | 'pos' | 'context'>, now = Date.now()): Word {
  return {
    ...w,
    key: wordKey(w.lang, w.to, w.lemma),
    stage: 0,
    due: now,
    added: now,
    right: 0,
    wrong: 0,
    streak: 0,
    seen: 1,
    lookups: 1,
  };
}

export const isDue = (w: Word, now = Date.now()) => w.due <= now;

export function status(w: Word): 'new' | 'learning' | 'familiar' | 'known' {
  if (w.stage >= 4) return 'known';
  if (w.stage >= 3) return 'familiar';
  if (w.stage === 0 && !w.reviewed) return 'new';
  return 'learning';
}

export function grade(w: Word, g: Grade, now = Date.now()): Word {
  let stage = w.stage;
  let due: number;
  if (g === 'again') {
    stage = Math.max(0, stage - 2);
    due = now + MINUTE;
  } else if (g === 'hard') {
    stage = Math.max(1, stage);
    due = now + Math.max(10 * MINUTE, INTERVALS[stage] / 2);
  } else {
    // Answering early earns only part of the credit, so cramming can't fake mastery.
    const early = w.reviewed !== undefined && w.due - now > INTERVALS[stage] / 2;
    if (!early) stage = Math.min(MAX_STAGE, stage + (g === 'easy' ? 2 : 1));
    due = early ? w.due : now + INTERVALS[stage];
  }
  const ok = g !== 'again';
  return {
    ...w,
    stage,
    due,
    reviewed: now,
    right: w.right + (ok ? 1 : 0),
    wrong: w.wrong + (ok ? 0 : 1),
    streak: ok ? w.streak + 1 : 0,
  };
}

export function markKnown(w: Word, now = Date.now()): Word {
  return { ...w, stage: MAX_STAGE, due: now + INTERVALS[MAX_STAGE], reviewed: now };
}

export function accuracy(w: Word) {
  const n = w.right + w.wrong;
  return n ? w.right / n : 1;
}

/** Most urgent first: overdue and often-missed words lead. */
export function priority(w: Word, now = Date.now()) {
  const overdue = Math.max(0, now - w.due) / DAY;
  return overdue + (1 - accuracy(w)) * 3 + (MAX_STAGE - w.stage) * 0.5 + Math.min(w.lookups, 5) * 0.2;
}

export function queue(all: Word[], now = Date.now(), limit = 8, ahead = false): Word[] {
  const pool = ahead ? all : all.filter((w) => isDue(w, now));
  return [...pool].sort((a, b) => priority(b, now) - priority(a, now)).slice(0, limit);
}

export function dueLabel(w: Word, now = Date.now()) {
  const d = w.due - now;
  if (d <= 0) return 'Due now';
  if (d < 60 * MINUTE) return `In ${Math.max(1, Math.round(d / MINUTE))} min`;
  if (d < DAY) return `In ${Math.round(d / (60 * MINUTE))} h`;
  const days = Math.round(d / DAY);
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}
