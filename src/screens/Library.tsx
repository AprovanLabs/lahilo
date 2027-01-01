import { ArrowRight, Bookmark, Check, Search } from 'lucide-react';
import { useState } from 'react';
import { Cover } from '../app/Cover';
import { useLibrary } from '../app/data';
import { useStore } from '../app/store';
import { Bar, Empty, ErrorState, LevelTag, Loading } from '../app/ui';
import { readingMinutes, titleOf } from '../core/book';
import { localPlan, minutesToday, recommend } from '../core/plan';
import { type Progress, progressKey } from '../core/state';
import { fold } from '../core/text';
import { type BookMeta, LANG_NAMES, type Lang, LEVELS, type Level } from '../core/types';

const bookHref = (b: BookMeta, to = 'book') => `#/${to}/${encodeURIComponent(b.id)}`;

function fraction(b: BookMeta, p?: Progress) {
  if (!p) return 0;
  if (p.finished) return 1;
  return Math.min(0.95, (p.chapter + Math.min(0.9, 0.1 + p.passage / 30)) / Math.max(1, b.chapterCount));
}

function BookCard({
  book,
  lang,
  know,
  progress,
  shelved,
}: {
  book: BookMeta;
  lang: Lang;
  know: Lang;
  progress?: Progress;
  shelved?: boolean;
}) {
  const title = titleOf(book.title, lang);
  return (
    <a className="book-card" href={bookHref(book)}>
      <div className="cover-wrap">
        <Cover cover={book.cover} title={title} id={book.id} />
        {progress?.finished ? (
          <span className="corner done">
            <Check size={14} /> Read
          </span>
        ) : (
          shelved && (
            <span className="corner" title="On your shelf">
              <Bookmark size={14} />
            </span>
          )
        )}
      </div>
      <h3 lang={lang}>{title}</h3>
      {book.title[know] && book.title[know] !== title && <p className="sub">{book.title[know]}</p>}
      <p className="meta">
        <LevelTag level={book.level} />
        <span>{readingMinutes(book.words[lang] ?? 0, book.level)} min</span>
        {book.kind === 'classic' && <span>{book.author}</span>}
        {book.assignment && <span className="tag tag-learn">Assigned</span>}
      </p>
      {progress && !progress.finished && progress.read > 0 && (
        <Bar value={fraction(book, progress)} label={`${title} progress`} />
      )}
    </a>
  );
}

