import { Check, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NotFound, poolFor, useBook, useLexicon, useLibrary } from '../app/data';
import { ExerciseCard } from '../app/Exercise';
import { actions, store, useStore, useToast } from '../app/store';
import { Bar, ErrorState, Loading } from '../app/ui';
import { type Candidate, candidates, focusWords, localQuestions } from '../core/analyze';
import { titleOf } from '../core/book';
import type { Lexicon } from '../core/lexicon';
import { myWords, recommend } from '../core/plan';
import { buildExercise, type Exercise } from '../core/quiz';
import { type Grade, wordKey } from '../core/srs';
import { progressKey } from '../core/state';
import { rng, shuffle } from '../core/text';
import type { Book, Lang, Question } from '../core/types';

export function CheckScreen({ id, chapter }: { id: string; chapter: number }) {
  const { settings } = useStore();
  const res = useBook(id);
  const { lex, error, retry } = useLexicon(settings.learn, settings.know, res.data);
  if (res.error instanceof NotFound)
    return <ErrorState title="Book not found" detail="It may have been removed from this device." />;
  if (res.error || error) return <ErrorState title="Couldn’t load this check" retry={error ? retry : res.retry} />;
  if (!res.data || !lex) return <Loading />;
  if (!res.data.chapters[chapter] || !res.data.langs.includes(settings.learn))
    return <ErrorState title="Chapter not found" />;
  return <ChapterCheck key={`${id}:${chapter}`} book={res.data} lex={lex} chapter={chapter} />;
}

type Step =
  | { kind: 'vocab'; ex: Exercise; c: Candidate }
  | { kind: 'q'; q: Question; options: { text: string; right: boolean }[] };

function questionText(q: Question, lang: Lang, to: Lang) {
  return q.q[lang] ?? q.q[to];
}

function buildSteps(book: Book, lex: Lexicon, chapter: number): Step[] {
  const s = store.state;
  const { learn, know, level } = s.settings;
  const last = chapter === book.chapters.length - 1;
  const seed = `${book.id}:${chapter}:${Date.now()}`;
  const rand = rng(seed);
  const all = candidates(book, lex, level, { chapter });
  const mine = new Map(myWords(s).map((w) => [w.lemma, w]));
  const looked = new Set(s.progress[progressKey(book.id, learn)]?.lookedUp ?? []);
  const focus = focusWords(book, lex, level, 6, chapter);
  const ordered = [
    ...all.filter((c) => mine.has(c.lemma) && mine.get(c.lemma)!.stage < 4),
    ...all.filter((c) => looked.has(c.lemma)),
    ...focus,
    ...all,
  ];
  const picked: Candidate[] = [];
  for (const c of ordered) {
    if (picked.length === 4) break;
    if (!picked.some((p) => p.lemma === c.lemma) && (mine.get(c.lemma)?.stage ?? 0) < 4) picked.push(c);
  }
  const pool = poolFor(lex);
  const steps: Step[] = picked.map((c, i) => {
    const w = mine.get(c.lemma);
    const ex = buildExercise(
      {
        id: c.lemma,
        lemma: c.lemma,
        gloss: w?.gloss ?? c.gloss,
        pos: c.pos,
        stage: w ? Math.min(2, w.stage) : i === 3 ? 1 : 0,
        context: c.context,
      },
      pool,
      seed,
      { index: i },
    );
    return { kind: 'vocab', ex, c };
  });
  let qs = (book.lesson?.questions ?? []).filter(
    (q) => questionText(q, learn, know) && q.options.every((o) => o[learn] ?? o[know]),
  );
  if (!qs.length) qs = localQuestions({ ...book, chapters: [book.chapters[chapter]] }, lex, 2);
  else if (!last) qs = [];
  for (const q of qs) {
    const options = shuffle(
      q.options.map((o, i) => ({ text: (q.kind === 'match' ? o[know] : (o[learn] ?? o[know])) ?? '', right: i === 0 })),
      rand,
    );
    steps.push({ kind: 'q', q, options });
  }
  return steps;
}

