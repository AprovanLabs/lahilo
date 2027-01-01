import { describe, expect, it } from 'vitest';
import { align, pairScore, pairsToChapter, splitChapters } from '../src/core/align';
import { flatten } from '../src/core/book';
import { Lexicon, rankByContext } from '../src/core/lexicon';
import { pageBudget, pageOf, paginate } from '../src/core/paginate';
import { fold, splitParagraphs, splitSentences, tokenize, words } from '../src/core/text';
import { book, esEn, lexicons } from './helpers';

describe('text', () => {
  it('round-trips tokens', () => {
    const t = '—¿Dónde está l’homme, aujourd’hui? 42 veces.';
    expect(
      tokenize(t)
        .map((x) => x.text)
        .join(''),
    ).toBe(t);
    expect(words(t)).toContain("l'homme");
    expect(fold('Canción')).toBe('Cancion');
  });

  it('splits sentences without breaking abbreviations or dialogue', () => {
    expect(splitSentences('Mr. Fogg left. It rained!')).toEqual(['Mr. Fogg left.', 'It rained!']);
    expect(splitSentences('—¿Vienes? —preguntó ella. Sí.')).toEqual(['—¿Vienes? —preguntó ella.', 'Sí.']);
  });

  it('keeps line breaks inside paragraphs', () => {
    expect(splitParagraphs('one\r\ntwo\r\n\r\nthree')).toEqual(['one\ntwo', 'three']);
    expect(splitParagraphs('one\ntwo')).toEqual(['one', 'two']);
    expect(splitParagraphs('  ')).toEqual([]);
  });
});

describe('lexicon', () => {
  it('resolves inflected and clitic forms', () => {
    expect(esEn.resolve('compraron')).toBe('comprar');
    expect(esEn.resolve('comprarlo')).toBe('comprar');
    expect(lexicons('fr', 'en').resolve("l'arbre")).toBe('arbre');
    expect(lexicons('en', 'es').resolve('walking')).toBe('walk');
    expect(esEn.lookup('qwxzv')).toBeUndefined();
  });

  it('prefers the sense used in the translation', () => {
    const senses = [
      { pos: 'n' as const, gloss: 'morning' },
      { pos: 'd' as const, gloss: 'tomorrow' },
    ];
    expect(rankByContext(senses, 'See you tomorrow.')[0]).toMatchObject({ gloss: 'tomorrow', inContext: true });
    expect(rankByContext(senses, 'Nothing relevant.')).toBe(senses);
  });

  it('finds multiword expressions', () => {
    const lex = new Lexicon('es', 'en', { 'de repente': [['i', 'suddenly']] });
    const toks = tokenize('Y de repente llovió.');
    expect(lex.phraseAt(toks, 4)?.lemma).toBe('de repente');
    expect(lex.phraseAt(tokenize('de, repente'), 0)).toBeUndefined();
  });

  it('keeps unsuitable words out of study material', () => {
    expect(esEn.isStudyWord('mercado')).toBe(true);
    expect(esEn.isStudyWord('asesinato')).toBe(false);
    expect(lexicons('es', 'fr').isStudyWord('asesinato')).toBe(false);
    expect(lexicons('en', 'es').isStudyWord('murder')).toBe(false);
  });
});

describe('alignment', () => {
  it('recovers the pairs of a real story', () => {
    const ps = flatten(book('lighthouse'), 'es', 'en');
    const pairs = align(ps.map((p) => p.text).join('\n\n'), ps.map((p) => p.tr).join('\n\n'), esEn);
    const exact = pairs.filter((p) => ps.some((x) => x.text === p.a && x.tr === p.b)).length;
    expect(exact / ps.length).toBeGreaterThan(0.85);
  });

  it('handles one sentence translated as two', () => {
    const pairs = align(
      'El perro come pan en la cocina y el gato bebe leche en el jardín. Mañana iremos al mercado.',
      'The dog eats bread in the kitchen. The cat drinks milk in the garden. Tomorrow we will go to the market.',
      esEn,
    );
    expect(pairs).toHaveLength(2);
    expect(pairs[1].b).toMatch(/market/);
  });

  it('preserves verse line breaks', () => {
    const c = pairsToChapter(align('Primera línea\nSegunda línea\n\nOtro párrafo', ''), 'es', 'en', 'T');
    expect(c.paragraphs).toHaveLength(2);
    expect(c.paragraphs[0][1].es).toBe('\nSegunda línea');
  });

  it('scores matching pairs above mismatched ones', () => {
    const a = 'El niño compra pan y queso en el mercado.';
    expect(pairScore(a, 'The boy buys bread and cheese at the market.', esEn)).toBeGreaterThan(
      pairScore(a, 'Her sister drives an old car to the city.', esEn),
    );
  });

  it('splits chapters on headings', () => {
    expect(splitChapters('# Uno\nTexto.\nCapítulo 2\nMás texto.').map((c) => c.title)).toEqual(['Uno', 'Capítulo 2']);
  });
});

describe('pagination', () => {
  const ps = flatten(book('quixote'), 'es', 'en');
  it('covers every passage exactly once', () => {
    const pages = paginate(ps, 500);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0].start).toBe(0);
    expect(pages.at(-1)!.end).toBe(ps.length);
    pages.slice(1).forEach((p, i) => {
      expect(p.start).toBe(pages[i].end);
    });
    expect(pageOf(pages, pages[1].start)).toBe(1);
    expect(pageOf(pages, 9999)).toBe(pages.length - 1);
  });
  it('adapts to the screen and text size', () => {
    expect(pageBudget(390, 800, 20)).toBeLessThan(pageBudget(1300, 800, 20));
    expect(pageBudget(1300, 800, 28)).toBeLessThan(pageBudget(1300, 800, 18));
    expect(paginate([], 500)).toEqual([]);
  });
});
