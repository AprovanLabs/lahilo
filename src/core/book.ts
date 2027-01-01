import type { Book, BookMeta, L10n, Lang, Passage } from './types';

export type FlatPassage = { text: string; tr?: string; chapter: number; para: number; index: number };

export function flatten(book: Book, lang: Lang, to?: Lang, chapter?: number): FlatPassage[] {
  const out: FlatPassage[] = [];
  book.chapters.forEach((c, ci) => {
    if (chapter !== undefined && ci !== chapter) return;
    c.paragraphs.forEach((p, pi) => {
      for (const x of p)
        out.push({ text: x[lang] ?? '', tr: to ? x[to] : undefined, chapter: ci, para: pi, index: out.length });
    });
  });
  return out;
}

export const allPassages = (book: Book): Passage[] => book.chapters.flatMap((c) => c.paragraphs.flat());

export const titleOf = (t: L10n, lang: Lang) => t[lang] ?? Object.values(t)[0] ?? 'Untitled';

/** The language a book's translation is shown in for this reader. */
export function translationLang(book: BookMeta, lang: Lang, preferred: Lang): Lang | undefined {
  if (preferred !== lang && book.langs.includes(preferred)) return preferred;
  return undefined;
}

export function countWords(book: Pick<Book, 'chapters' | 'langs'>) {
  const out: Partial<Record<Lang, number>> = {};
  for (const l of book.langs) {
    out[l] = book.chapters
      .flatMap((c) => c.paragraphs.flat())
      .reduce((n, p) => n + (p[l]?.trim() ? p[l]!.trim().split(/\s+/).length : 0), 0);
  }
  return out;
}

export const readingMinutes = (words: number, level: string) =>
  Math.max(1, Math.round(words / ({ A1: 50, A2: 60, B1: 80, B2: 100, C1: 110 }[level] ?? 80)));