function ChapterCheck({ book, lex, chapter }: { book: Book; lex: Lexicon; chapter: number }) {
  const state = useStore();
  const { learn, know } = state.settings;
  const [steps] = useState(() => buildSteps(book, lex, chapter));
  const [i, setI] = useState(-1);
  const [results, setResults] = useState<boolean[]>([]);
  const [missed, setMissed] = useState<Candidate[]>([]);
  const last = chapter === book.chapters.length - 1;
  const title = titleOf(book.chapters[chapter].title, learn);

  const complete = (res: boolean[]) => {
    const score = res.length ? res.filter(Boolean).length / res.length : undefined;
    actions.progress(book.id, learn, (p) => {
      const done = [...new Set([...p.done, chapter])];
      return {
        done,
        chapter: last ? chapter : chapter + 1,
        passage: 0,
        finished: last || done.length >= book.chapters.length ? Date.now() : p.finished,
        score: score === undefined ? p.score : p.score === undefined ? score : (p.score + score) / 2,
      };
    });
    setI(steps.length);
  };

  const next = (ok: boolean, c?: Candidate, g?: Grade) => {
    const res = [...results, ok];
    setResults(res);
    if (c) {
      const key = wordKey(learn, know, c.lemma);
      if (store.state.words[key]) actions.grade(key, g ?? (ok ? 'good' : 'again'), 6);
      else {
        actions.log({ seconds: 6 });
        if (!ok) setMissed((m) => [...m, c]);
      }
    }
    if (i + 1 >= steps.length) complete(res);
    else setI(i + 1);
  };

  if (i >= steps.length || !steps.length)
    return (
      <Summary
        book={book}
        chapter={chapter}
        results={results}
        missed={missed}
        onEnter={steps.length ? undefined : () => complete([])}
      />
    );

  if (i < 0)
    return (
      <main className="narrow center-page">
        <p className="eyebrow">
          Chapter {chapter + 1} of {book.chapters.length} finished
        </p>
        <h1 lang={learn}>{title}</h1>
        <p className="lead">Take a {steps.length}-question check while it’s fresh. It takes about a minute.</p>
        <div className="row center wrap">
          <button type="button" className="btn primary big" onClick={() => setI(0)}>
            Start check
          </button>
          <button type="button" className="btn ghost big" onClick={() => complete([])}>
            Skip
          </button>
        </div>
      </main>
    );

  const step = steps[i];
  return (
    <main className="narrow quiz-page">
      <div className="row quiz-top">
        <button type="button" className="icon-btn" aria-label="End check" onClick={() => complete(results)}>
          <X size={20} />
        </button>
        <Bar value={i / steps.length} label="Check progress" />
        <span className="muted">
          {i + 1}/{steps.length}
        </span>
      </div>
      {step.kind === 'vocab' ? (
        <ExerciseCard key={i} ex={step.ex} lang={learn} to={know} onDone={(g) => next(g !== 'again', step.c, g)} />
      ) : (
        <QuestionCard key={i} step={step} lang={learn} to={know} onDone={(ok) => next(ok)} />
      )}
    </main>
  );
}

