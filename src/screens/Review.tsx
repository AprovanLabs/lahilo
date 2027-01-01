import { X } from 'lucide-react';
import { useState } from 'react';
import { poolFor, useLexicon } from '../app/data';
import { hasInstalledVoice } from '../app/device';
import { ExerciseCard } from '../app/Exercise';
import { actions, store, useRoute, useStore } from '../app/store';
import { Bar, Empty, ErrorState, Loading, Strength } from '../app/ui';
import type { Lexicon } from '../core/lexicon';
import { myWords, weakWords } from '../core/plan';
import { buildExercise, type Exercise } from '../core/quiz';
import { dueLabel, type Grade, isDue, queue, type Word } from '../core/srs';

export function ReviewScreen() {
  const { settings } = useStore();
  const { query } = useRoute();
  const mode = query.get('mode') ?? 'due';
  const { lex, error, retry } = useLexicon(settings.learn, settings.know);
  const [round, setRound] = useState(0);
  const [againMode, setAgainMode] = useState('ahead');
  if (error) return <ErrorState title="Couldn’t load the dictionary" retry={retry} />;
  if (!lex) return <Loading />;
  return (
    <Session
      key={`${mode}:${round}:${lex.from}`}
      lex={lex}
      mode={round ? againMode : mode}
      again={(m = 'ahead') => {
        setAgainMode(m);
        setRound(round + 1);
      }}
    />
  );
}

function Session({ lex, mode, again }: { lex: Lexicon; mode: string; again: (mode?: string) => void }) {
  const state = useStore();
  const [seed] = useState(() => String(Date.now()));
  const make = (w: Word, i: number, retry = false): Exercise =>
    buildExercise(
      { id: w.key, lemma: w.lemma, gloss: w.gloss, pos: w.pos, stage: retry ? 0 : w.stage, context: w.context },
      poolFor(lex),
      seed + (retry ? 'r' : ''),
      { index: i, listen: !retry && hasInstalledVoice(lex.from) },
    );
  const [deck, setDeck] = useState(() => {
    const ws = myWords(store.state);
    const pick = mode === 'weak' ? weakWords(ws, 8) : queue(ws, Date.now(), 8, mode === 'ahead');
    return pick.map((w, i) => ({ ex: make(w, i), retry: false }));
  });
  const [i, setI] = useState(0);
  const [log, setLog] = useState<{ key: string; g: Grade }[]>([]);
  const all = myWords(state);

  if (!deck.length) {
    const soonest = [...all].sort((a, b) => a.due - b.due)[0];
    return (
      <main className="narrow">
        <h1>Review</h1>
        {all.length ? (
          <Empty
            title={mode === 'weak' ? 'No trouble spots' : 'You’re all caught up'}
            action={
              <div className="row center wrap">
                <button type="button" className="btn primary" onClick={() => again()}>
                  Practice anyway
                </button>
                <a className="btn" href="#/">
                  Keep reading
                </a>
              </div>
            }
          >
            Next review: {dueLabel(soonest).toLowerCase()}.
          </Empty>
        ) : (
          <Empty
            title="Nothing to review yet"
            action={
              <div className="row center wrap">
                <a className="btn primary" href="#/">
                  Find something to read
                </a>
                <a className="btn" href="#/words?tab=sets">
                  Add a starter set
                </a>
              </div>
            }
          >
            Save words while you read and they’ll come back here, in the sentences where you found them.
          </Empty>
        )}
      </main>
    );
  }

  if (i >= deck.length) {
    const right = log.filter((l) => l.g !== 'again').length;
    const left = all.filter((w) => isDue(w) && !log.some((l) => l.key === w.key)).length;
    return (
      <main className="narrow summary">
        <p className="eyebrow">Review complete</p>
        <h1>
          {right} of {log.length} on the first try
        </h1>
        <p className="lead">
          {right === log.length
            ? 'Clean sweep. These words will rest a little longer.'
            : 'The ones you missed will come back soon.'}
        </p>
        <ul className="plain-list panel">
          {log.map((l) => {
            const w = state.words[l.key];
            return (
              w && (
                <li key={l.key} className="row between">
                  <span>
                    <b lang={w.lang}>{w.lemma}</b> <span className="muted">{w.gloss}</span>
                  </span>
                  <span className="row tight">
                    <Strength stage={w.stage} />
                    <small className="muted due-l">{dueLabel(w)}</small>
                  </span>
                </li>
              )
            );
          })}
        </ul>
        <div className="row wrap">
          <a className="btn primary big" href="#/">
            Back to reading
          </a>
          <button type="button" className="btn big" onClick={() => again(left ? 'due' : 'ahead')}>
            {left ? `Keep going (${left} due)` : 'Another round'}
          </button>
        </div>
      </main>
    );
  }

  const cur = deck[i];
  return (
    <main className="narrow quiz-page">
      <div className="row quiz-top">
        <a className="icon-btn" href="#/words" aria-label="Leave review">
          <X size={20} />
        </a>
        <Bar value={i / deck.length} label="Review progress" />
        <span className="muted">
          {i + 1}/{deck.length}
        </span>
      </div>
      {cur.retry && <p className="tag retry-tag">One more try</p>}
      <ExerciseCard
        key={i}
        ex={cur.ex}
        lang={lex.from}
        to={lex.to}
        onAnswer={(g) => {
          if (!cur.retry) {
            actions.grade(cur.ex.item.id, g, 8);
            setLog((l) => [...l, { key: cur.ex.item.id, g }]);
          } else if (g !== 'again') actions.update(cur.ex.item.id, (w) => ({ ...w, due: Date.now() + 10 * 60_000 }));
        }}
        onDone={(g) => {
          const w = store.state.words[cur.ex.item.id];
          if (g === 'again' && !cur.retry && w) setDeck((d) => [...d, { ex: make(w, d.length, true), retry: true }]);
          setI(i + 1);
        }}
      />
    </main>
  );
}
