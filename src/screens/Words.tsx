import { Check, Download, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLexicon } from '../app/data';
import { download } from '../app/device';
import { actions, go, store, useRoute, useStore, useToast } from '../app/store';
import { Empty, ErrorState, Loading, Segmented, Speak, Strength } from '../app/ui';
import { LEVEL_VOCAB } from '../core/analyze';
import { type Lexicon, POS_NAMES, shortGloss } from '../core/lexicon';
import { myWords, weakWords } from '../core/plan';
import { blank } from '../core/quiz';
import { dueLabel, isDue, markKnown, newWord, status, type Word, wordKey } from '../core/srs';
import { toCsv } from '../core/state';
import { fold } from '../core/text';
import type { Lang, Pos } from '../core/types';

type Filter = 'all' | 'due' | 'learning' | 'known';

export function WordsScreen() {
  const state = useStore();
  const { query } = useRoute();
  const tab = query.get('tab') === 'sets' ? 'sets' : 'mine';
  const ws = myWords(state);
  const due = ws.filter((w) => isDue(w)).length;
  const weak = weakWords(ws).length;
  return (
    <main className="container mid">
      <div className="page-h">
        <div>
          <h1>Words</h1>
          <p className="muted">
            {ws.length} saved · {due} due · {ws.filter((w) => status(w) === 'known').length} known
          </p>
        </div>
        <div className="row wrap">
          {weak > 0 && (
            <a className="btn" href="#/review?mode=weak">
              Drill weak words
            </a>
          )}
          {ws.length > 0 && (
            <a className="btn primary" href={due ? '#/review' : '#/review?mode=ahead'}>
              {due ? `Review ${Math.min(due, 8)}` : 'Practice'}
            </a>
          )}
        </div>
      </div>
      <Segmented
        label="Words view"
        value={tab}
        onChange={(t) => go(t === 'sets' ? '/words?tab=sets' : '/words')}
        options={[
          ['mine', 'My words'],
          ['sets', 'Study sets'],
        ]}
      />
      {tab === 'sets' ? <Sets /> : <Mine ws={ws} />}
    </main>
  );
}

