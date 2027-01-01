export const LANGS = ['es', 'en', 'fr'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAMES: Record<Lang, string> = { es: 'Spanish', en: 'English', fr: 'French' };
export const LANG_NATIVE: Record<Lang, string> = { es: 'Español', en: 'English', fr: 'Français' };

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_NAMES: Record<Level, string> = {
  A1: 'Beginner',
  A2: 'Elementary',
  B1: 'Intermediate',
  B2: 'Upper intermediate',
  C1: 'Advanced',
};

export type L10n = Partial<Record<Lang, string>>;
export type Passage = L10n;
export type Chapter = { title: L10n; paragraphs: Passage[][] };

export type Pos = 'n' | 'v' | 'a' | 'd' | 'x' | 'i' | 'p';
export type RawSense = [Pos, string, string?];
export type Sense = { pos: Pos; gloss: string; note?: string; inContext?: boolean };

/** options[0] is correct. A 'match' question asks which translation fits the passage in q. */
export type Question = { q: L10n; options: L10n[]; kind?: 'match' };
export type Note = { title: string; body: string };
export type Lesson = {
  focus: Partial<Record<Lang, string[]>>;
  questions: Question[];
  notes: Partial<Record<Lang, Note[]>>;
};

export type BookMeta = {
  id: string;
  kind: 'story' | 'classic' | 'import';
  level: Level;
  cover: string;
  author: string;
  langs: Lang[];
  title: L10n;
  blurb: string;
  source: string;
  names: string[];
  words: Partial<Record<Lang, number>>;
  chapterCount: number;
  assignment?: Assignment;
};

export type Assignment = { note: string; due?: string; by?: string };

export type Book = BookMeta & { chapters: Chapter[]; lesson?: Lesson };

export type Origin = 'local' | 'fake' | 'ai';

export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
export const isLevel = (v: unknown): v is Level => LEVELS.includes(v as Level);
