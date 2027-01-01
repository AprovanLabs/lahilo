import { ArrowLeft, Bookmark, BookmarkCheck, Check, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { Cover } from '../app/Cover';
import { NotFound, useBook, useLexicon } from '../app/data';
import { actions, useStore, useToast } from '../app/store';
import { ErrorState, LevelTag, Loading, Speak, Strength } from '../app/ui';
import { bookText, focusWords, knownShare } from '../core/analyze';
import { readingMinutes, titleOf } from '../core/book';
import { shortGloss } from '../core/lexicon';
import { levelIndex, myWords } from '../core/plan';
import { wordKey } from '../core/srs';
import { progressKey } from '../core/state';
import { LANG_NAMES } from '../core/types';

export function BookPage({ id }: { id: string }) {
  const state = useStore();
  const { learn, know, level } = state.settings;
  const toast = useToast();
  const res = useBook(id);
  const book = res.data?.langs.includes(learn) ? res.data : undefined;
  const { lex } = useLexicon(learn, know, book);
  const focus = useMemo(() => (book && lex ? focusWords(book, lex, level) : []), [book, lex, level]);
  const known = useMemo(
    () =>
      new Set(
        myWords(state)
          .filter((w) => w.stage >= 3)
          .map((w) => w.lemma),
      ),
    [state],
  );
  const share = useMemo(
    () => (book && lex ? knownShare(bookText(book, learn), lex, level, known, book.names) : undefined),
    [book, lex, learn, level, known],
  );

  if (res.error instanceof NotFound)
    return <ErrorState title="Book not found" detail="It may have been removed from this device." />;
  if (res.error) return <ErrorState title="Couldn’t load this book" retry={res.retry} />;
  if (!res.data) return <Loading />;
  if (!book)
    return (
      <ErrorState
        title={`Not available in ${LANG_NAMES[learn]}`}
        detail={`This book is in ${res.data.langs.map((l) => LANG_NAMES[l]).join(' and ')}.`}
      />
    );

  const p = state.progress[progressKey(id, learn)];
  const shelved = state.shelf.includes(id);
  const enc = encodeURIComponent(id);
  const diff = levelIndex(book.level) - levelIndex(level);
  const unsaved = focus.filter((c) => !state.words[wordKey(learn, know, c.lemma)]);
  const toWord = (c: (typeof focus)[number]) => ({
    lang: learn,
    to: know,
    lemma: c.lemma,
    gloss: c.gloss,
    pos: c.pos,
    context: c.context,
  });
  const notes = book.lesson?.notes[learn] ?? [];

  return (
    <main className="container">
      <a className="link back" href="#/">
        <ArrowLeft size={16} /> Library
      </a>
      <div className="detail">
        <div className="detail-cover">
          <Cover cover={book.cover} title={titleOf(book.title, learn)} id={id} />
        </div>
        <div className="stack">
          <div>
            <h1 lang={learn}>{titleOf(book.title, learn)}</h1>
            <p className="muted">
              {book.title[know] && book.title[know] !== book.title[learn] ? `${book.title[know]} · ` : ''}
              {book.author}
            </p>
          </div>
          <p className="meta">
            <LevelTag level={book.level} long />
            <span>{book.words[learn]} words</span>
            <span>{readingMinutes(book.words[learn] ?? 0, book.level)} min</span>
            <span>
              {book.langs.includes(know) ? `${LANG_NAMES[know]} translation` : `No ${LANG_NAMES[know]} translation`}
            </span>
          </p>
          {book.blurb && <p className="lead">{book.blurb}</p>}
          {book.assignment && (
            <div className="banner learn">
              <strong>Assignment{book.assignment.by ? ` from ${book.assignment.by}` : ''}</strong>
              {book.assignment.due && ` · due ${book.assignment.due}`}
              {book.assignment.note && <p>{book.assignment.note}</p>}
            </div>
          )}
          {share !== undefined && (
            <p className={`fit ${diff > 1 ? 'hard' : ''}`}>
              You likely know about <strong>{Math.round(share * 100)}%</strong> of the words here.{' '}
              {diff > 1
                ? 'This is well above your level, so keep the translation close.'
                : diff === 1
                  ? 'A good stretch.'
                  : diff < 0
                    ? 'Comfortable reading for building speed.'
                    : 'Right at your level.'}
            </p>
          )}
          <div className="row wrap">
            <a className="btn primary big" href={`#/read/${enc}`}>
              {p?.finished ? 'Read again' : p && p.read > 0 ? 'Continue reading' : 'Start reading'}
            </a>
            {book.kind !== 'import' && (
              <button type="button" className="btn big" aria-pressed={shelved} onClick={() => actions.toggleShelf(id)}>
                {shelved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}{' '}
                {shelved ? 'On your shelf' : 'Add to shelf'}
              </button>
            )}
          </div>
          {p?.score !== undefined && <p className="muted">Quiz average: {Math.round(p.score * 100)}%</p>}
        </div>
      </div>

      <div className="two-col">
        <section>
          <h2>Chapters</h2>
          <ol className="chapters">
            {book.chapters.map((c, i) => (
              <li key={i}>
                <a href={`#/read/${enc}?c=${i}`}>
                  <span className={`num ${p?.done.includes(i) ? 'done' : ''}`}>
                    {p?.done.includes(i) ? <Check size={14} /> : i + 1}
                  </span>
                  <span className="grow">
                    <strong lang={learn}>{titleOf(c.title, learn)}</strong>
                    {c.title[know] && c.title[know] !== c.title[learn] && (
                      <small className="muted">{c.title[know]}</small>
                    )}
                  </span>
                </a>
              </li>
            ))}
          </ol>
          {notes.length > 0 && (
            <>
              <h2>Language notes</h2>
              {notes.map((n) => (
                <div className="note" key={n.title}>
                  <h3>{n.title}</h3>
                  <p>{n.body}</p>
                </div>
              ))}
            </>
          )}
        </section>
        <section>
          <div className="row between wrap">
            <h2>Key words</h2>
            {unsaved.length > 0 && (
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  actions.saveMany(unsaved.map(toWord));
                  toast(`Saved ${unsaved.length} words`);
                }}
              >
                Save all
              </button>
            )}
          </div>
          <p className="muted">Preview these before you read. They’re underlined in the text.</p>
          {!lex && <p className="muted">Loading words…</p>}
          <ul className="word-list">
            {focus.map((c) => {
              const w = state.words[wordKey(learn, know, c.lemma)];
              return (
                <li key={c.lemma}>
                  <Speak text={c.lemma} lang={learn} />
                  <span className="grow">
                    <b lang={learn}>{c.lemma}</b>
                    <small className="muted">{shortGloss(c.gloss)}</small>
                  </span>
                  {w ? (
                    <Strength stage={w.stage} />
                  ) : (
                    <button
                      type="button"
                      className="icon-btn bordered"
                      aria-label={`Save ${c.lemma}`}
                      onClick={() => actions.save(toWord(c))}
                    >
                      <Plus size={16} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <footer className="source muted">
        <p>{book.source}</p>
        <p className="row wrap">
          <a href={`#/studio/${enc}`}>Review in Studio</a>
          {p && (
            <button type="button" className="link" onClick={() => actions.resetProgress(id, learn)}>
              Reset progress
            </button>
          )}
        </p>
      </footer>
    </main>
  );
}
