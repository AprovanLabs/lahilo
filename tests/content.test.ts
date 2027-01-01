import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  audit,
  bookText,
  candidates,
  detectLang,
  draftLesson,
  explainLocally,
  focusWords,
  profile,
} from '../src/core/analyze';
import { flatten } from '../src/core/book';
import { Lexicon } from '../src/core/lexicon';
import { distractorPool } from '../src/core/quiz';
import { LEVELS } from '../src/core/types';
import { book, esEn, lexicons, library, makeBook } from './helpers';

describe('library', () => {
  it('has beginner stories in every language', () => {
    for (const l of ['es', 'en', 'fr'] as const)
      expect([...library.values()].filter((b) => b.level === 'A1' && b.langs.includes(l)).length).toBeGreaterThan(1);
  });

  for (const b of library.values()) {
    it(`${b.id} passes the audit in every direction`, () => {
      if (b.kind === 'classic') expect(b.source).toMatch(/^Public domain/);
      for (const from of b.langs) {
        const shard = JSON.parse(fs.readFileSync(`public/content/${b.id}.${from}.lex.json`, 'utf8'));
        expect(b.lesson?.focus[from]?.length).toBeGreaterThan(3);
        for (const q of b.lesson!.questions) {
          expect(q.q[from]).toBeTruthy();
          for (const o of q.options) expect(o[from]).toBeTruthy();
        }
        for (const to of b.langs) {
          if (to === from) continue;
          const lex = lexicons(from, to);
          const a = audit(b, lex);
          const serious = a.issues.filter((i) => i.severity !== 'info' && !i.title.includes('long sentence'));
          expect(serious, `${from}-${to}`).toEqual([]);
          expect(Math.abs(LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))).toBeLessThanOrEqual(1);
          const small = Lexicon.fromShard(from, to, shard);
          expect(profile(bookText(b, from), small, b.names).coverage).toBeGreaterThan(0.9);
          expect(distractorPool(small).length).toBeGreaterThan(40);
        }
      }
    });
  }
});

describe('analysis', () => {
  it('detects languages', () => {
    expect(detectLang(bookText(book('market'), 'fr'))).toBe('fr');
    expect(detectLang('hola')).toBeUndefined();
  });
  it('flags problems in imported text', () => {
    const b = makeBook([
      { es: '<b>El perro come pan en la casa de mi madre y bebe agua.</b>', en: 'The dog.' },
      { es: 'Otro.' },
    ]);
    const titles = audit(b, esEn).issues.map((i) => i.title);
    expect(titles).toEqual(
      expect.arrayContaining(['Very short text', 'Formatting leftovers', '1 passage without a match']),
    );
    const wrong = makeBook([{ es: bookText(book('market'), 'en'), en: bookText(book('market'), 'es') }]);
    expect(audit(wrong, esEn).issues.map((i) => i.title)).toContain('Language mismatch');
  });
  it('drafts a usable lesson without a model', () => {
    const b = { ...book('train'), lesson: undefined };
    const l = draftLesson(b, esEn);
    expect(l.focus.es).toHaveLength(6);
    expect(l.questions.length).toBeGreaterThan(0);
    expect(focusWords(b, esEn, 'B1')).toHaveLength(6);
    const top = candidates(b, esEn, 'B1')[0].lemma;
    expect(candidates(b, esEn, 'B1', { exclude: new Set([top]) }).some((c) => c.lemma === top)).toBe(false);
  });
  it('explains a passage locally', () => {
    const p = flatten(book('garden'), 'es', 'en')[0];
    const e = explainLocally(p.text, p.tr, esEn, 'A1');
    expect(e.summary).toBeTruthy();
    expect(e.points.length).toBeGreaterThan(0);
  });
});
