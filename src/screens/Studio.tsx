import {
  AlertTriangle,
  ArrowLeft,
  CircleAlert,
  Download,
  Info,
  Languages,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { askAi, loadLexicon, useAi, useBook, useLexicon, useLibrary } from '../app/data';
import { canTranslate, download, translateOnDevice } from '../app/device';
import { go, store, useStore, useToast } from '../app/store';
import { Empty, ErrorState, Field, LevelTag, Loading, Modal, OriginTag } from '../app/ui';
import { type AiTasks, type ImportTask, importExcerpt } from '../core/ai';
import { align, type Pair, pairScore, pairsToChapter, splitChapters } from '../core/align';
import { type Audit, audit, bookText, detectLang, draftLesson, type Issue, profile } from '../core/analyze';
import { countWords, flatten, titleOf } from '../core/book';
import type { Lexicon } from '../core/lexicon';
import { parseBook } from '../core/state';
import {
  type Book,
  type Chapter,
  LANG_NAMES,
  LANGS,
  type Lang,
  LEVEL_NAMES,
  LEVELS,
  type Lesson,
  type Level,
  type Origin,
  type Question,
} from '../core/types';

const MAX_CHARS = 60_000;

const SAMPLE: Record<Lang, string> = {
  es: 'Cada mañana, Elena abre la pequeña tienda de la esquina.\n\nPrimero enciende la luz y prepara café. Después pone los libros nuevos en la mesa.\n\nHoy entra un niño con un perro pequeño. Busca un libro para su hermana. Elena le enseña un libro azul.',
  en: 'Every morning, Elena opens the little shop on the corner.\n\nFirst she turns on the light and makes coffee. Then she puts the new books on the table.\n\nToday a boy comes in with a small dog. He is looking for a book for his sister. Elena shows him a blue book.',
  fr: 'Chaque matin, Elena ouvre la petite boutique du coin.\n\nD’abord, elle allume la lumière et prépare du café. Ensuite, elle met les nouveaux livres sur la table.\n\nAujourd’hui, un garçon entre avec un petit chien. Il cherche un livre pour sa sœur. Elena lui montre un livre bleu.',
};

export function StudioScreen({ id }: { id?: string }) {
  if (id === 'new') return <ImportPage />;
  if (id) return <Workbench id={id} />;
  return <StudioHome />;
}

function saveImport(b: Book) {
  store.set((s) => ({
    ...s,
    imports: s.imports.some((x) => x.id === b.id) ? s.imports.map((x) => (x.id === b.id ? b : x)) : [b, ...s.imports],
  }));
}

function StudioHome() {
  const state = useStore();
  const { learn } = state.settings;
  const { books } = useLibrary();
  const toast = useToast();
  const ai = useAi();
  const openPack = async (f?: File) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const b = data?.format === 'lahilo-pack' ? parseBook(data.book) : undefined;
      if (!b) throw new Error();
      const id = b.id.startsWith('u-') ? b.id : `u-${Date.now().toString(36)}`;
      saveImport({ ...b, id });
      toast(`Added “${titleOf(b.title, learn)}”`);
      go(b.langs.includes(learn) ? `/book/${encodeURIComponent(id)}` : `/studio/${encodeURIComponent(id)}`);
    } catch {
      toast('That file isn’t a Lahilo reading pack.');
    }
  };
  const row = (b: (typeof books)[number]) => (
    <li key={b.id}>
      <a href={`#/studio/${encodeURIComponent(b.id)}`}>
        <LevelTag level={b.level} />
        <span className="grow">
          <strong>{titleOf(b.title, learn)}</strong>
          <small className="muted">
            {b.langs.map((l) => l.toUpperCase()).join(' · ')} · {b.words[learn] ?? Object.values(b.words)[0]} words
            {b.assignment ? ' · Assignment' : ''}
            {state.lessons[b.id] ? ' · Edited lesson' : ''}
          </small>
        </span>
        <span className="muted">Open</span>
      </a>
    </li>
  );
  return (
    <main className="container mid stack loose">
      <div className="page-h">
        <div>
          <h1>Studio</h1>
          <p className="muted">
            Bring your own texts, check their quality, and prepare lessons.{' '}
            {ai.status.imports
              ? 'Your texts stay on this device unless you choose to send one to AI.'
              : 'Everything stays on this device.'}
          </p>
        </div>
      </div>
      <div className="row wrap">
        <a className="btn primary big" href="#/studio/new">
          <Plus size={18} /> Import a text
        </a>
        <label className="btn big file">
          <Upload size={18} /> Open a reading pack
          <input type="file" accept=".json,application/json" onChange={(e) => openPack(e.target.files?.[0])} />
        </label>
      </div>
      <section>
        <h2>Your texts</h2>
        {state.imports.length ? (
          <ul className="studio-list">{state.imports.map(row)}</ul>
        ) : (
          <Empty title="No imported texts">
            Paste an article, a story, or a class reading to turn it into a lesson.
          </Empty>
        )}
      </section>
      <section>
        <h2>Library</h2>
        <ul className="studio-list">{books.filter((b) => b.kind !== 'import' && b.langs.includes(learn)).map(row)}</ul>
      </section>
    </main>
  );
}

