import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Languages,
  List,
  Minus,
  Plus,
  Sparkles,
  Square,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { askAi, NotFound, poolFor, useAi, useBook, useLexicon } from '../app/data';
import { canSpeak, canTranslate, hasVoice, speak, speakAll, stopSpeaking, translateOnDevice } from '../app/device';
import { ExerciseCard } from '../app/Exercise';
import { actions, go, store, useRoute, useStore, useToast } from '../app/store';
import { Bar, ErrorState, LangTag, Loading, OriginTag, Segmented, Toggle } from '../app/ui';
import { type Selection, WordCard } from '../app/WordCard';
import { contextOf, type Explanation, explainLocally, focusWords } from '../core/analyze';
import { type FlatPassage, flatten, titleOf, translationLang } from '../core/book';
import { type Lexicon, looksLikeName } from '../core/lexicon';
import { pageBudget, pageOf, paginate } from '../core/paginate';
import { myWords } from '../core/plan';
import { chooseExercise, type Exercise } from '../core/quiz';
import { isDue, MINUTE, type Word, wordKey } from '../core/srs';
import { progressKey, type ViewMode } from '../core/state';
import { isCapitalized, words as splitWords, type Token, tokenize } from '../core/text';
import type { Book, Lang, Origin } from '../core/types';

export function ReaderScreen({ id }: { id: string }) {
  const { settings } = useStore();
  const res = useBook(id);
  const book = res.data;
  const readable = book?.langs.includes(settings.learn) ? book : undefined;
  const { lex, error, retry } = useLexicon(settings.learn, settings.know, readable);
  if (res.error instanceof NotFound)
    return <ErrorState title="Book not found" detail="It may have been removed from this device." />;
  if (res.error)
    return (
      <ErrorState title="Couldn’t load this book" detail="Check your connection and try again." retry={res.retry} />
    );
  if (book && !readable)
    return (
      <ErrorState
        title="This book isn’t available in your language"
        detail="Switch the language you’re learning in Settings, or pick another book."
      />
    );
  if (error)
    return (
      <ErrorState title="Couldn’t load the dictionary" detail="Check your connection and try again." retry={retry} />
    );
  if (!readable || !lex) return <Loading label="Opening book" />;
  return <Reader key={`${id}:${settings.learn}`} book={readable} lex={lex} />;
}

const get = () => ({ w: window.innerWidth, h: window.innerHeight });
function useViewport() {
  const [v, setV] = useState(get);
  useEffect(() => {
    let t = 0;
    const on = () => {
      clearTimeout(t);
      t = window.setTimeout(
        () => setV((o) => (Math.abs(o.w - innerWidth) > 40 || Math.abs(o.h - innerHeight) > 120 ? get() : o)),
        200,
      );
    };
    addEventListener('resize', on);
    return () => {
      clearTimeout(t);
      removeEventListener('resize', on);
    };
  }, []);
  return v;
}

type Active = { p: number; t: number; sel: Selection };

