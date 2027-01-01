import type { Grade, Word } from './srs';
import { type Book, isLang, isLevel, type Lang, type Lesson, type Level } from './types';

export type ViewMode = 'original' | 'parallel' | 'interlinear';
export type Nudges = 'off' | 'gentle' | 'active';

export type Settings = {
  onboarded: boolean;
  learn: Lang;
  know: Lang;
  level: Level;
  dailyGoal: number; // minutes
  fontSize: number;
  view: ViewMode;
  flow: 'pages' | 'scroll';
  nudges: Nudges;
  recallGate: boolean;
  speechRate: number;
  theme: 'light' | 'dark';
  focusMarks: boolean;
};

export type Progress = {
  bookId: string;
  lang: Lang;
  chapter: number;
  passage: number; // index within chapter
  done: number[]; // finished chapters
  lookups: number;
  read: number; // words read
  updated: number;
  finished?: number;
  score?: number;
  lookedUp: string[];
};

export type DayLog = { words: number; reviews: number; correct: number; saved: number; seconds: number };

export type State = {
  version: 1;
  settings: Settings;
  words: Record<string, Word>;
  progress: Record<string, Progress>;
  shelf: string[];
  imports: Book[];
  lessons: Record<string, Lesson>; // approved lesson overrides for library books
  days: Record<string, DayLog>;
  history: { key: string; grade: Grade; at: number }[];
};

export const defaultSettings: Settings = {
  onboarded: false,
  learn: 'es',
  know: 'en',
  level: 'A2',
  dailyGoal: 10,
  fontSize: 20,
  view: 'original',
  flow: 'pages',
  nudges: 'gentle',
  recallGate: true,
  speechRate: 0.9,
  theme: 'light',
  focusMarks: true,
};

export const emptyState = (): State => ({
  version: 1,
  settings: { ...defaultSettings },
  words: {},
  progress: {},
  shelf: [],
  imports: [],
  lessons: {},
  days: {},
  history: [],
});

export const progressKey = (bookId: string, lang: Lang) => `${lang}:${bookId}`;

export function dayKey(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const emptyDay = (): DayLog => ({ words: 0, reviews: 0, correct: 0, saved: 0, seconds: 0 });

export function logDay(s: State, delta: Partial<DayLog>, now = Date.now()): State {
  const k = dayKey(now);
  const d = { ...emptyDay(), ...s.days[k] };
  for (const [f, v] of Object.entries(delta) as [keyof DayLog, number][]) d[f] += v;
  return { ...s, days: { ...s.days, [k]: d } };
}

/** The one place reader data is persisted. An account-backed store would implement this. */
export interface Storage {
  load(): State | undefined;
  save(s: State): void;
  clear(): void;
}

export function memoryStorage(initial?: State): Storage {
  let v = initial;
  return {
    load: () => v,
    save: (s) => {
      v = s;
    },
    clear: () => {
      v = undefined;
    },
  };
}

export function browserStorage(
  store: Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>,
  key = 'lahilo.v1',
): Storage {
  return {
    load() {
      try {
        const raw = store.getItem(key);
        return raw ? parseState(JSON.parse(raw)) : undefined;
      } catch {
        return undefined;
      }
    },
    save: (s) => store.setItem(key, JSON.stringify(s)),
    clear: () => store.removeItem(key),
  };
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const l10n = (v: unknown) =>
  isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => isLang(k) && typeof x === 'string')) : {};

export function parseLesson(v: unknown): Lesson | undefined {
  if (!isObj(v)) return undefined;
  const focus: Lesson['focus'] = {};
  const notes: Lesson['notes'] = {};
  if (isObj(v.focus))
    for (const [k, x] of Object.entries(v.focus))
      if (isLang(k) && Array.isArray(x)) focus[k] = x.filter((w) => typeof w === 'string');
  if (isObj(v.notes))
    for (const [k, x] of Object.entries(v.notes))
      if (isLang(k) && Array.isArray(x))
        notes[k] = x.filter(isObj).map((n) => ({ title: str(n.title), body: str(n.body) }));
  const questions = (Array.isArray(v.questions) ? v.questions : [])
    .filter((q) => isObj(q) && Array.isArray(q.options) && q.options.length >= 2)
    .map((q) => ({
      q: l10n(q.q),
      options: q.options.map(l10n),
      ...(q.kind === 'match' ? { kind: 'match' as const } : {}),
    }));
  return { focus, notes, questions };
}

export function parseBook(v: unknown): Book | undefined {
  if (!isObj(v) || typeof v.id !== 'string' || !Array.isArray(v.chapters) || !Array.isArray(v.langs)) return undefined;
  const langs = v.langs.filter(isLang);
  const chapters = v.chapters
    .filter((c) => isObj(c) && Array.isArray(c.paragraphs))
    .map((c) => ({
      title: l10n(c.title),
      paragraphs: c.paragraphs.filter(Array.isArray).map((p: unknown[]) => p.map(l10n)),
    }));
  if (!langs.length || !chapters.length) return undefined;
  const words: Book['words'] = {};
  for (const l of langs) words[l] = num(v.words?.[l]);
  return {
    id: v.id,
    kind: 'import',
    level: isLevel(v.level) ? v.level : 'B1',
    cover: str(v.cover, 'plain'),
    author: str(v.author, 'Imported'),
    langs,
    title: l10n(v.title),
    blurb: str(v.blurb),
    source: str(v.source, 'Imported text.'),
    names: [],
    words,
    chapterCount: chapters.length,
    chapters,
    lesson: parseLesson(v.lesson),
    assignment: isObj(v.assignment)
      ? { note: str(v.assignment.note), due: str(v.assignment.due) || undefined, by: str(v.assignment.by) || undefined }
      : undefined,
  };
}