function Mine({ ws }: { ws: Word[] }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filter>('all');
  const [sort, setSort] = useState('recent');
  const [open, setOpen] = useState<string>();
  const toast = useToast();
  if (!ws.length)
    return (
      <Empty
        title="No saved words yet"
        action={
          <div className="row center wrap">
            <a className="btn primary" href="#/">
              Start reading
            </a>
            <a className="btn" href="#/words?tab=sets">
              Browse study sets
            </a>
          </div>
        }
      >
        Tap a word in any book and save it. Saved words follow you across every book.
      </Empty>
    );
  const n = fold(q.toLowerCase().trim());
  const list = ws
    .filter((w) =>
      f === 'all' ? true : f === 'due' ? isDue(w) : f === 'known' ? status(w) === 'known' : status(w) !== 'known',
    )
    .filter((w) => !n || fold(`${w.lemma} ${w.gloss}`.toLowerCase()).includes(n))
    .sort((a, b) =>
      sort === 'az'
        ? a.lemma.localeCompare(b.lemma)
        : sort === 'weak'
          ? a.stage - b.stage || b.wrong - a.wrong
          : b.added - a.added,
    );
  return (
    <section className="stack">
      <div className="filters">
        <div className="search">
          <Search size={16} />
          <input
            type="search"
            placeholder="Search your words"
            aria-label="Search your words"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Segmented
          label="Filter"
          value={f}
          onChange={setF}
          options={[
            ['all', 'All'],
            ['due', 'Due'],
            ['learning', 'Learning'],
            ['known', 'Known'],
          ]}
        />
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="recent">Newest</option>
          <option value="weak">Weakest</option>
          <option value="az">A–Z</option>
        </select>
        <button type="button" className="btn" onClick={() => download('lahilo-words.csv', toCsv(ws), 'text/csv')}>
          <Download size={16} /> CSV
        </button>
      </div>
      {!list.length && <Empty title="No words match">Try a different filter.</Empty>}
      <ul className="vocab">
        {list.map((w) => {
          const gap = blank(w.context);
          const isOpen = open === w.key;
          return (
            <li key={w.key}>
              <button
                type="button"
                className="vocab-row"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? undefined : w.key)}
              >
                <b lang={w.lang}>{w.lemma}</b>
                <span className="grow muted ellipsis">{w.gloss}</span>
                <Strength stage={w.stage} />
                <small className={`due-l ${isDue(w) ? 'is-due' : 'muted'}`}>{dueLabel(w)}</small>
              </button>
              {isOpen && (
                <div className="vocab-more stack">
                  <div className="row">
                    <Speak text={w.lemma} lang={w.lang} />
                    <span className="muted">
                      {POS_NAMES[w.pos] ?? 'word'} · seen {w.seen}× · {w.right} right, {w.wrong} missed
                    </span>
                  </div>
                  {gap && (
                    <blockquote>
                      <p lang={w.lang}>
                        {gap.before}
                        <mark>{gap.form}</mark>
                        {gap.after}
                      </p>
                      {w.context?.translation && <p className="muted">{w.context.translation}</p>}
                      {w.context?.bookId && (
                        <a href={`#/book/${encodeURIComponent(w.context.bookId)}`} className="small-link">
                          {w.context.bookTitle}
                        </a>
                      )}
                    </blockquote>
                  )}
                  <div className="row wrap">
                    <input
                      className="grow"
                      aria-label="Meaning"
                      defaultValue={w.gloss}
                      maxLength={100}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v && v !== w.gloss) actions.update(w.key, (x) => ({ ...x, gloss: v }));
                      }}
                    />
                    {status(w) === 'known' ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => actions.update(w.key, (x) => ({ ...x, stage: 1, due: Date.now() }))}
                      >
                        Relearn
                      </button>
                    ) : (
                      <button type="button" className="btn" onClick={() => actions.update(w.key, (x) => markKnown(x))}>
                        <Check size={16} /> I know this
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn danger"
                      onClick={() => {
                        actions.remove(w.key);
                        toast(`Removed “${w.lemma}”`, { label: 'Undo', run: () => actions.restore(w) });
                      }}
                    >
                      <Trash2 size={16} /> Remove
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const THEMES: { id: string; name: string; en: string[] }[] = [
  {
    id: 'food',
    name: 'Food and drink',
    en: 'bread cheese water milk apple egg rice meat fish coffee wine sugar salt soup tomato breakfast lunch dinner hungry cook eat drink'.split(
      ' ',
    ),
  },
  {
    id: 'home',
    name: 'Around the house',
    en: 'house door window table chair bed kitchen room floor wall key garden stairs roof bathroom mirror sleep clean open close'.split(
      ' ',
    ),
  },
  {
    id: 'family',
    name: 'People and family',
    en: 'mother father brother sister son daughter friend family child woman man husband wife grandfather grandmother neighbor uncle aunt baby'.split(
      ' ',
    ),
  },
  {
    id: 'travel',
    name: 'Travel and town',
    en: 'train street city ticket station map bridge road car bus airport hotel beach mountain river left right near far travel arrive'.split(
      ' ',
    ),
  },
  {
    id: 'nature',
    name: 'Nature and weather',
    en: 'sun moon rain wind snow tree flower sky sea river forest fire stone cloud star dog cat bird horse summer winter'.split(
      ' ',
    ),
  },
  {
    id: 'feel',
    name: 'Feelings',
    en: 'happy sad afraid angry tired love hope fear joy proud calm worry laugh cry smile sorry lonely surprised'.split(
      ' ',
    ),
  },
  {
    id: 'verbs',
    name: 'Everyday verbs',
    en: 'go come eat drink speak read write buy sell find lose give take open close wait help learn remember forget understand need want'.split(
      ' ',
    ),
  },
];

type SetWord = { lemma: string; gloss: string; pos: Pos };

function usable(lex: Lexicon, lemma: string): SetWord | undefined {
  const s = lex.senses(lemma)[0];
  if (!s || !lex.isStudyWord(lemma)) return undefined;
  return { lemma, gloss: s.gloss, pos: s.pos };
}

function buildSets(lex: Lexicon, enLex: Lexicon | undefined) {
  // Lead with hand-checked words, then continue down the frequency list.
  const core = new Set(lex.core);
  const keys = [...lex.ranks.keys()];
  const lead = keys.filter((w) => core.has(w) && (lex.rank(w) ?? 0) > 60).slice(0, 750);
  const led = new Set(lead);
  const ranked = [...lead, ...keys.filter((w) => !led.has(w))]
    .map((w) => usable(lex, w))
    .filter((w): w is SetWord => !!w && (lex.rank(w.lemma) ?? 0) > 60);
  const bands = [
    [0, 250],
    [250, 750],
    [750, 1500],
    [1500, 3000],
  ].map(([a, b], i) => ({
    id: `f${i}`,
    name: ['Core 250', 'Next 500', 'Building up: 750–1,500', 'Stretching: 1,500–3,000'][i],
    group: 'By frequency',
    words: ranked.slice(a, b),
  }));
  const themes = THEMES.map((t) => {
    const seen = new Set<string>();
    const words: SetWord[] = [];
    for (const en of t.en) {
      let lemma: string | undefined = en;
      if (lex.from !== 'en') {
        const senses = enLex?.senses(en) ?? [];
        const want = t.id === 'verbs' ? 'v' : undefined;
        const s = senses.find((s) =>
          want
            ? s.pos === want
            : 'na'.includes(s.pos) ||
              (t.id === 'feel' && s.pos === 'v') ||
              (t.id === 'food' && s.pos === 'v') ||
              (t.id === 'home' && s.pos === 'v') ||
              (t.id === 'travel' && 'vd'.includes(s.pos)),
        );
        lemma = s?.gloss.split(',')[0].trim().toLowerCase();
      }
      const w = lemma && !lemma.includes(' ') ? usable(lex, lemma) : undefined;
      if (w && !seen.has(w.lemma)) {
        seen.add(w.lemma);
        words.push(w);
      }
    }
    return { id: t.id, name: t.name, group: 'By topic', words };
  }).filter((t) => t.words.length >= 6);
  return [...themes, ...bands];
}

function Sets() {
  const { settings } = useStore();
  const { lex, error, retry } = useLexicon(settings.learn, settings.know);
  const en = useLexicon('en', settings.learn === 'en' ? settings.know : settings.learn);
  const sets = useMemo(
    () => (lex && (en.lex || en.error) ? buildSets(lex, en.lex) : undefined),
    [lex, en.lex, en.error],
  );
  const [sel, setSel] = useState<string>();
  if (error) return <ErrorState title="Couldn’t load the dictionary" retry={retry} />;
  if (!sets || !lex) return <Loading label="Loading study sets" />;
  const suggested = `f${Math.min(3, [600, 1200, 2500].filter((v) => LEVEL_VOCAB[settings.level] > v).length)}`;
  const cur = sets.find((s) => s.id === sel);
  if (cur) return <SetDetail set={cur} lang={lex.from} to={lex.to} back={() => setSel(undefined)} />;
  return (
    <div className="stack">
      {['By topic', 'By frequency'].map((g) => (
        <section key={g}>
          <h2>{g}</h2>
          <div className="set-grid">
            {sets
              .filter((s) => s.group === g)
              .map((s) => (
                <SetTile
                  key={s.id}
                  set={s}
                  lang={lex.from}
                  to={lex.to}
                  suggested={s.id === suggested}
                  open={() => setSel(s.id)}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

type WSet = { id: string; name: string; words: SetWord[] };

function SetTile({
  set,
  lang,
  to,
  suggested,
  open,
}: {
  set: WSet;
  lang: Lang;
  to: Lang;
  suggested: boolean;
  open: () => void;
}) {
  const { words } = useStore();
  const have = set.words.filter((w) => words[wordKey(lang, to, w.lemma)]).length;
  return (
    <button type="button" className="set-tile" onClick={open}>
      <strong>{set.name}</strong>
      <span className="muted" lang={lang}>
        {set.words
          .slice(0, 4)
          .map((w) => w.lemma)
          .join(', ')}
        …
      </span>
      <small>
        {have} of {set.words.length} saved {suggested && <span className="tag tag-know">For your level</span>}
      </small>
    </button>
  );
}

function SetDetail({ set, lang, to, back }: { set: WSet; lang: Lang; to: Lang; back: () => void }) {
  const { words } = useStore();
  const toast = useToast();
  const [limit, setLimit] = useState(30);
  const fresh = set.words.filter((w) => !words[wordKey(lang, to, w.lemma)]);
  const batch = fresh.slice(0, 10);
  return (
    <section className="stack">
      <button type="button" className="link" onClick={back}>
        ← All sets
      </button>
      <div className="row between wrap">
        <h2>{set.name}</h2>
        <button
          type="button"
          className="btn primary"
          disabled={!batch.length}
          onClick={() => {
            actions.saveMany(batch.map((w) => ({ ...w, lang, to })));
            toast(`Added ${batch.length} words`, { label: 'Review now', run: () => go('/review') });
          }}
        >
          {batch.length ? `Learn next ${batch.length}` : 'All saved'}
        </button>
      </div>
      <ul className="word-list">
        {set.words.slice(0, limit).map((w) => {
          const saved = words[wordKey(lang, to, w.lemma)];
          return (
            <li key={w.lemma}>
              <Speak text={w.lemma} lang={lang} />
              <span className="grow">
                <b lang={lang}>{w.lemma}</b>
                <small className="muted">{shortGloss(w.gloss)}</small>
              </span>
              {saved ? (
                <Strength stage={saved.stage} />
              ) : (
                <>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => {
                      const k = markKnown(newWord({ ...w, lang, to }));
                      store.set((s) => ({ ...s, words: { ...s.words, [k.key]: k } }));
                    }}
                  >
                    Know it
                  </button>
                  <button
                    type="button"
                    className="icon-btn bordered"
                    aria-label={`Save ${w.lemma}`}
                    onClick={() => actions.save({ ...w, lang, to })}
                  >
                    <Plus size={16} />
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {limit < set.words.length && (
        <button type="button" className="btn" onClick={() => setLimit(limit + 50)}>
          Show more
        </button>
      )}
    </section>
  );
}