export function LibraryScreen() {
  const state = useStore();
  const { learn, know, dailyGoal } = state.settings;
  const lib = useLibrary();
  const [q, setQ] = useState('');
  const [level, setLevel] = useState<Level | 'all'>('all');
  const [shelf, setShelf] = useState<'all' | 'mine'>('all');

  if (lib.loading) return <Loading label="Loading library" />;
  if (lib.error && !lib.books.length)
    return (
      <ErrorState title="Couldn’t load the library" detail="Check your connection and try again." retry={lib.retry} />
    );

  const avail = lib.books.filter((b) => b.langs.includes(learn));
  const prog = (b: BookMeta) => state.progress[progressKey(b.id, learn)];
  const recs = recommend(avail, state);
  const hero = recs[0];
  const plan = localPlan(avail, state);
  const mins = Math.floor(minutesToday(state));
  const needle = fold(q.trim().toLowerCase());
  const shown = avail.filter(
    (b) =>
      (level === 'all' || b.level === level) &&
      (shelf === 'all' || state.shelf.includes(b.id) || b.kind === 'import' || !!prog(b)) &&
      (!needle || fold(`${Object.values(b.title).join(' ')} ${b.author} ${b.blurb}`.toLowerCase()).includes(needle)),
  );
  const sections: [string, string, BookMeta[]][] = [
    ['Your texts', 'Imported on this device', shown.filter((b) => b.kind === 'import')],
    ['Graded stories', 'Short stories written for learners', shown.filter((b) => b.kind === 'story')],
    ['Classics', 'Opening chapters from public-domain literature', shown.filter((b) => b.kind === 'classic')],
  ];
  const filtering = needle || level !== 'all' || shelf !== 'all';
  const heroP = hero && prog(hero.book);

  return (
    <main className="container">
      {lib.error && (
        <p className="banner">
          Some books couldn’t be loaded.{' '}
          <button type="button" className="link" onClick={lib.retry}>
            Retry
          </button>
        </p>
      )}
      <section className="today">
        {hero && (
          <div className="hero">
            <div className="hero-cover">
              <Cover cover={hero.book.cover} title={titleOf(hero.book.title, learn)} id={hero.book.id} />
            </div>
            <div className="hero-text">
              <p className="eyebrow">{hero.reason}</p>
              <h1 lang={learn}>{titleOf(hero.book.title, learn)}</h1>
              <p className="lead">{hero.book.assignment?.note || hero.book.blurb}</p>
              <p className="meta">
                <LevelTag level={hero.book.level} long />
                <span>{readingMinutes(hero.book.words[learn] ?? 0, hero.book.level)} min</span>
              </p>
              {heroP && heroP.read > 0 && <Bar value={fraction(hero.book, heroP)} label="Progress" />}
              <div className="row wrap">
                <a className="btn primary big" href={bookHref(hero.book, 'read')}>
                  {heroP && heroP.read > 0 ? 'Continue reading' : 'Start reading'} <ArrowRight size={18} />
                </a>
                <a className="btn ghost big" href={bookHref(hero.book)}>
                  Details
                </a>
              </div>
            </div>
          </div>
        )}
        <aside className="plan-card">
          <div className="row between">
            <h2>Today</h2>
            <span className="muted">
              {mins} / {dailyGoal} min
            </span>
          </div>
          <Bar value={mins / dailyGoal} label="Daily goal" />
          <p className="muted">{plan.summary}</p>
          <ul className="steps">
            {plan.steps.map((s) => (
              <li key={s.kind} className={s.done ? 'done' : ''}>
                <a href={s.href}>
                  <span className="check">{s.done && <Check size={14} />}</span>
                  <span>
                    <strong>{s.title}</strong>
                    <small>{s.detail}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <a className="link" href="#/progress">
            See your progress <ArrowRight size={14} />
          </a>
        </aside>
      </section>

      <section className="browse" aria-label="Library">
        <div className="filters">
          <div className="search">
            <Search size={16} />
            <input
              type="search"
              placeholder={`Search ${LANG_NAMES[learn]} books`}
              aria-label="Search books"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="seg" role="group" aria-label="Collection">
            <button type="button" aria-pressed={shelf === 'all'} onClick={() => setShelf('all')}>
              All
            </button>
            <button type="button" aria-pressed={shelf === 'mine'} onClick={() => setShelf('mine')}>
              My shelf
            </button>
          </div>
          <div className="seg levels" role="group" aria-label="Level">
            {(['all', ...LEVELS] as const).map((l) => (
              <button type="button" key={l} aria-pressed={level === l} onClick={() => setLevel(l)}>
                {l === 'all' ? 'Any level' : l}
              </button>
            ))}
          </div>
        </div>
        {!shown.length && (
          <Empty
            title={shelf === 'mine' && !needle && level === 'all' ? 'Your shelf is empty' : 'No books match'}
            action={
              filtering && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setQ('');
                    setLevel('all');
                    setShelf('all');
                  }}
                >
                  Show all books
                </button>
              )
            }
          >
            {shelf === 'mine' && !needle && level === 'all'
              ? 'Books you open, save, or import will appear here.'
              : 'Try another search or level.'}
          </Empty>
        )}
        {sections.map(
          ([h, sub, list]) =>
            list.length > 0 && (
              <section key={h} className="shelf">
                <div className="shelf-h">
                  <h2>{h}</h2>
                  <span className="muted">{sub}</span>
                </div>
                <div className="grid">
                  {list.map((b) => (
                    <BookCard
                      key={b.id}
                      book={b}
                      lang={learn}
                      know={know}
                      progress={prog(b)}
                      shelved={state.shelf.includes(b.id)}
                    />
                  ))}
                </div>
              </section>
            ),
        )}
      </section>
      <footer className="source muted">
        <p>
          <a href="#/privacy">Privacy policy</a>
        </p>
      </footer>
    </main>
  );
}