function Reader({ book, lex }: { book: Book; lex: Lexicon }) {
  const state = useStore();
  const { settings } = state;
  const lang = settings.learn;
  const to = settings.know;
  const route = useRoute();
  const toast = useToast();
  const vp = useViewport();
  const prog = state.progress[progressKey(book.id, lang)];
  const qChapter = route.query.get('c');
  const [chapter, setChapter] = useState(() => {
    const c = qChapter !== null ? Number(qChapter) : prog && !prog.finished ? prog.chapter : 0;
    return Math.min(Math.max(0, Math.floor(c) || 0), book.chapters.length - 1);
  });
  const [anchor, setAnchor] = useState(() => (prog && prog.chapter === chapter && !prog.finished ? prog.passage : 0));
  const [active, setActive] = useState<Active>();
  const [peek, setPeek] = useState<number>();
  const [panel, setPanel] = useState<'none' | 'display' | 'chapters'>('none');
  const [speaking, setSpeaking] = useState<number>();
  const [nudge, setNudge] = useState<{ ex: Exercise; key: string }>();
  const [machine, setMachine] = useState<Record<string, string>>({});
  const nudged = useRef(new Set<string>());
  const turns = useRef(0);
  const counted = useRef(new Set<string>());
  const entered = useRef(Date.now());
  const mainRef = useRef<HTMLDivElement>(null);
  const speechRun = useRef(0);

  const trLang = translationLang(book, lang, to);
  const passages = useMemo(
    () => flatten(book, lang, trLang, chapter).map((p) => (p.tr ? p : { ...p, tr: machine[`${chapter}:${p.index}`] })),
    [book, lang, trLang, chapter, machine],
  );
  const hasTr = !!trLang;
  const view: ViewMode = hasTr ? settings.view : 'original';
  const wide = vp.w >= 900;
  const paged = settings.flow === 'pages';
  const pages = useMemo(() => {
    if (!paged) return [{ start: 0, end: passages.length }];
    const budget = pageBudget(vp.w, vp.h, settings.fontSize) * (view === 'parallel' && wide ? 0.8 : 1);
    return paginate(passages, Math.max(200, budget), view === 'interlinear' || (view === 'parallel' && !wide));
  }, [passages, paged, vp, settings.fontSize, view, wide]);
  const pageIdx = pageOf(pages, anchor);
  const page = pages[pageIdx] ?? { start: 0, end: 0 };
  const visible = passages.slice(page.start, page.end);
  const last = pageIdx >= pages.length - 1;

  const mine = useMemo(() => new Map(myWords(state).map((w) => [w.lemma, w])), [state]);
  const focus = useMemo(
    () => new Set(focusWords(book, lex, settings.level).map((c) => c.lemma)),
    [book, lex, settings.level],
  );

  useEffect(() => stopSpeaking, []);
  useEffect(() => {
    if (!store.state.progress[`${lang}:${book.id}`])
      actions.progress(book.id, lang, () => ({ chapter, passage: anchor }));
  }, [book.id, lang, chapter, anchor]);

  const record = useCallback(() => {
    const k = `${chapter}:${page.start}:${page.end}`;
    const secs = Math.min(180, (Date.now() - entered.current) / 1000);
    entered.current = Date.now();
    if (counted.current.has(k)) return;
    counted.current.add(k);
    const slice = passages.slice(page.start, page.end);
    const n = slice.reduce((a, p) => a + splitWords(p.text).length, 0);
    actions.progress(book.id, lang, (p) => ({ read: p.read + n }));
    actions.log({ words: n, seconds: Math.max(secs, Math.min(n / 3, 20)) });
    const seen = new Set(slice.flatMap((p) => splitWords(p.text).map((w) => lex.lemma(w))));
    store.set((s) => {
      let changed = false;
      const ws = { ...s.words };
      for (const m of seen) {
        const key = wordKey(lang, to, m);
        if (ws[key]) {
          ws[key] = { ...ws[key], seen: ws[key].seen + 1 };
          changed = true;
        }
      }
      return changed ? { ...s, words: ws } : s;
    });
  }, [chapter, page.start, page.end, passages, book.id, lang, to, lex]);

  const maybeNudge = (next: FlatPassage[], resuming = false) => {
    setNudge(undefined);
    if (settings.nudges === 'off') return;
    const every = settings.nudges === 'active' ? 1 : 2;
    if (!resuming && turns.current++ % every !== 0) return;
    const now = Date.now();
    const cands: { w: Word; p: FlatPassage; form: string }[] = [];
    for (const p of next)
      for (const t of tokenize(p.text)) {
        if (!t.word) continue;
        const w = mine.get(lex.lemma(t.norm));
        if (!w || nudged.current.has(w.key) || !isDue(w, now) || w.stage >= 4) continue;
        if (resuming && now - w.added < MINUTE) continue;
        cands.push({ w, p, form: t.text });
      }
    // Fall back to a word saved earlier in this sitting.
    if (!cands.length && !resuming) {
      const w = [...mine.values()].find(
        (w) => w.context?.bookId === book.id && !nudged.current.has(w.key) && isDue(w, now) && !w.reviewed,
      );
      if (w)
        cands.push({
          w,
          p: { text: w.context!.text, tr: w.context!.translation, chapter, para: 0, index: 0 },
          form: w.context!.form,
        });
    }
    const c = cands.sort((a, b) => b.w.wrong - a.w.wrong || a.w.stage - b.w.stage)[0];
    if (!c) return;
    const ex = chooseExercise(
      {
        id: c.w.key,
        lemma: c.w.lemma,
        gloss: c.w.gloss,
        pos: c.w.pos,
        stage: c.w.stage,
        context: contextOf(book, c.p, c.form, lang),
      },
      poolFor(lex),
      String(now),
    );
    if (ex.kind !== 'choose') return;
    nudged.current.add(c.w.key);
    setNudge({ ex, key: c.w.key });
  };

  // Returning readers get one warm-up question about a word on the page in front of them.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per chapter opened
  useEffect(() => {
    maybeNudge(visible, true);
  }, [chapter]);

  const turn = (d: number) => {
    const target = pages[pageIdx + d];
    if (!target) return;
    if (d > 0) record();
    stopSpeaking();
    setSpeaking(undefined);
    setActive(undefined);
    setPeek(undefined);
    setAnchor(target.start);
    actions.progress(book.id, lang, () => ({ chapter, passage: target.start }));
    if (d > 0) maybeNudge(passages.slice(target.start, target.end));
    else setNudge(undefined);
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  };

  const finish = () => {
    record();
    stopSpeaking();
    actions.progress(book.id, lang, (p) => ({
      done: [...new Set([...p.done, chapter])],
      chapter,
      passage: page.start,
    }));
    go(`/check/${encodeURIComponent(book.id)}/${chapter}`);
  };

  const openChapter = (c: number) => {
    stopSpeaking();
    setSpeaking(undefined);
    setChapter(c);
    setAnchor(0);
    setActive(undefined);
    setPeek(undefined);
    setNudge(undefined);
    setPanel('none');
    actions.progress(book.id, lang, () => ({ chapter: c, passage: 0 }));
    window.scrollTo(0, 0);
  };

  const onWord = useRef<(p: number, t: number, toks: Token[]) => void>(() => {});
  onWord.current = (pi, ti, toks) => {
    const p = passages[pi];
    const t = toks[ti];
    const entry = lex.lookup(t.norm, p.tr);
    const isName =
      looksLikeName(t.text, book.names, entry) &&
      (book.names.includes(t.text) || !!entry || !isSentenceStart(toks, ti));
    const key = wordKey(lang, to, entry?.lemma ?? t.norm);
    const saved = store.state.words[key];
    const gate = !!saved && settings.recallGate && Date.now() - Math.max(saved.added, saved.reviewed ?? 0) > MINUTE;
    if (!isName) {
      const lemma = entry?.lemma ?? t.norm;
      actions.progress(book.id, lang, (pr) => ({
        lookups: pr.lookups + 1,
        lookedUp: pr.lookedUp.includes(lemma) ? pr.lookedUp : [...pr.lookedUp, lemma].slice(-60),
      }));
      if (saved) actions.update(key, (w) => ({ ...w, lookups: w.lookups + 1 }));
    }
    setPanel('none');
    setActive({
      p: pi,
      t: ti,
      sel: {
        surface: t.text,
        entry,
        phrase: lex.phraseAt(toks, ti),
        isName,
        context: contextOf(book, p, t.text, lang),
        gate,
      },
    });
  };
  const handleWord = useCallback((p: number, t: number, toks: Token[]) => onWord.current(p, t, toks), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        setActive(undefined);
        setPeek(undefined);
        setPanel('none');
      } else if (
        (e.key === 'ArrowRight' || e.key === 'ArrowLeft') &&
        (e.target as HTMLElement).classList.contains('w')
      ) {
        e.preventDefault();
        const all = [...(mainRef.current?.querySelectorAll<HTMLElement>('.w') ?? [])];
        const i = all.indexOf(e.target as HTMLElement) + (e.key === 'ArrowRight' ? 1 : -1);
        if (all[i]) {
          (e.target as HTMLElement).tabIndex = -1;
          all[i].tabIndex = 0;
          all[i].focus();
        }
      } else if (e.key === 'ArrowRight') turn(1);
      else if (e.key === 'ArrowLeft') turn(-1);
      else if (e.key === 't' && hasTr) actions.settings({ view: view === 'original' ? 'parallel' : 'original' });
      else if (e.key === 's' && active?.sel.entry && !active.sel.isName && !active.sel.gate) {
        const en = active.sel.entry;
        if (!store.state.words[wordKey(lang, to, en.lemma)]) {
          actions.save({
            lang,
            to,
            lemma: en.lemma,
            gloss: en.senses[0].gloss,
            pos: en.senses[0].pos,
            context: active.sel.context,
          });
        }
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const listen = async () => {
    if (speaking !== undefined) {
      stopSpeaking();
      setSpeaking(undefined);
      return;
    }
    if (!hasVoice(lang)) return toast('No voice for this language is installed on your device.');
    const id = ++speechRun.current;
    await speakAll(
      visible.map((p) => p.text),
      lang,
      settings.speechRate,
      (i) => setSpeaking(visible[i].index),
    );
    if (id === speechRun.current) setSpeaking(undefined);
  };

  // One tab stop for the text; arrow keys then move between words.
  useEffect(() => {
    const all = mainRef.current?.querySelectorAll<HTMLElement>('.w');
    if (all?.length && ![...all].some((w) => w.tabIndex === 0)) all[0].tabIndex = 0;
  });

  const groups: FlatPassage[][] = [];
  for (const p of visible) {
    const g = groups.at(-1);
    if (g && g[0].para === p.para) g.push(p);
    else groups.push([p]);
  }

  const renderPassage = (p: FlatPassage) => (
    <PassageText
      key={p.index}
      p={p}
      lex={lex}
      names={book.names}
      mine={mine}
      focus={settings.focusMarks ? focus : undefined}
      activeT={active?.p === p.index ? active.t : -1}
      lit={peek === p.index || speaking === p.index || (view === 'parallel' && active?.p === p.index)}
      onWord={handleWord}
      onPeek={view === 'original' ? () => setPeek(peek === p.index ? undefined : p.index) : undefined}
    />
  );

  const sideBySide = view === 'parallel' && wide;
  const progress = (chapter + (paged ? (pageIdx + 1) / Math.max(1, pages.length) : 0.5)) / book.chapters.length;
  const firstTime = !Object.values(state.progress).some((p) => p.lookups > 0) && !active;
  const peeked = peek !== undefined ? passages[peek] : undefined;

  return (
    <div className={`reader ${sideBySide ? 'wide' : ''}`}>
      <header className="reader-bar">
        <a className="icon-btn" href={`#/book/${encodeURIComponent(book.id)}`} aria-label="Back to book">
          <ArrowLeft size={20} />
        </a>
        <button
          type="button"
          className="reader-title"
          onClick={() => setPanel(panel === 'chapters' ? 'none' : 'chapters')}
          aria-expanded={panel === 'chapters'}
        >
          <strong lang={lang}>{titleOf(book.title, lang)}</strong>
          <small>
            <List size={12} /> {titleOf(book.chapters[chapter].title, lang)}
          </small>
        </button>
        <div className="row tight">
          {canSpeak() && (
            <button
              type="button"
              className={`icon-btn ${speaking !== undefined ? 'on' : ''}`}
              onClick={listen}
              aria-label={speaking !== undefined ? 'Stop reading aloud' : 'Read aloud'}
              title="Read aloud"
            >
              {speaking !== undefined ? <Square size={18} /> : <Volume2 size={20} />}
            </button>
          )}
          <button
            type="button"
            className={`icon-btn ${view !== 'original' ? 'on' : ''}`}
            aria-pressed={view !== 'original'}
            aria-label="Show translation"
            title={hasTr ? 'Show translation (T)' : 'No translation for this book'}
            onClick={() =>
              hasTr
                ? actions.settings({ view: view === 'original' ? 'parallel' : 'original' })
                : toast('This book has no translation. Tap the end of a sentence for help.')
            }
          >
            {wide ? <Columns2 size={20} /> : <Languages size={20} />}
          </button>
          <button
            type="button"
            className={`icon-btn ${panel === 'display' ? 'on' : ''}`}
            aria-label="Display settings"
            aria-expanded={panel === 'display'}
            onClick={() => setPanel(panel === 'display' ? 'none' : 'display')}
          >
            <Type size={20} />
          </button>
        </div>
        <Bar value={progress} label="Reading progress" />
      </header>

      {panel !== 'none' && (
        <>
          <div className="scrim" onClick={() => setPanel('none')} />
          <div className={`popover ${panel}`}>
            {panel === 'chapters' ? (
              <ol className="chapter-menu">
                {book.chapters.map((c, i) => (
                  <li key={i}>
                    <button type="button" aria-current={i === chapter} onClick={() => openChapter(i)}>
                      <span>{i + 1}</span> {titleOf(c.title, lang)} {prog?.done.includes(i) && <small>Done</small>}
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="stack">
                <div className="row between">
                  <strong>Text size</strong>
                  <div className="row tight">
                    <button
                      type="button"
                      className="icon-btn bordered"
                      aria-label="Smaller text"
                      disabled={settings.fontSize <= 15}
                      onClick={() => actions.settings({ fontSize: settings.fontSize - 1 })}
                    >
                      <Minus size={16} />
                    </button>
                    <output className="size-out">{settings.fontSize}</output>
                    <button
                      type="button"
                      className="icon-btn bordered"
                      aria-label="Larger text"
                      disabled={settings.fontSize >= 30}
                      onClick={() => actions.settings({ fontSize: settings.fontSize + 1 })}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
                {hasTr && (
                  <div className="stack tight">
                    <strong>Translation</strong>
                    <Segmented
                      label="Translation view"
                      value={view}
                      onChange={(v) => actions.settings({ view: v })}
                      options={[
                        ['original', 'Hidden'],
                        ['parallel', wide ? 'Side by side' : 'By paragraph'],
                        ['interlinear', 'Line by line'],
                      ]}
                    />
                  </div>
                )}
                <div className="stack tight">
                  <strong>Layout</strong>
                  <Segmented
                    label="Layout"
                    value={settings.flow}
                    onChange={(v) => actions.settings({ flow: v })}
                    options={[
                      ['pages', 'Pages'],
                      ['scroll', 'Scroll'],
                    ]}
                  />
                </div>
                <Toggle
                  label="Mark key words"
                  checked={settings.focusMarks}
                  onChange={(v) => actions.settings({ focusMarks: v })}
                />
                <Toggle
                  label="Dark theme"
                  checked={settings.theme === 'dark'}
                  onChange={(v) => actions.settings({ theme: v ? 'dark' : 'light' })}
                />
              </div>
            )}
          </div>
        </>
      )}

      <div className="reader-body">
        <main className="page" ref={mainRef} style={{ fontSize: settings.fontSize }}>
          {pageIdx === 0 && (
            <h1 className="chapter-h" lang={lang}>
              {titleOf(book.chapters[chapter].title, lang)}
            </h1>
          )}
          {firstTime && (
            <p className="tip">
              Tap any word to see what it means.{' '}
              {view === 'original' && 'Tap the small mark after a sentence to translate it.'}
            </p>
          )}
          {sideBySide && (
            <div className="cols col-head">
              <LangTag lang={lang} kind="learn" />
              <LangTag lang={to} kind="know" />
            </div>
          )}
          {!visible.length && <p>This chapter is empty.</p>}
          {groups.map((g) =>
            view === 'interlinear' ? (
              <div key={g[0].index} className="para inter">
                {g.map((p) => (
                  <div key={p.index}>
                    <p lang={lang}>{renderPassage(p)}</p>
                    <p className="tr" lang={to}>
                      {p.tr}
                    </p>
                  </div>
                ))}
              </div>
            ) : view === 'parallel' ? (
              <div key={g[0].index} className={sideBySide ? 'cols para' : 'para stacked'}>
                <p lang={lang}>{g.map(renderPassage)}</p>
                <p className="tr" lang={to}>
                  {g.map((p) => (
                    <Fragment key={p.index}>
                      <span className={`tr-p ${active?.p === p.index || speaking === p.index ? 'lit' : ''}`}>
                        {p.tr}
                      </span>{' '}
                    </Fragment>
                  ))}
                </p>
              </div>
            ) : (
              <p key={g[0].index} className="para" lang={lang}>
                {g.map(renderPassage)}
              </p>
            ),
          )}
          {!paged && (
            <div className="end-row">
              <button type="button" className="btn primary" onClick={finish}>
                Finish chapter
              </button>
            </div>
          )}
        </main>

        {(active || peeked) && (
          <aside className="sheet" aria-label={active ? 'Definition' : 'Passage help'} aria-live="polite">
            {active ? (
              <WordCard
                key={`${active.p}:${active.t}`}
                sel={active.sel}
                lang={lang}
                to={to}
                book={book}
                onClose={() => setActive(undefined)}
                onReveal={() => setActive({ ...active, sel: { ...active.sel, gate: false } })}
              />
            ) : (
              <PassageHelp
                key={peeked!.index}
                p={peeked!}
                book={book}
                lex={lex}
                onClose={() => setPeek(undefined)}
                onMachine={(tr) => setMachine((m) => ({ ...m, [`${chapter}:${peeked!.index}`]: tr }))}
              />
            )}
          </aside>
        )}
      </div>

      {nudge && !active && !peeked && (
        <section className="nudge" aria-label="Quick check">
          <button
            type="button"
            className="icon-btn nudge-x"
            aria-label="Skip quick check"
            onClick={() => setNudge(undefined)}
          >
            <X size={16} />
          </button>
          <ExerciseCard
            key={nudge.key}
            ex={nudge.ex}
            lang={lang}
            to={to}
            compact
            nextLabel="Keep reading"
            onAnswer={(g) => actions.grade(nudge.key, g, 5)}
            onDone={() => setNudge(undefined)}
          />
        </section>
      )}

      {paged && (
        <footer className="pager">
          <button
            type="button"
            className="btn ghost"
            disabled={pageIdx === 0}
            onClick={() => turn(-1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={18} /> <span className="hide-sm">Back</span>
          </button>
          <span className="muted">
            {pageIdx + 1} / {pages.length}
          </span>
          {last ? (
            <button type="button" className="btn primary" onClick={finish}>
              Finish chapter
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => turn(1)} aria-label="Next page">
              Next <ChevronRight size={18} />
            </button>
          )}
        </footer>
      )}
    </div>
  );
}

function isSentenceStart(toks: Token[], i: number) {
  for (let j = i - 1; j >= 0; j--) {
    if (toks[j].word) return false;
    if (/[.!?¿¡—«"“]/.test(toks[j].text)) return true;
  }
  return true;
}

type PassageProps = {
  p: FlatPassage;
  lex: Lexicon;
  names: string[];
  mine: Map<string, Word>;
  focus?: Set<string>;
  activeT: number;
  lit: boolean;
  onWord: (p: number, t: number, toks: Token[]) => void;
  onPeek?: () => void;
};

const PassageText = memo(function PassageText({
  p,
  lex,
  names,
  mine,
  focus,
  activeT,
  lit,
  onWord,
  onPeek,
}: PassageProps) {
  const toks = useMemo(() => tokenize(p.text), [p.text]);
  const lemmas = useMemo(
    () => toks.map((t) => (t.word && !(isCapitalized(t.text) && names.includes(t.text)) ? lex.lemma(t.norm) : '')),
    [toks, lex, names],
  );
  const now = Date.now();
  const brk = p.text.startsWith('\n');
  return (
    <>
      {brk && <br />}
      <span className={`passage ${lit ? 'lit' : ''}`}>
        {toks.map((t, i) => {
          if (!t.word) return <Fragment key={i}>{i === 0 && brk ? t.text.slice(1) : t.text}</Fragment>;
          const w = mine.get(lemmas[i]);
          let cls = 'w';
          if (w) cls += w.stage >= 4 ? ' known' : isDue(w, now) && w.reviewed ? ' saved due' : ' saved';
          else if (focus?.has(lemmas[i])) cls += ' focus';
          if (i === activeT) cls += ' active';
          return (
            <span
              key={i}
              className={cls}
              role="button"
              tabIndex={-1}
              onClick={() => onWord(p.index, i, toks)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onWord(p.index, i, toks);
                }
              }}
            >
              {t.text}
            </span>
          );
        })}
        {onPeek && (
          <button
            type="button"
            className="peek"
            aria-label={`Translate: ${p.text.trim().slice(0, 50)}`}
            title="Translate this sentence"
            onClick={onPeek}
          >
            <Languages size={13} />
          </button>
        )}
      </span>{' '}
    </>
  );
});

function PassageHelp({
  p,
  book,
  lex,
  onClose,
  onMachine,
}: {
  p: FlatPassage;
  book: Book;
  lex: Lexicon;
  onClose: () => void;
  onMachine: (t: string) => void;
}) {
  const { settings } = useStore();
  const ai = useAi(book);
  const toast = useToast();
  const [exp, setExp] = useState<{ e: Explanation; origin: Origin }>();
  const [busy, setBusy] = useState(false);
  const [device, setDevice] = useState(false);
  const lang: Lang = lex.from;
  useEffect(() => {
    if (!p.tr) canTranslate(lex.from, lex.to).then(setDevice);
  }, [p.tr, lex]);

  const deeper = async () => {
    setBusy(true);
    try {
      const r = await askAi({
        task: 'explain',
        from: lex.from,
        to: lex.to,
        bookId: book.id,
        input: { text: p.text.trim(), translation: p.tr },
      });
      setExp({ e: r.output, origin: r.origin });
    } catch (err) {
      toast(`${(err as Error).message} Showing the quick explanation.`);
      setExp({ e: explainLocally(p.text, p.tr, lex, settings.level), origin: 'local' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card-inner">
      <header className="row between">
        <span className="eyebrow">Sentence help</span>
        <div className="row tight">
          {canSpeak() && (
            <button
              type="button"
              className="icon-btn"
              aria-label="Listen to sentence"
              onClick={() => speak(p.text, lang, settings.speechRate)}
            >
              <Volume2 size={18} />
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="Close sentence help" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      <p className="help-src" lang={lang}>
        {p.text.trim()}
      </p>
      {p.tr ? (
        <p className="help-tr" lang={lex.to}>
          {p.tr}
        </p>
      ) : device ? (
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              onMachine((await translateOnDevice([p.text], lex.from, lex.to))[0]);
            } catch {
              toast('On-device translation failed.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <Languages size={16} /> Translate on this device
        </button>
      ) : (
        <p className="muted">No translation is available for this sentence.</p>
      )}
      {exp ? (
        <div className="explain">
          <OriginTag origin={exp.origin} />
          <p>{exp.e.summary}</p>
          {exp.e.points.length > 0 && (
            <dl>
              {exp.e.points.map((x) => (
                <div key={x.term}>
                  <dt lang={lang}>{x.term}</dt>
                  <dd>{x.meaning}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ) : null}
      <div className="row wrap">
        {!exp && (
          <button
            type="button"
            className="btn"
            onClick={() => setExp({ e: explainLocally(p.text, p.tr, lex, settings.level), origin: 'local' })}
          >
            Break it down
          </button>
        )}
        {ai.enabled && (!exp || exp.origin === 'local') && (
          <button type="button" className="btn" disabled={busy} onClick={deeper}>
            <Sparkles size={16} /> {busy ? 'Thinking…' : 'Explain in depth'}
          </button>
        )}
      </div>
    </div>
  );
}
