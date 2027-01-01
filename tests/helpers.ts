import { lexiconSource, loadLibrary } from '../server/app';
import type { Book, Passage } from '../src/core/types';

export const library = loadLibrary('public');
export const lexicons = lexiconSource('public');
export const esEn = lexicons('es', 'en');
export const book = (id: string) => library.get(id)!;

export function makeBook(passages: Passage[], patch: Partial<Book> = {}): Book {
  return {
    id: 'u-test',
    kind: 'import',
    level: 'A2',
    cover: 'plain',
    author: 'Test',
    langs: ['es', 'en'],
    title: { es: 'Prueba' },
    blurb: '',
    source: '',
    names: [],
    words: {},
    chapterCount: 1,
    chapters: [{ title: { es: 'Uno' }, paragraphs: passages.map((p) => [p]) }],
    ...patch,
  };
}
