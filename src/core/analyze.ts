import { pairScore } from './align';
import { allPassages, type FlatPassage, flatten } from './book';
import { type Lexicon, looksLikeName, shortGloss } from './lexicon';
import type { Context } from './srs';
import { isCapitalized, rng, shuffle, splitSentences, tokenize, words } from './text';
import { type Book, LANG_NAMES, type Lang, LEVELS, type Lesson, type Level, type Note, type Question } from './types';

export const LEVEL_VOCAB: Record<Level, number> = { A1: 600, A2: 1200, B1: 2500, B2: 4500, C1: 8000 };

const MARKERS: Record<Lang, Set<string>> = {
  es: new Set('el la los las de que y en un una es por con para no se del al pero muy está'.split(' ')),
  en: new Set('the and of to is was in that it he she with for his her you not are they'.split(' ')),
  fr: new Set('le la les des et est un une que dans pas il elle pour qui sur avec du au ne'.split(' ')),
};

export function detectLang(text: string): Lang | undefined {
  const ws = words(text.slice(0, 4000));
  if (ws.length < 5) return undefined;
  const scores = (Object.keys(MARKERS) as Lang[])
    .map((l) => [l, ws.filter((w) => MARKERS[l].has(w)).length] as const)
    .sort((a, b) => b[1] - a[1]);
  return scores[0][1] >= 2 ? scores[0][0] : undefined;
}

export type Profile = {
  tokens: number;
  unique: number;
  avgSentence: number;
  coverage: number; // share of tokens found in the dictionary
  medianRank: number;
  rareShare: number;
  level: Level;
  score: number;
};

export function profile(text: string, lex: Lexicon, names: string[] = []): Profile {
  const toks = tokenize(text).filter((t) => t.word);
  const ranks: number[] = [];
  const uniq = new Set<string>();
  let found = 0;
  let counted = 0;
  for (const t of toks) {
    if (names.includes(t.text)) continue;
    const m = lex.resolve(t.norm);
    if (!m && isCapitalized(t.text)) continue;
    counted++;
    if (!m) {
      ranks.push(15000);
      continue;
    }
    found++;
    uniq.add(m);
    ranks.push(lex.rank(m) ?? 12000);
  }
  ranks.sort((a, b) => a - b);
  const sentences = text.split(/\n+/).flatMap(splitSentences);
  const avgSentence = toks.length / Math.max(1, sentences.length);
  const medianRank = ranks[Math.floor(ranks.length / 2)] ?? 0;
  const p85 = ranks[Math.floor(ranks.length * 0.85)] ?? 0;
  const rareShare = ranks.filter((r) => r > 3000).length / Math.max(1, ranks.length);
  // Very short samples overstate rarity, so pull them toward a typical value.
  const rare = (rareShare * ranks.length + 0.04 * 60) / (ranks.length + 60);
  // Calibrated against the hand-leveled library.
  const score =
    Math.max(0, Math.min(avgSentence, 30) - 5) / 4 + Math.max(0, Math.log2(Math.max(p85, 400) / 600)) * 0.4 + rare * 6;
  const level = LEVELS[[1.15, 1.65, 2.6, 5.6].filter((t) => score >= t).length];
  return {
    tokens: toks.length,
    unique: uniq.size,
    avgSentence,
    coverage: counted ? found / counted : 0,
    medianRank,
    rareShare,
    level,
    score,
  };
}

/** Share of running words a reader at this level probably knows. */
export function knownShare(text: string, lex: Lexicon, level: Level, known: Set<string>, names: string[] = []) {
  let total = 0;
  let ok = 0;
  const limit = LEVEL_VOCAB[level] * 1.5;
  for (const t of tokenize(text)) {
    if (!t.word || names.includes(t.text)) continue;
    const m = lex.resolve(t.norm);
    if (!m && isCapitalized(t.text)) continue;
    total++;
    if (m && (known.has(m) || (lex.rank(m) ?? 20000) <= limit || lex.senses(m)[0]?.pos === 'x')) ok++;
  }
  return total ? ok / total : 0;
}

