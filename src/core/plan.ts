import { readingMinutes, titleOf } from './book';
import { accuracy, DAY, isDue, type Word } from './srs';
import { dayKey, emptyDay, progressKey, type State } from './state';
import { type BookMeta, LEVELS, type Level } from './types';

export const levelIndex = (l: Level) => LEVELS.indexOf(l);

export const myWords = (s: State) =>
  Object.values(s.words).filter((w) => w.lang === s.settings.learn && w.to === s.settings.know);

export type Recommendation = { book: BookMeta; score: number; reason: string };

/** Lookups per 100 words across recent reading. */
export function strain(s: State) {
  const ps = Object.values(s.progress).filter((p) => p.lang === s.settings.learn && p.read > 0);
  const read = ps.reduce((n, p) => n + p.read, 0);
  const lookups = ps.reduce((n, p) => n + p.lookups, 0);
  return read >= 80 ? (lookups / read) * 100 : undefined;
}

export function suggestedLevel(s: State): { level: Level; why?: string } {
  const cur = levelIndex(s.settings.level);
  const st = strain(s);
  const done = Object.values(s.progress).filter(
    (p) => p.lang === s.settings.learn && p.finished && p.score !== undefined,
  );
  const avg = done.length ? done.reduce((n, p) => n + p.score!, 0) / done.length : undefined;
  if (st !== undefined && st > 12 && cur > 0)
    return {
      level: LEVELS[cur - 1],
      why: `You look up about ${Math.round(st)} words in every 100, so an easier text may flow better.`,
    };
  if (st !== undefined && st < 2 && avg !== undefined && avg >= 0.85 && done.length >= 2 && cur < 4)
    return {
      level: LEVELS[cur + 1],
      why: 'You rarely need the dictionary and your quizzes are strong. You may be ready to move up.',
    };
  return { level: s.settings.level };
}

export function recommend(books: BookMeta[], s: State): Recommendation[] {
  const { learn, know } = s.settings;
  const target = levelIndex(suggestedLevel(s).level);
  const out: Recommendation[] = [];
  for (const book of books) {
    if (!book.langs.includes(learn)) continue;
    const p = s.progress[progressKey(book.id, learn)];
    if (p?.finished) continue;
    const diff = levelIndex(book.level) - target;
    let score = -Math.abs(diff) * 3 - (diff > 0 ? 0.5 : 0);
    let reason =
      diff === 0
        ? `Matches your ${book.level} level`
        : diff < 0
          ? 'A comfortable read below your level'
          : diff === 1
            ? 'A small stretch above your level'
            : 'Challenging for your level';
    if (book.langs.includes(know)) score += 2;
    else score -= 4;
    if (book.kind === 'story') score += 0.5;
    if (s.shelf.includes(book.id)) {
      score += 1.5;
      reason = 'On your shelf';
    }
    if (book.assignment) {
      score += 20;
      reason = book.assignment.due ? `Assigned, due ${book.assignment.due}` : 'Assigned reading';
    }
    if (p && p.read > 0) {
      score += 5;
      reason = 'Pick up where you left off';
    }
    out.push({ book, score, reason });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function week(s: State, now = Date.now()) {
  return Array.from({ length: 7 }, (_, i) => {
    const t = now - (6 - i) * DAY;
    return { key: dayKey(t), date: new Date(t), ...(s.days[dayKey(t)] ?? emptyDay()) };
  });
}

export function streakDays(s: State, now = Date.now()) {
  const active = (t: number) => {
    const d = s.days[dayKey(t)];
    return !!d && (d.words > 0 || d.reviews > 0);
  };
  let t = active(now) ? now : now - DAY;
  let n = 0;
  while (active(t)) {
    n++;
    t -= DAY;
  }
  return n;
}

export const minutesToday = (s: State, now = Date.now()) => {
  const d = s.days[dayKey(now)];
  return d ? d.seconds / 60 : 0;
};

export function weakWords(ws: Word[], n = 5) {
  return ws
    .filter((w) => w.wrong > 0 && w.stage < 4)
    .sort((a, b) => b.wrong - a.wrong || accuracy(a) - accuracy(b))
    .slice(0, n);
}

export type PlanStep = {
  kind: 'review' | 'read' | 'study' | 'level';
  title: string;
  detail: string;
  href: string;
  done?: boolean;
};
export type Plan = { summary: string; steps: PlanStep[] };

export function localPlan(books: BookMeta[], s: State, now = Date.now()): Plan {
  const ws = myWords(s);
  const due = ws.filter((w) => isDue(w, now));
  const today = s.days[dayKey(now)] ?? emptyDay();
  const steps: PlanStep[] = [];
  if (due.length || today.reviews) {
    const n = Math.min(due.length, 8);
    steps.push({
      kind: 'review',
      title: due.length ? `Review ${n} word${n > 1 ? 's' : ''}` : 'Reviews done',
      detail: due.length
        ? `About ${Math.max(1, Math.round(n / 3))} min, in the sentences where you met them.`
        : `${today.correct} of ${today.reviews} right today.`,
      href: '#/review',
      done: !due.length,
    });
  }
  const rec = recommend(books, s)[0];
  if (rec) {
    const mins = readingMinutes(rec.book.words[s.settings.learn] ?? 200, rec.book.level);
    steps.push({
      kind: 'read',
      title: `Read ${titleOf(rec.book.title, s.settings.learn)}`,
      detail: `${rec.reason}. About ${mins} min.`,
      href: `#/read/${rec.book.id}`,
      done: minutesToday(s, now) >= s.settings.dailyGoal,
    });
  }
  if (ws.length < 10)
    steps.push({
      kind: 'study',
      title: 'Add a starter set',
      detail: 'Ten of the most useful everyday words.',
      href: '#/words?tab=sets',
    });
  const sug = suggestedLevel(s);
  if (sug.why) steps.push({ kind: 'level', title: `Try level ${sug.level}`, detail: sug.why, href: '#/settings' });

  const weak = weakWords(ws, 3);
  const wk = week(s, now);
  const read = wk.reduce((n, d) => n + d.words, 0);
  let summary: string;
  if (!ws.length && !read)
    summary = 'Start with a short story. Tap any word you don’t know and save the ones you want to keep.';
  else if (weak.length >= 2)
    summary = `${weak.map((w) => `“${w.lemma}”`).join(', ')} keep slipping. A short review before reading will help them stick.`;
  else if (read) summary = `You’ve read ${read.toLocaleString('en')} words this week and are learning ${ws.length}.`;
  else summary = `You have ${ws.length} saved words. Reading a little today will put them back in context.`;
  return { summary, steps };
}