export function parseState(v: unknown): State {
  if (!isObj(v) || v.version !== 1 || !isObj(v.settings)) throw new Error('This file is not a Lahilo backup.');
  const s = emptyState();
  const st = v.settings;
  for (const k of Object.keys(defaultSettings) as (keyof Settings)[]) {
    if (typeof st[k] === typeof defaultSettings[k]) (s.settings as any)[k] = st[k];
  }
  if (!isLang(s.settings.learn)) s.settings.learn = 'es';
  if (!isLang(s.settings.know) || s.settings.know === s.settings.learn)
    s.settings.know = s.settings.learn === 'en' ? 'es' : 'en';
  if (!isLevel(s.settings.level)) s.settings.level = 'A2';
  const oneOf = <K extends 'view' | 'flow' | 'nudges' | 'theme'>(k: K, allowed: Settings[K][]) => {
    if (!allowed.includes(s.settings[k])) s.settings[k] = defaultSettings[k];
  };
  oneOf('view', ['original', 'parallel', 'interlinear']);
  oneOf('flow', ['pages', 'scroll']);
  oneOf('nudges', ['off', 'gentle', 'active']);
  oneOf('theme', ['light', 'dark']);
  const clamp = (k: 'fontSize' | 'speechRate' | 'dailyGoal', lo: number, hi: number) => {
    s.settings[k] = Math.min(hi, Math.max(lo, num(s.settings[k], defaultSettings[k])));
  };
  clamp('fontSize', 15, 30);
  clamp('speechRate', 0.5, 1.3);
  clamp('dailyGoal', 1, 240);
  if (isObj(v.words))
    for (const w of Object.values(v.words)) {
      if (!isObj(w) || !isLang(w.lang) || !isLang(w.to) || typeof w.lemma !== 'string' || typeof w.gloss !== 'string')
        continue;
      const key = `${w.lang}-${w.to}:${w.lemma}`;
      s.words[key] = {
        key,
        lang: w.lang,
        to: w.to,
        lemma: w.lemma,
        gloss: w.gloss,
        pos: w.pos ?? 'n',
        context:
          isObj(w.context) && typeof w.context.text === 'string'
            ? ({ ...w.context, form: str(w.context.form, w.lemma) } as Word['context'])
            : undefined,
        stage: Math.min(5, Math.max(0, Math.round(num(w.stage)))),
        due: num(w.due),
        added: num(w.added),
        reviewed: typeof w.reviewed === 'number' ? w.reviewed : undefined,
        right: num(w.right),
        wrong: num(w.wrong),
        streak: num(w.streak),
        seen: num(w.seen),
        lookups: num(w.lookups),
      };
    }
  if (isObj(v.progress))
    for (const p of Object.values(v.progress)) {
      if (!isObj(p) || typeof p.bookId !== 'string' || !isLang(p.lang)) continue;
      s.progress[progressKey(p.bookId, p.lang)] = {
        bookId: p.bookId,
        lang: p.lang,
        chapter: num(p.chapter),
        passage: num(p.passage),
        done: Array.isArray(p.done) ? p.done.filter((x) => typeof x === 'number') : [],
        lookups: num(p.lookups),
        read: num(p.read),
        updated: num(p.updated),
        finished: typeof p.finished === 'number' ? p.finished : undefined,
        score: typeof p.score === 'number' ? p.score : undefined,
        lookedUp: Array.isArray(p.lookedUp) ? p.lookedUp.filter((x) => typeof x === 'string') : [],
      };
    }
  if (Array.isArray(v.shelf)) s.shelf = v.shelf.filter((x) => typeof x === 'string');
  if (Array.isArray(v.imports)) s.imports = v.imports.map(parseBook).filter((b): b is Book => !!b);
  if (isObj(v.lessons))
    for (const [k, l] of Object.entries(v.lessons)) {
      const p = parseLesson(l);
      if (p) s.lessons[k] = p;
    }
  if (isObj(v.days))
    for (const [k, d] of Object.entries(v.days))
      if (isObj(d))
        s.days[k] = {
          words: num(d.words),
          reviews: num(d.reviews),
          correct: num(d.correct),
          saved: num(d.saved),
          seconds: num(d.seconds),
        };
  if (Array.isArray(v.history)) s.history = v.history.filter(isObj).slice(-2000) as State['history'];
  return s;
}

export function toCsv(words: Word[]) {
  const esc = (x: string | number) => {
    let s = String(x);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['word', 'meaning', 'language', 'strength', 'sentence', 'translation', 'book']];
  for (const w of words)
    rows.push([
      w.lemma,
      w.gloss,
      w.lang,
      String(w.stage),
      w.context?.text ?? '',
      w.context?.translation ?? '',
      w.context?.bookTitle ?? '',
    ]);
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}