function QuestionCard({
  step,
  lang,
  to,
  onDone,
}: {
  step: Extract<Step, { kind: 'q' }>;
  lang: Lang;
  to: Lang;
  onDone: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<number>();
  const [help, setHelp] = useState(false);
  const { q } = step;
  const match = q.kind === 'match';
  const done = picked !== undefined;
  const ok = done && step.options[picked].right;
  return (
    <div className="exercise">
      <p className="eyebrow">{match ? 'Which translation matches?' : 'Comprehension'}</p>
      <p className="question" lang={q.q[lang] ? lang : to}>
        {questionText(q, lang, to)}
      </p>
      {!match &&
        q.q[lang] &&
        q.q[to] &&
        (help || done ? (
          <p className="sentence-tr">{q.q[to]}</p>
        ) : (
          <button type="button" className="link" onClick={() => setHelp(true)}>
            Show in translation
          </button>
        ))}
      <div className="options one">
        {step.options.map((o, k) => {
          const cls = done ? (o.right ? 'right' : k === picked ? 'wrong' : 'dim') : '';
          return (
            <button
              type="button"
              key={k}
              className={`option ${cls}`}
              disabled={done}
              onClick={() => setPicked(k)}
              lang={match ? to : lang}
            >
              <span>{o.text}</span>
              {cls === 'right' && <Check size={18} />}
              {cls === 'wrong' && <X size={18} />}
            </button>
          );
        })}
      </div>
      {done && (
        <div className={`feedback ${ok ? 'exact' : 'wrong'}`} role="status">
          <div>
            <strong>{ok ? 'Correct' : 'Not quite'}</strong>
          </div>
          <button type="button" className="btn primary" autoFocus onClick={() => onDone(ok)}>
            Continue
          </button>
        </div>
      )}
    </div>
  );
}

function Summary({
  book,
  chapter,
  results,
  missed,
  onEnter,
}: {
  book: Book;
  chapter: number;
  results: boolean[];
  missed: Candidate[];
  onEnter?: () => void;
}) {
  const state = useStore();
  const { learn, know } = state.settings;
  const { books } = useLibrary();
  const toast = useToast();
  // biome-ignore lint/correctness/useExhaustiveDependencies: record completion once
  useEffect(() => {
    onEnter?.();
  }, []);
  const last = chapter === book.chapters.length - 1;
  const right = results.filter(Boolean).length;
  const rec = useMemo(
    () =>
      recommend(
        books.filter((b) => b.id !== book.id),
        state,
      )[0],
    [books, book.id, state],
  );
  const unsaved = missed.filter((c) => !state.words[wordKey(learn, know, c.lemma)]);
  const notes = last ? (book.lesson?.notes[learn] ?? []) : [];
  return (
    <main className="narrow summary">
      <p className="eyebrow">{last ? 'Book finished' : `Chapter ${chapter + 1} complete`}</p>
      <h1>{results.length ? `${right} of ${results.length} correct` : 'Nice reading'}</h1>
      <p className="lead">
        {!results.length
          ? 'Your progress is saved.'
          : right === results.length
            ? 'Everything stuck. Keep going.'
            : right / results.length >= 0.6
              ? 'Solid work. A quick look at what you missed will lock it in.'
              : 'This one was tough. Saving the words you missed and rereading later will help.'}
      </p>

      {missed.length > 0 && (
        <section className="panel">
          <div className="row between wrap">
            <h2>Words to keep</h2>
            <button
              type="button"
              className="btn primary"
              disabled={!unsaved.length}
              onClick={() => {
                actions.saveMany(
                  unsaved.map((c) => ({
                    lang: learn,
                    to: know,
                    lemma: c.lemma,
                    gloss: c.gloss,
                    pos: c.pos,
                    context: c.context,
                  })),
                );
                toast(`Saved ${unsaved.length} word${unsaved.length > 1 ? 's' : ''} for review`);
              }}
            >
              {unsaved.length ? 'Save for review' : 'Saved'}
            </button>
          </div>
          <ul className="plain-list">
            {missed.map((c) => (
              <li key={c.lemma}>
                <b lang={learn}>{c.lemma}</b> <span className="muted">{c.gloss}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {notes.length > 0 && (
        <section className="panel">
          <h2>What you just read</h2>
          {notes.map((n) => (
            <div key={n.title} className="note">
              <h3>{n.title}</h3>
              <p>{n.body}</p>
            </div>
          ))}
        </section>
      )}

      <div className="row wrap">
        {!last ? (
          <a className="btn primary big" href={`#/read/${encodeURIComponent(book.id)}?c=${chapter + 1}`}>
            Next chapter
          </a>
        ) : (
          rec && (
            <a className="btn primary big" href={`#/book/${encodeURIComponent(rec.book.id)}`}>
              Up next: {titleOf(rec.book.title, learn)}
            </a>
          )
        )}
        <a className="btn big" href="#/">
          Library
        </a>
      </div>
    </main>
  );
}