function ImportPage() {
  const { settings } = useStore();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [from, setFrom] = useState<Lang>(settings.learn);
  const [to, setTo] = useState<Lang>(settings.know);
  const [text, setText] = useState('');
  const [tr, setTr] = useState('');
  const [draft, setDraft] = useState<{
    chapters: { title: string; pairs: Pair[] }[];
    level: Level;
    machine: boolean;
  }>();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [device, setDevice] = useState(false);
  useEffect(() => {
    canTranslate(from, to).then(setDevice);
  }, [from, to]);

  const detected = useMemo(() => detectLang(text), [text]);

  const readFile = async (f: File | undefined, set: (s: string) => void, isMain: boolean) => {
    if (!f) return;
    if (f.size > 500_000) return setErr('That file is too large. Import up to about 10,000 words at a time.');
    set(await f.text());
    if (isMain && !title) setTitle(f.name.replace(/\.[^.]+$/, ''));
  };

  const prepare = async (machine = false) => {
    setErr('');
    if (text.trim().split(/\s+/).length < 10) return setErr('Add at least a couple of sentences (10 words or more).');
    if (text.length > MAX_CHARS || tr.length > MAX_CHARS)
      return setErr('That text is too long. Import up to about 10,000 words at a time.');
    setBusy('Preparing…');
    try {
      const lex = await loadLexicon(from, to);
      const src = splitChapters(text);
      const dst = tr.trim() ? splitChapters(tr) : [];
      let groups = src.map((c, i) => ({ title: c.title || `Part ${i + 1}`, a: c.body, b: dst[i]?.body ?? '' }));
      if (dst.length && dst.length !== src.length)
        groups = [
          {
            title: src[0].title || 'Part 1',
            a: src.map((c) => c.body).join('\n\n'),
            b: dst.map((c) => c.body).join('\n\n'),
          },
        ];
      const chapters = groups.map((g) => ({ title: g.title, pairs: align(g.a, machine ? '' : g.b, lex) }));
      if (machine) {
        const all = chapters.flatMap((c) => c.pairs);
        const out = await translateOnDevice(
          all.map((p) => p.a),
          from,
          to,
          (n) => setBusy(`Translating ${n} of ${all.length}…`),
        );
        all.forEach((p, i) => {
          p.b = out[i];
          p.score = pairScore(p.a, p.b, lex);
        });
      }
      setDraft({ chapters, level: profile(text, lex).level, machine });
      window.scrollTo(0, 0);
    } catch (e) {
      setErr(
        machine
          ? 'On-device translation failed. You can paste a translation or continue without one.'
          : `Couldn’t prepare the text. ${(e as Error).message}`,
      );
    } finally {
      setBusy('');
    }
  };

  const commit = async () => {
    if (!draft) return;
    const lex = await loadLexicon(from, to);
    const hasTr = draft.chapters.some((c) => c.pairs.some((p) => p.b.trim()));
    const chapters: Chapter[] = draft.chapters.map((c) => pairsToChapter(c.pairs, from, to, c.title));
    const langs = hasTr ? [from, to] : [from];
    const name = title.trim() || `${text.trim().split(/\s+/).slice(0, 5).join(' ')}…`;
    const book: Book = {
      id: `u-${Date.now().toString(36)}`,
      kind: 'import',
      level: draft.level,
      cover: 'plain',
      author: author.trim() || 'Imported',
      langs,
      title: { [from]: name },
      blurb: '',
      source: draft.machine ? 'Imported text with on-device machine translation.' : 'Imported text.',
      names: [],
      words: countWords({ chapters, langs }),
      chapterCount: chapters.length,
      chapters,
    };
    book.lesson = draftLesson(book, lex);
    saveImport(book);
    toast('Text added to your library');
    go(`/studio/${book.id}`);
  };

  if (draft) {
    const hasTr = draft.chapters.some((c) => c.pairs.some((p) => p.b));
    const edit = (ci: number, pi: number, patch: Partial<Pair>) =>
      setDraft({
        ...draft,
        chapters: draft.chapters.map((c, i) =>
          i === ci ? { ...c, pairs: c.pairs.map((p, j) => (j === pi ? { ...p, ...patch } : p)) } : c,
        ),
      });
    const merge = (ci: number, pi: number) =>
      setDraft({
        ...draft,
        chapters: draft.chapters.map((c, i) => {
          if (i !== ci) return c;
          const [x, y] = [c.pairs[pi], c.pairs[pi + 1]];
          const m = { ...x, a: `${x.a} ${y.a}`.trim(), b: `${x.b} ${y.b}`.trim(), score: 1 };
          return { ...c, pairs: [...c.pairs.slice(0, pi), m, ...c.pairs.slice(pi + 2)] };
        }),
      });
    return (
      <main className="container mid stack loose">
        <button type="button" className="link" onClick={() => setDraft(undefined)}>
          <ArrowLeft size={16} /> Edit text
        </button>
        <h1>Review import</h1>
        <Field label="Level (estimated from the text)" className="narrow-f">
          <LevelSelect value={draft.level} onChange={(level) => setDraft({ ...draft, level })} />
        </Field>
        {hasTr && <p className="muted">Check that each pair says the same thing. Highlighted rows look uncertain.</p>}
        {draft.chapters.map((c, ci) => (
          <section key={ci} className="stack">
            {draft.chapters.length > 1 && <h2>{c.title}</h2>}
            <ol className="pairs">
              {c.pairs.map((p, pi) => (
                <li key={pi} className={hasTr && p.score < 0.45 ? 'weak' : ''}>
                  <textarea
                    aria-label={`Passage ${pi + 1}`}
                    lang={from}
                    value={p.a}
                    rows={Math.max(2, Math.ceil(p.a.length / 50))}
                    onChange={(e) => edit(ci, pi, { a: e.target.value })}
                  />
                  {hasTr && (
                    <textarea
                      aria-label={`Translation ${pi + 1}`}
                      lang={to}
                      value={p.b}
                      rows={Math.max(2, Math.ceil(p.b.length / 50))}
                      onChange={(e) => edit(ci, pi, { b: e.target.value, score: 1 })}
                    />
                  )}
                  {pi < c.pairs.length - 1 && (
                    <button type="button" className="link" onClick={() => merge(ci, pi)}>
                      Join with next
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
        <div className="sticky-actions">
          <button type="button" className="btn primary big" onClick={commit}>
            Add to library
          </button>
        </div>
      </main>
    );
  }

  const langSelect = (v: Lang, set: (l: Lang) => void, other: Lang, setOther: (l: Lang) => void) => (
    <select
      value={v}
      onChange={(e) => {
        const l = e.target.value as Lang;
        if (l === other) setOther(v);
        set(l);
      }}
    >
      {LANGS.map((l) => (
        <option key={l} value={l}>
          {LANG_NAMES[l]}
        </option>
      ))}
    </select>
  );

  return (
    <main className="container mid stack loose">
      <a className="link" href="#/studio">
        <ArrowLeft size={16} /> Studio
      </a>
      <div className="page-h">
        <h1>Import a text</h1>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setTitle({ es: 'La tienda de Elena', en: 'Elena’s Shop', fr: 'La boutique d’Elena' }[from]);
            setText(SAMPLE[from]);
            setTr(SAMPLE[to]);
          }}
        >
          Fill with a sample
        </button>
      </div>
      <div className="form-grid">
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
        </label>
        <label className="field">
          <span>Author (optional)</span>
          <input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={80} />
        </label>
        <Field label="Language to learn">{langSelect(from, setFrom, to, setTo)}</Field>
        <Field label="Translation language">{langSelect(to, setTo, from, setFrom)}</Field>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="src">{LANG_NAMES[from]} text</label>
          <textarea
            id="src"
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            lang={from}
            placeholder="Paste text here. Blank lines separate paragraphs. Start a line with # to begin a chapter."
          />
          <label className="link file">
            <Upload size={14} /> Choose a .txt file
            <input
              type="file"
              accept=".txt,.md,text/plain"
              onChange={(e) => readFile(e.target.files?.[0], setText, true)}
            />
          </label>
          {detected && detected !== from && (
            <p className="warn-t">
              This looks like {LANG_NAMES[detected]}.{' '}
              <button
                type="button"
                className="link"
                onClick={() => {
                  if (detected === to) setTo(from);
                  setFrom(detected);
                }}
              >
                Switch
              </button>
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="dst">{LANG_NAMES[to]} translation (optional)</label>
          <textarea
            id="dst"
            rows={12}
            value={tr}
            onChange={(e) => setTr(e.target.value)}
            lang={to}
            placeholder="Paste a translation and it will be matched sentence by sentence."
          />
          <label className="link file">
            <Upload size={14} /> Choose a .txt file
            <input
              type="file"
              accept=".txt,.md,text/plain"
              onChange={(e) => readFile(e.target.files?.[0], setTr, false)}
            />
          </label>
        </div>
      </div>
      {err && (
        <p className="banner error" role="alert">
          {err}
        </p>
      )}
      <div className="row wrap">
        <button type="button" className="btn primary big" disabled={!!busy} onClick={() => prepare()}>
          {busy || 'Continue'}
        </button>
        {device && !tr.trim() && (
          <button type="button" className="btn big" disabled={!!busy} onClick={() => prepare(true)}>
            <Languages size={18} /> Translate on this device
          </button>
        )}
      </div>
      {!device && (
        <p className="muted small">
          Automatic on-device translation needs a browser with built-in translation, such as recent desktop Chrome.
        </p>
      )}
    </main>
  );
}

function LevelSelect({ value, onChange }: { value: Level; onChange: (l: Level) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as Level)}>
      {LEVELS.map((l) => (
        <option key={l} value={l}>
          {l} · {LEVEL_NAMES[l]}
        </option>
      ))}
    </select>
  );
}

function Workbench({ id }: { id: string }) {
  const { settings } = useStore();
  const res = useBook(id);
  const book = res.data;
  const from =
    book && (book.kind === 'import' || !book.langs.includes(settings.learn)) ? book.langs[0] : settings.learn;
  let to: Lang = settings.know !== from ? settings.know : settings.learn;
  if (book && !book.langs.includes(to)) to = book.langs.find((l) => l !== from) ?? to;
  const { lex, error, retry } = useLexicon(from, to);
  if (res.error) return <ErrorState title="Text not found" />;
  if (error) return <ErrorState title="Couldn’t load the dictionary" retry={retry} />;
  if (!book || !lex) return <Loading />;
  return <Bench key={id} book={book} lex={lex} />;
}

const ICON = { error: CircleAlert, warn: AlertTriangle, info: Info };

function Issues({ issues }: { issues: Issue[] }) {
  if (!issues.length) return <p className="ok-t">No problems found.</p>;
  return (
    <ul className="issues">
      {issues.map((i, k) => {
        const I = ICON[i.severity];
        return (
          <li key={k} className={i.severity}>
            <I size={18} aria-label={i.severity} />
            <div>
              <strong>{i.title}</strong> {i.where && <small className="muted">· {i.where}</small>}
              <p>{i.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Bench({ book, lex }: { book: Book; lex: Lexicon }) {
  const state = useStore();
  const toast = useToast();
  const ai = useAi(book);
  const { from, to } = lex;
  const own = book.kind === 'import';
  const report: Audit = useMemo(() => audit(book, lex), [book, lex]);
  const [deep, setDeep] = useState<{ out: Pick<Audit, 'level' | 'issues'>; origin: Origin }>();
  const [busy, setBusy] = useState('');
  const [draft, setDraft] = useState<{ lesson: Lesson; origin: Origin }>();
  const [confirm, setConfirm] = useState(false);
  const [asg, setAsg] = useState(book.assignment ?? { note: '', due: '', by: '' });

  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const [asking, setAsking] = useState<ImportTask>();
  const excerpt = useMemo(() => (asking ? importExcerpt(book, from, to, asking) : undefined), [asking, book, from, to]);
  const aiOn = ai.enabled || ai.imports;
  const request = <T extends ImportTask>(task: T, input: AiTasks[T]['in']) =>
    own
      ? askAi<T>({
          task,
          from,
          to,
          consent: true,
          input: importExcerpt(book, from, to, task).input as AiTasks[T]['in'],
        })
      : askAi<T>({ task, from, to, bookId: book.id, input });

  const deepAudit = () =>
    run('audit', async () => {
      const passages = flatten(book, from, to)
        .slice(0, 80)
        .map((p) => ({ a: p.text, b: p.tr }));
      const r = await request('audit', { passages, level: book.level });
      setDeep({ out: r.output, origin: r.origin });
    });

  const aiDraft = () =>
    run('lesson', async () => {
      const r = await request('lesson', {
        text: bookText(book, from).slice(0, 8000),
        translation: bookText(book, to).trim().slice(0, 8000) || undefined,
        level: book.level,
      });
      const o = r.output;
      setDraft({
        origin: r.origin,
        lesson: {
          focus: { ...book.lesson?.focus, ...o.focus },
          notes: { ...book.lesson?.notes, ...o.notes },
          questions: o.questions,
        },
      });
    });

  const start = (task: ImportTask) => {
    if (own) setAsking(task);
    else if (task === 'audit') deepAudit();
    else aiDraft();
  };
  const send = () => {
    const task = asking;
    setAsking(undefined);
    if (task === 'audit') deepAudit();
    if (task === 'lesson') aiDraft();
  };

  const approve = () => {
    if (!draft) return;
    const filled = (o: Record<string, string | undefined>) => Object.values(o).some((v) => v?.trim());
    const clean: Lesson = {
      ...draft.lesson,
      questions: draft.lesson.questions
        .map((q) => ({ ...q, options: q.options.filter((o, i) => i === 0 || filled(o)) }))
        .filter((q) => filled(q.q) && q.options.length >= 2 && filled(q.options[0])),
      notes: {
        ...draft.lesson.notes,
        [from]: (draft.lesson.notes[from] ?? []).filter((n) => n.title.trim() && n.body.trim()),
      },
    };
    if (own) saveImport({ ...book, lesson: clean });
    else store.set((s) => ({ ...s, lessons: { ...s.lessons, [book.id]: clean } }));
    setDraft(undefined);
    toast('Lesson approved');
  };

  const lesson = draft?.lesson ?? book.lesson;
  const setL = (l: Lesson) => setDraft({ lesson: l, origin: draft?.origin ?? 'local' });

  return (
    <main className="container mid stack loose">
      <a className="link" href="#/studio">
        <ArrowLeft size={16} /> Studio
      </a>
      <div className="page-h">
        <div>
          <h1>{titleOf(book.title, from)}</h1>
          <p className="muted">
            {LANG_NAMES[from]} → {LANG_NAMES[to]}
          </p>
        </div>
        {book.langs.includes(state.settings.learn) && (
          <a className="btn primary" href={`#/read/${encodeURIComponent(book.id)}`}>
            Read
          </a>
        )}
      </div>

      <section className="panel stack">
        <div className="row between wrap">
          <h2>Quality check</h2>
          <span className={`score ${report.score >= 85 ? 'good' : report.score >= 60 ? 'ok' : 'bad'}`}>
            {report.score}/100
          </span>
        </div>
        <dl className="stats small-stats">
          <div>
            <dt>Estimated level</dt>
            <dd>{report.level}</dd>
          </div>
          {report.stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
        {own && (
          <Field label="Level" className="narrow-f">
            <LevelSelect value={book.level} onChange={(level) => saveImport({ ...book, level })} />
          </Field>
        )}
        <Issues issues={report.issues} />
        {deep ? (
          <div className="stack sub-block">
            <div className="row">
              <h3>In-depth review</h3>
              <OriginTag origin={deep.origin} />
              <LevelTag level={deep.out.level} />
            </div>
            <Issues issues={deep.out.issues} />
          </div>
        ) : (
          aiOn && (
            <div>
              <button type="button" className="btn" disabled={!!busy} onClick={() => start('audit')}>
                <Sparkles size={16} /> {busy === 'audit' ? 'Reviewing…' : 'Run in-depth review'}
              </button>
            </div>
          )
        )}
      </section>

      <section className="panel stack">
        <div className="row between wrap">
          <h2>Lesson</h2>
          {draft ? (
            <span className="row tight">
              <span className="tag tag-warn">Draft, needs approval</span> <OriginTag origin={draft.origin} />
            </span>
          ) : (
            lesson && <span className="tag tag-know">Live</span>
          )}
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="btn"
            disabled={!!busy}
            onClick={() => setDraft({ lesson: draftLesson(book, lex), origin: 'local' })}
          >
            Quick draft
          </button>
          {aiOn && (
            <button type="button" className="btn" disabled={!!busy} onClick={() => start('lesson')}>
              <Sparkles size={16} /> {busy === 'lesson' ? 'Drafting…' : 'Draft with AI'}
            </button>
          )}
          {!draft && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setL(lesson ?? { focus: {}, questions: [], notes: {} })}
            >
              {lesson ? 'Edit' : 'Write my own'}
            </button>
          )}
          {!own && state.lessons[book.id] && !draft && (
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                store.set((s) => {
                  const { [book.id]: _, ...lessons } = s.lessons;
                  return { ...s, lessons };
                })
              }
            >
              Restore original
            </button>
          )}
        </div>
        {!aiOn && (
          <p className="muted small">
            {own && ai.status.mode !== 'off' && !ai.status.imports
              ? 'AI drafting is off for imported texts.'
              : ai.status.needsCode && (!own || ai.status.imports)
                ? 'Enter an AI access code in Settings to draft with AI.'
                : 'AI drafting is off.'}{' '}
            Quick drafts are built on this device from the text and dictionary.
          </p>
        )}
        {ai.imports && (
          <p className="muted small">
            Quick drafts stay on this device. Drafting with AI sends your text off this device, and asks first.
          </p>
        )}
        {draft ? (
          <>
            <LessonEditor lesson={draft.lesson} from={from} to={to} onChange={setL} />
            <div className="row">
              <button type="button" className="btn primary" onClick={approve}>
                Approve lesson
              </button>
              <button type="button" className="btn ghost" onClick={() => setDraft(undefined)}>
                Discard
              </button>
            </div>
          </>
        ) : lesson ? (
          <LessonView lesson={lesson} from={from} to={to} />
        ) : (
          <p className="muted">No lesson yet. Key words are picked automatically until you add one.</p>
        )}
      </section>

      {own && (
        <section className="panel stack">
          <h2>Share or assign</h2>
          <p className="muted">
            Export a reading pack with the text and lesson. Anyone can open it in their Studio, with no account needed.
          </p>
          <div className="form-grid">
            <label className="field">
              <span>From</span>
              <input
                value={asg.by ?? ''}
                onChange={(e) => setAsg({ ...asg, by: e.target.value })}
                placeholder="Ms. Rivera"
                maxLength={60}
              />
            </label>
            <label className="field">
              <span>Due date</span>
              <input type="date" value={asg.due ?? ''} onChange={(e) => setAsg({ ...asg, due: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span>Instructions</span>
            <input
              value={asg.note}
              onChange={(e) => setAsg({ ...asg, note: e.target.value })}
              placeholder="Read both chapters and take the quiz."
              maxLength={200}
            />
          </label>
          <div className="row wrap">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                const assignment =
                  asg.note || asg.due || asg.by
                    ? { note: asg.note, due: asg.due || undefined, by: asg.by || undefined }
                    : undefined;
                const slug = titleOf(book.title, from)
                  .toLowerCase()
                  .replace(/[^\p{L}\d]+/gu, '-')
                  .slice(0, 40);
                download(
                  `${slug}.lahilo.json`,
                  JSON.stringify({ format: 'lahilo-pack', version: 1, book: { ...book, assignment } }),
                );
              }}
            >
              <Download size={16} /> Export reading pack
            </button>
            <button type="button" className="btn danger" onClick={() => setConfirm(true)}>
              <Trash2 size={16} /> Delete text
            </button>
          </div>
        </section>
      )}
      {asking && excerpt && (
        <Modal title="Send this text to an AI provider?" onClose={() => setAsking(undefined)}>
          <p>
            To {asking === 'audit' ? 'review' : 'draft a lesson for'} “{titleOf(book.title, from)}”, Lahilo will send{' '}
            {excerpt.translated ? 'the text and its translation' : 'the text'} to an outside AI provider.
          </p>
          <p className="banner">
            The provider may log or keep what it receives. Leave out anything private, such as students’ names or
            personal details.
          </p>
          <p>By sending, you confirm that you have the right to share this text with an AI provider.</p>
          {excerpt.partial && (
            <p className="muted">
              This text is long, so only the beginning will be sent: {excerpt.count} of {excerpt.total} passages.
            </p>
          )}
          {ai.status.mode === 'fake' && (
            <p className="muted">This server runs a demo model, so nothing will reach a real provider.</p>
          )}
          <div className="row end wrap">
            <button type="button" className="btn" onClick={() => setAsking(undefined)}>
              Keep on this device
            </button>
            <button type="button" className="btn primary" onClick={send}>
              Confirm and send once
            </button>
          </div>
        </Modal>
      )}
      {confirm && (
        <Modal title="Delete this text?" onClose={() => setConfirm(false)}>
          <p>“{titleOf(book.title, from)}” will be removed from this device. Words you saved from it stay.</p>
          <div className="row end">
            <button type="button" className="btn" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn danger solid"
              onClick={() => {
                go('/studio');
                store.set((s) => ({
                  ...s,
                  imports: s.imports.filter((b) => b.id !== book.id),
                  progress: Object.fromEntries(Object.entries(s.progress).filter(([, p]) => p.bookId !== book.id)),
                }));
                toast('Text deleted');
              }}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}

const qLang = (q: Question, from: Lang, to: Lang): Lang => (q.q[from] !== undefined ? from : to);

function LessonView({ lesson, from, to }: { lesson: Lesson; from: Lang; to: Lang }) {
  const qs = lesson.questions.filter((q) => q.q[from] ?? q.q[to]);
  return (
    <div className="stack">
      <div>
        <h3>Key words</h3>
        <p className="row wrap tight">
          {(lesson.focus[from] ?? []).map((w) => (
            <span key={w} className="tag">
              {w}
            </span>
          ))}
        </p>
      </div>
      {qs.length > 0 && (
        <div>
          <h3>Questions</h3>
          <ol className="qlist">
            {qs.map((q, i) => (
              <li key={i}>
                {q.kind === 'match' && <span className="muted">Match: </span>}
                {q.q[from] ?? q.q[to]} <span className="ok-t">→ {q.options[0][from] ?? q.options[0][to]}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {(lesson.notes[from] ?? []).map((n) => (
        <div key={n.title} className="note">
          <h3>{n.title}</h3>
          <p>{n.body}</p>
        </div>
      ))}
    </div>
  );
}

function LessonEditor({
  lesson,
  from,
  to,
  onChange,
}: {
  lesson: Lesson;
  from: Lang;
  to: Lang;
  onChange: (l: Lesson) => void;
}) {
  const [focus, setFocus] = useState((lesson.focus[from] ?? []).join(', '));
  const incoming = (lesson.focus[from] ?? []).join(', ');
  const parse = (s: string) =>
    s
      .split(',')
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
  useEffect(() => {
    setFocus((f) =>
      f
        .split(',')
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean)
        .join(', ') === incoming
        ? f
        : incoming,
    );
  }, [incoming]);
  const notes = lesson.notes[from] ?? [];
  const setQ = (i: number, q: Question) =>
    onChange({ ...lesson, questions: lesson.questions.map((x, j) => (j === i ? q : x)) });
  const setN = (n: typeof notes) => onChange({ ...lesson, notes: { ...lesson.notes, [from]: n } });
  return (
    <div className="stack">
      <label className="field">
        <span>Key words, separated by commas</span>
        <input
          value={focus}
          onChange={(e) => {
            setFocus(e.target.value);
            onChange({ ...lesson, focus: { ...lesson.focus, [from]: parse(e.target.value) } });
          }}
        />
      </label>
      <h3>Questions</h3>
      <p className="muted small">Put the correct answer first. Answers are shuffled for readers.</p>
      {lesson.questions.map((q, i) => {
        const l = qLang(q, from, to);
        const ol: Lang = q.kind === 'match' ? to : l;
        return (
          <fieldset key={i} className="qedit">
            <legend>Question {i + 1}</legend>
            <input
              aria-label={`Question ${i + 1}`}
              value={q.q[l] ?? ''}
              placeholder="Question"
              onChange={(e) => setQ(i, { ...q, q: { [l]: e.target.value } })}
            />
            {q.options.map((o, k) => (
              <input
                key={k}
                className={k === 0 ? 'correct' : ''}
                aria-label={k === 0 ? 'Correct answer' : `Wrong answer ${k}`}
                placeholder={k === 0 ? 'Correct answer' : 'Wrong answer'}
                value={o[ol] ?? o[to] ?? ''}
                onChange={(e) =>
                  setQ(i, { ...q, options: q.options.map((x, j) => (j === k ? { [ol]: e.target.value } : x)) })
                }
              />
            ))}
            <button
              type="button"
              className="link danger"
              onClick={() => onChange({ ...lesson, questions: lesson.questions.filter((_, j) => j !== i) })}
            >
              Remove question
            </button>
          </fieldset>
        );
      })}
      <div>
        <button
          type="button"
          className="btn small"
          onClick={() =>
            onChange({
              ...lesson,
              questions: [
                ...lesson.questions,
                { q: { [from]: '' }, options: [{ [from]: '' }, { [from]: '' }, { [from]: '' }] },
              ],
            })
          }
        >
          <Plus size={14} /> Add question
        </button>
      </div>
      <h3>Notes</h3>
      {notes.map((n, i) => (
        <fieldset key={i} className="qedit">
          <input
            aria-label="Note title"
            placeholder="Title"
            value={n.title}
            onChange={(e) => setN(notes.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
          />
          <textarea
            aria-label="Note body"
            rows={2}
            value={n.body}
            onChange={(e) => setN(notes.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))}
          />
          <button type="button" className="link danger" onClick={() => setN(notes.filter((_, j) => j !== i))}>
            Remove note
          </button>
        </fieldset>
      ))}
      <div>
        <button type="button" className="btn small" onClick={() => setN([...notes, { title: '', body: '' }])}>
          <Plus size={14} /> Add note
        </button>
      </div>
    </div>
  );
}