export type Candidate = {
  lemma: string;
  gloss: string;
  pos: ReturnType<Lexicon['senses']>[number]['pos'];
  count: number;
  rank: number;
  context: Context;
  score: number;
};

export function contextOf(book: Book, p: FlatPassage, form: string, lang: Lang): Context {
  return { text: p.text.trim(), translation: p.tr, form, bookId: book.id, bookTitle: book.title[lang] };
}

/** Words worth learning from a text: frequent enough to matter, just beyond the reader. */
export function candidates(
  book: Book,
  lex: Lexicon,
  level: Level,
  opts: { chapter?: number; exclude?: Set<string> } = {},
): Candidate[] {
  const map = new Map<string, Candidate>();
  const target = LEVEL_VOCAB[level] * 0.8;
  for (const p of flatten(book, lex.from, lex.to, opts.chapter)) {
    const len = words(p.text).length;
    for (const t of tokenize(p.text)) {
      if (!t.word || book.names.includes(t.text)) continue;
      const m = lex.resolve(t.norm);
      if (!m || !lex.isContent(m) || opts.exclude?.has(m)) continue;
      const prev = map.get(m);
      if (prev) {
        prev.count++;
        if (words(prev.context.text).length < 4 && len >= 4) prev.context = contextOf(book, p, t.text, lex.from);
        continue;
      }
      const e = lex.lookup(t.norm, p.tr)!;
      if (looksLikeName(t.text, book.names, e)) continue;
      const s = e.senses[0];
      if (s.gloss.length > 40 || s.gloss.includes(':') || !lex.isStudyWord(m)) continue;
      map.set(m, {
        lemma: m,
        gloss: s.gloss,
        pos: s.pos,
        count: 1,
        rank: e.rank ?? 15000,
        context: contextOf(book, p, t.text, lex.from),
        score: 0,
      });
    }
  }
  for (const c of map.values()) {
    const dist = Math.abs(Math.log2(c.rank / target)) * (c.rank > target ? 1.5 : 0.8);
    const len = words(c.context.text).length;
    c.score =
      Math.min(c.count, 4) * 0.8 -
      dist +
      (c.pos === 'd' ? -0.8 : 0) +
      (len < 4 ? -1.5 : 0) +
      (c.lemma === c.gloss ? -2 : 0) +
      (/\(/.test(c.gloss) ? -1.5 : 0);
  }
  return [...map.values()].sort((a, b) => b.score - a.score);
}

/** Resolve a lesson's focus words to candidates with context from the book. */
export function focusWords(book: Book, lex: Lexicon, level: Level, n = 6, chapter?: number): Candidate[] {
  const all = candidates(book, lex, level, { chapter });
  const focus = book.lesson?.focus[lex.from] ?? [];
  const picked: Candidate[] = [];
  const passages = flatten(book, lex.from, lex.to, chapter);
  for (const f of focus) {
    const m = lex.lemma(f);
    const hit = all.find((c) => c.lemma === m);
    if (hit) {
      picked.push(hit);
      continue;
    }
    for (const p of passages) {
      const t = tokenize(p.text).find((t) => t.word && lex.lemma(t.norm) === m);
      const e = t && lex.lookup(t.norm, p.tr);
      if (t && e) {
        picked.push({
          lemma: m,
          gloss: e.senses[0].gloss,
          pos: e.senses[0].pos,
          count: 1,
          rank: e.rank ?? 15000,
          context: contextOf(book, p, t.text, lex.from),
          score: 0,
        });
        break;
      }
    }
  }
  for (const c of all) {
    if (picked.length >= n) break;
    if (!picked.some((p) => p.lemma === c.lemma)) picked.push(c);
  }
  return picked.slice(0, Math.max(n, chapter === undefined ? focus.length : 0));
}

// ---------- Audit ----------

export type Issue = { severity: 'error' | 'warn' | 'info'; title: string; detail: string; where?: string };
export type Audit = { score: number; level: Level; issues: Issue[]; stats: { label: string; value: string }[] };

const where = (p: FlatPassage, book: Book) =>
  `${book.chapters.length > 1 ? `Chapter ${p.chapter + 1}, p` : 'P'}aragraph ${p.para + 1}`;
const clip = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n).trim()}…` : s);

export function audit(book: Book, lex: Lexicon): Audit {
  const ps = flatten(book, lex.from, lex.to);
  const text = ps.map((p) => p.text).join('\n');
  const pr = profile(text, lex, book.names);
  const issues: Issue[] = [];
  const hasTr = book.langs.includes(lex.to);

  const detected = detectLang(text);
  if (detected && detected !== lex.from)
    issues.push({
      severity: 'error',
      title: 'Language mismatch',
      detail: `This reads like ${LANG_NAMES[detected]}, but it is marked as ${LANG_NAMES[lex.from]}.`,
    });
  if (pr.tokens < 40)
    issues.push({
      severity: 'warn',
      title: 'Very short text',
      detail: `${pr.tokens} words is too little for a useful quiz.`,
    });

  const gap = LEVELS.indexOf(pr.level) - LEVELS.indexOf(book.level);
  if (Math.abs(gap) >= 2)
    issues.push({
      severity: 'warn',
      title: 'Level may be off',
      detail: `Marked ${book.level}, but vocabulary and sentence length suggest ${pr.level}.`,
    });

  const longLimit = { A1: 22, A2: 30, B1: 40, B2: 55, C1: 80 }[book.level];
  const long = ps.filter((p) => splitSentences(p.text).some((s) => words(s).length > longLimit));
  if (long.length)
    issues.push({
      severity: book.level <= 'B1' ? 'warn' : 'info',
      title: `${long.length} long sentence${long.length > 1 ? 's' : ''} for ${book.level}`,
      detail: `Over ${longLimit} words: “${clip(long[0].text)}”`,
      where: where(long[0], book),
    });

  const missing = new Map<string, number>();
  for (const t of tokenize(text))
    if (t.word && !isCapitalized(t.text) && !lex.resolve(t.norm)) missing.set(t.norm, (missing.get(t.norm) ?? 0) + 1);
  if (missing.size)
    issues.push({
      severity: pr.coverage < 0.9 ? 'warn' : 'info',
      title: `${missing.size} word${missing.size > 1 ? 's' : ''} missing from the dictionary`,
      detail: [...missing.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([w]) => w)
        .join(', '),
    });

  const artifact = ps.find((p) => /<\/?[a-z]+[^>]*>|&[a-z]+;|\[\d+\]|\uFFFD|Ã.|_{2,}|\s{3,}/i.test(p.text.trim()));
  if (artifact)
    issues.push({
      severity: 'warn',
      title: 'Formatting leftovers',
      detail: `“${clip(artifact.text)}”`,
      where: where(artifact, book),
    });

  const seen = new Set<string>();
  for (const p of ps) {
    const k = p.text.trim();
    if (k.length > 30 && seen.has(k)) {
      issues.push({ severity: 'warn', title: 'Repeated passage', detail: `“${clip(k)}”`, where: where(p, book) });
      break;
    }
    seen.add(k);
  }

  const stats = [
    { label: 'Words', value: String(pr.tokens) },
    { label: 'Distinct words', value: String(pr.unique) },
    { label: 'Words per sentence', value: pr.avgSentence.toFixed(1) },
    { label: 'Dictionary coverage', value: `${Math.round(pr.coverage * 100)}%` },
  ];

  if (hasTr) {
    const la = ps.reduce((n, p) => n + p.text.length, 0);
    const lb = ps.reduce((n, p) => n + (p.tr?.length ?? 0), 0);
    const ratio = lb / Math.max(1, la);
    const untranslated = ps.filter((p) => !p.tr?.trim() || !p.text.trim());
    if (untranslated.length)
      issues.push({
        severity: 'error',
        title: `${untranslated.length} passage${untranslated.length > 1 ? 's' : ''} without a match`,
        detail: `“${clip(untranslated[0].text || untranslated[0].tr || '')}”`,
        where: where(untranslated[0], book),
      });
    const scored = ps.filter((p) => p.tr && p.text).map((p) => ({ p, s: pairScore(p.text, p.tr!, lex, ratio) }));
    const weak = scored.filter((x) => x.s < 0.4).sort((a, b) => a.s - b.s);
    if (weak.length)
      issues.push({
        severity: weak.length > ps.length * 0.2 ? 'warn' : 'info',
        title: `${weak.length} loosely aligned passage${weak.length > 1 ? 's' : ''}`,
        detail: `“${clip(weak[0].p.text, 70)}” ↔ “${clip(weak[0].p.tr!, 70)}”`,
        where: where(weak[0].p, book),
      });
    const avg = scored.reduce((n, x) => n + x.s, 0) / Math.max(1, scored.length);
    stats.push({ label: 'Alignment confidence', value: `${Math.round(avg * 100)}%` });
    const trLang = detectLang(ps.map((p) => p.tr ?? '').join(' '));
    if (trLang && trLang !== lex.to)
      issues.push({
        severity: 'error',
        title: 'Translation language mismatch',
        detail: `The translation reads like ${LANG_NAMES[trLang]}.`,
      });
  } else {
    issues.push({
      severity: 'info',
      title: `No ${LANG_NAMES[lex.to]} translation`,
      detail: 'Readers can still look up words. Add a translation to enable side-by-side reading.',
    });
  }

  const lemmas = new Set(words(text).map((w) => lex.lemma(w)));
  const absent = (book.lesson?.focus[lex.from] ?? []).filter((w) => !lemmas.has(lex.lemma(w)));
  if (absent.length) issues.push({ severity: 'warn', title: 'Focus words not in the text', detail: absent.join(', ') });
  if (!book.lesson?.questions.length)
    issues.push({
      severity: 'info',
      title: 'No comprehension questions',
      detail: 'The end-of-chapter check will use vocabulary only.',
    });

  const penalty = issues.reduce((n, i) => n + { error: 25, warn: 10, info: 2 }[i.severity], 0);
  return { score: Math.max(0, 100 - penalty), level: pr.level, issues, stats };
}

// ---------- Local lesson drafting ----------

const PATTERNS: Record<Lang, { re: RegExp; title: string; body: string }[]> = {
  es: [
    {
      re: /\b(est[áa]n?|estoy|estaba)\b/i,
      title: 'Ser and estar',
      body: 'Estar describes states and locations; ser describes what something is.',
    },
    {
      re: /\b\p{L}+(aba|aban|ía|ían)\b/u,
      title: 'The imperfect',
      body: 'Endings like -aba and -ía set the scene or describe habits in the past.',
    },
    {
      re: /\b\p{L}+(ó|aron|ieron)\b/u,
      title: 'The preterite',
      body: 'Endings like -ó, -aron and -ieron report finished actions.',
    },
    {
      re: /\bse \p{L}+/u,
      title: 'Reflexive se',
      body: 'Se often shows that the subject acts on itself, or makes a verb impersonal.',
    },
    {
      re: /\b\p{L}+(ando|iendo)\b/u,
      title: 'The gerund',
      body: 'The -ando/-iendo form describes an action in progress.',
    },
  ],
  fr: [
    {
      re: /\bne\b[^.!?]{0,25}\b(pas|jamais|plus|rien)\b|n'[^.!?]{0,25}\b(pas|jamais|plus|rien)\b/i,
      title: 'Negation',
      body: 'French wraps the verb in ne … pas. Swap pas for jamais (never) or rien (nothing).',
    },
    {
      re: /\b(a|ai|as|ont|avons|est|sont) \p{L}+(é|és|ée|i|u)\b/u,
      title: 'Passé composé',
      body: 'Avoir or être plus a past participle reports a completed action.',
    },
    {
      re: /\b\p{L}+(ait|aient)\b/u,
      title: 'The imperfect',
      body: 'Endings like -ait and -aient describe background and habits in the past.',
    },
    { re: /\b(du|de la|des) \p{L}+/u, title: 'Partitive articles', body: 'Du, de la and des often mean “some”.' },
  ],
  en: [
    { re: /\b\p{L}{3,}ed\b/u, title: 'Regular past', body: 'Most English verbs add -ed for the past.' },
    {
      re: /\b(is|are|was|were|am) \p{L}+ing\b/u,
      title: 'Continuous tenses',
      body: 'Be + -ing describes an action in progress.',
    },
    {
      re: /\b(has|have|had) \p{L}+(ed|en)\b/u,
      title: 'Perfect tenses',
      body: 'Have + past participle links an earlier action to a later moment.',
    },
    {
      re: /\b(will|would|could|should|must|can)\b/i,
      title: 'Modal verbs',
      body: 'Can, could, will, would, should and must are followed by the bare verb.',
    },
  ],
};

export function localNotes(text: string, lang: Lang): Note[] {
  const sentences = text.split('\n').flatMap(splitSentences);
  const out: Note[] = [];
  for (const p of PATTERNS[lang]) {
    const s = sentences.find((s) => p.re.test(s) && s.length < 140) ?? sentences.find((s) => p.re.test(s));
    if (s) out.push({ title: p.title, body: `${p.body} Example: “${clip(s, 120)}”` });
    if (out.length === 3) break;
  }
  return out;
}

/** Comprehension items that need no model: match a passage to its translation. */
export function localQuestions(book: Book, lex: Lexicon, n = 3): Question[] {
  const ps = flatten(book, lex.from, lex.to).filter((p) => p.tr && p.text.length > 20 && p.text.length < 160);
  if (ps.length < 3) return [];
  const rand = rng(book.id);
  const picks = Array.from({ length: Math.min(n, ps.length) }, (_, i) => ps[Math.floor(((i + 0.5) / n) * ps.length)]);
  return picks.map((p) => {
    const others = shuffle(
      ps.filter((o) => o !== p),
      rand,
    ).slice(0, 2);
    return {
      kind: 'match',
      q: { [lex.from]: p.text.trim() },
      options: [p, ...others].map((o) => ({ [lex.to]: o.tr! })),
    };
  });
}

export function draftLesson(book: Book, lex: Lexicon): Lesson {
  const text = flatten(book, lex.from)
    .map((p) => p.text)
    .join('\n');
  return {
    focus: {
      ...book.lesson?.focus,
      [lex.from]: candidates(book, lex, book.level)
        .slice(0, 6)
        .map((c) => c.lemma),
    },
    questions: localQuestions(book, lex),
    notes: { ...book.lesson?.notes, [lex.from]: localNotes(text, lex.from) },
  };
}

// ---------- Local passage explanation ----------

export type Explanation = { summary: string; points: { term: string; meaning: string }[] };

export function explainLocally(text: string, tr: string | undefined, lex: Lexicon, level: Level): Explanation {
  const limit = LEVEL_VOCAB[level] * 0.6;
  const seen = new Set<string>();
  const hard: { term: string; meaning: string; r: number }[] = [];
  const phrases: string[] = [];
  const toks = tokenize(text);
  toks.forEach((t, i) => {
    if (!t.word) return;
    const ph = lex.phraseAt(toks, i);
    if (ph && !seen.has(ph.lemma)) {
      seen.add(ph.lemma);
      phrases.push(`“${ph.lemma}” means “${ph.senses[0].gloss}”`);
    }
    const e = lex.lookup(t.norm, tr);
    if (!e || seen.has(e.lemma) || !lex.isContent(e.lemma) || looksLikeName(t.text, [], e)) return;
    seen.add(e.lemma);
    const r = e.rank ?? 15000;
    if (r >= limit)
      hard.push({
        term: e.lemma === t.norm ? t.norm : `${t.norm} (${e.lemma})`,
        meaning: shortGloss(e.senses[0].gloss),
        r,
      });
  });
  hard.sort((a, b) => b.r - a.r);
  const note = localNotes(text, lex.from)[0];
  const bits = [...phrases.slice(0, 2).map((p) => `${p}.`)];
  if (note) bits.push(`${note.title}: ${note.body.split(' Example:')[0]}`);
  if (!bits.length)
    bits.push(
      hard.length ? 'These are the least common words in the passage.' : 'Every word here is common for your level.',
    );
  return { summary: bits.join(' '), points: hard.slice(0, 5).map(({ term, meaning }) => ({ term, meaning })) };
}

export const bookText = (book: Book, lang: Lang) =>
  allPassages(book)
    .map((p) => p[lang] ?? '')
    .join('\n');
