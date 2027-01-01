import { Bookmark, BookmarkCheck, Check, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { type Entry, POS_NAMES } from '../core/lexicon';
import { type Context, dueLabel, type Word, wordKey } from '../core/srs';
import type { Book, Lang, Origin, Sense } from '../core/types';
import { askAi, useAi } from './data';
import { actions, useStore, useToast } from './store';
import { OriginTag, Speak, Strength } from './ui';

export type Selection = {
  surface: string;
  entry?: Entry;
  phrase?: Entry;
  isName: boolean;
  context: Context;
  gate: boolean;
};

function freqLabel(rank?: number) {
  if (!rank) return undefined;
  if (rank <= 500) return 'Top 500 word';
  if (rank <= 1000) return 'Top 1,000 word';
  if (rank <= 3000) return 'Common word';
  if (rank <= 8000) return 'Less common';
  return 'Rare word';
}

export function WordCard({
  sel,
  lang,
  to,
  book,
  onClose,
  onReveal,
}: {
  sel: Selection;
  lang: Lang;
  to: Lang;
  book: Book;
  onClose: () => void;
  onReveal: () => void;
}) {
  const state = useStore();
  const toast = useToast();
  const ai = useAi(book);
  const [chosen, setChosen] = useState(0);
  const [why, setWhy] = useState<{ text: string; origin: Origin }>();
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState('');
  const [more, setMore] = useState(false);
  const e = sel.entry;
  const key = e ? wordKey(lang, to, e.lemma) : wordKey(lang, to, sel.surface.toLowerCase());
  const saved: Word | undefined = state.words[key];

  const close = (
    <button type="button" className="icon-btn" aria-label="Close definition" onClick={onClose}>
      <X size={18} />
    </button>
  );

  if (sel.gate && saved) {
    return (
      <div className="card-inner">
        <header className="row between">
          <h2 className="headword" lang={lang}>
            {sel.surface}
          </h2>
          {close}
        </header>
        <p className="gate-q">You saved this word. Do you remember what it means?</p>
        <div className="row wrap">
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              actions.grade(key, 'good');
              onReveal();
            }}
          >
            I think so, show me
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              actions.grade(key, 'again');
              onReveal();
            }}
          >
            I forgot
          </button>
        </div>
      </div>
    );
  }

  const save = (entry: Entry, sense: Sense, context = sel.context) => {
    actions.save({ lang, to, lemma: entry.lemma, gloss: sense.gloss, pos: sense.pos, context });
  };

  const askSense = async () => {
    if (!e) return;
    setBusy(true);
    try {
      const r = await askAi({
        task: 'sense',
        from: lang,
        to,
        bookId: book.id,
        input: { word: e.form, text: sel.context.text, senses: e.senses.map((s) => s.gloss) },
      });
      setChosen(r.output.index);
      if (r.output.index >= 3) setMore(true);
      setWhy({ text: r.output.why, origin: r.origin });
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const phraseKey = sel.phrase && wordKey(lang, to, sel.phrase.lemma);

  return (
    <div className="card-inner">
      <header className="row between top">
        <div>
          <div className="row tight">
            <h2 className="headword" lang={lang}>
              {e && !sel.isName ? e.lemma : sel.surface}
            </h2>
            <Speak text={e && !sel.isName ? e.lemma : sel.surface} lang={lang} />
          </div>
          {e && !sel.isName && (
            <p className="meta">
              {e.form !== e.lemma && (
                <span>
                  from <b lang={lang}>{e.form}</b>
                </span>
              )}
              {freqLabel(e.rank) && <span>{freqLabel(e.rank)}</span>}
            </p>
          )}
        </div>
        {close}
      </header>

      {sel.phrase && (
        <div className="phrase">
          <div>
            <span className="eyebrow">Expression</span>
            <p>
              <b lang={lang}>{sel.phrase.lemma}</b> — {sel.phrase.senses[0].gloss}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label={state.words[phraseKey!] ? 'Expression saved' : `Save ${sel.phrase.lemma}`}
            disabled={!!state.words[phraseKey!]}
            onClick={() => save(sel.phrase!, sel.phrase!.senses[0], { ...sel.context, form: sel.phrase!.lemma })}
          >
            {state.words[phraseKey!] ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
          </button>
        </div>
      )}

      {sel.isName ? (
        <p className="muted">
          <span className="tag">name</span> {e?.senses[0]?.pos === 'p' ? e.senses[0].gloss : 'This looks like a name.'}
        </p>
      ) : e ? (
        <>
          <ol className="senses">
            {e.senses.slice(0, more ? 8 : 3).map((s, i) => (
              <li key={s.gloss}>
                <button
                  type="button"
                  className={i === chosen ? 'on' : ''}
                  aria-pressed={i === chosen}
                  onClick={() => {
                    setChosen(i);
                    if (saved) actions.update(key, (w) => ({ ...w, gloss: s.gloss, pos: s.pos }));
                  }}
                >
                  <span className="pos">{POS_NAMES[s.pos]}</span>
                  <span className="gloss" lang={to}>
                    {s.gloss}
                  </span>
                  {s.note && <small>{s.note}</small>}
                  {s.inContext && <small className="ctx">Used in this passage</small>}
                </button>
              </li>
            ))}
          </ol>
          {e.senses.length > 3 && !more && (
            <button type="button" className="link" onClick={() => setMore(true)}>
              {e.senses.length - 3} more
            </button>
          )}
          {why && (
            <p className="why">
              <OriginTag origin={why.origin} /> {why.text}
            </p>
          )}
          {ai.enabled && e.senses.length > 1 && !why && (
            <button type="button" className="link" disabled={busy} onClick={askSense}>
              <Sparkles size={15} /> {busy ? 'Checking…' : 'Which meaning fits here?'}
            </button>
          )}
        </>
      ) : saved ? (
        <p className="revealed">{saved.gloss}</p>
      ) : (
        <form
          className="stack"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!custom.trim()) return;
            actions.save({
              lang,
              to,
              lemma: sel.surface.toLowerCase(),
              gloss: custom.trim(),
              pos: 'n',
              context: sel.context,
            });
            toast(`Saved “${sel.surface.toLowerCase()}”`);
          }}
        >
          <p className="muted">This word isn’t in the dictionary. You can add your own meaning.</p>
          {sel.context.translation && <p className="sentence-tr">{sel.context.translation}</p>}
          <div className="row">
            <input
              className="grow"
              value={custom}
              onChange={(ev) => setCustom(ev.target.value)}
              placeholder="Your meaning"
              aria-label="Your meaning"
              maxLength={80}
            />
            <button type="submit" className="btn primary" disabled={!custom.trim()}>
              Save
            </button>
          </div>
        </form>
      )}

      {saved ? (
        <div className="saved-row">
          <div className="row tight">
            <Check size={16} /> <strong>Saved</strong> <Strength stage={saved.stage} />{' '}
            <small className="muted">{dueLabel(saved)}</small>
          </div>
          <div className="row">
            {sel.context &&
              saved.reviewed &&
              Date.now() - saved.reviewed < 60_000 &&
              state.history.at(-1)?.key === key &&
              state.history.at(-1)?.grade === 'good' && (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    actions.grade(key, 'again');
                    toast('It will come back sooner');
                  }}
                >
                  Actually, I was wrong
                </button>
              )}
            <button
              type="button"
              className="link danger"
              onClick={() => {
                actions.remove(key);
                toast(`Removed “${saved.lemma}”`, { label: 'Undo', run: () => actions.restore(saved) });
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        e &&
        !sel.isName && (
          <button type="button" className="btn primary block" onClick={() => save(e, e.senses[chosen])}>
            <Bookmark size={16} /> Save word
          </button>
        )
      )}
    </div>
  );
}
