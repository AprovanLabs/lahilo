import { Check, Lightbulb, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { POS_NAMES } from '../core/lexicon';
import { blank, checkTyped, type Exercise, gradeFor, localHint, type Verdict } from '../core/quiz';
import type { Grade } from '../core/srs';
import type { Lang } from '../core/types';
import { askAi, isBuiltIn, useAi } from './data';
import { speak } from './device';
import { store } from './store';
import { Speak } from './ui';

type Props = {
  ex: Exercise;
  lang: Lang;
  to: Lang;
  onDone: (g: Grade, seconds: number) => void;
  onAnswer?: (g: Grade) => void;
  compact?: boolean;
  nextLabel?: string;
};

export function ExerciseCard({ ex, lang, to, onDone, onAnswer, compact, nextLabel = 'Continue' }: Props) {
  const [picked, setPicked] = useState<string>();
  const [verdict, setVerdict] = useState<Verdict>();
  const [typed, setTyped] = useState('');
  const [hint, setHint] = useState<string>();
  const [revealed, setRevealed] = useState(false);
  const start = useRef(Date.now());
  const result = useRef<Grade>('again');
  const nextRef = useRef<HTMLButtonElement>(null);
  const ai = useAi();
  const { item } = ex;
  const ctx = item.context;
  const gap = blank(ctx);
  const secs = () => (Date.now() - start.current) / 1000;

  const finish = (v: Verdict, choice?: string) => {
    if (verdict) return;
    setPicked(choice);
    setVerdict(v);
    result.current = gradeFor(ex.kind, v, Date.now() - start.current, !!hint);
    onAnswer?.(result.current);
  };

  useEffect(() => {
    if (verdict) nextRef.current?.focus({ preventScroll: true });
  }, [verdict]);

  useEffect(() => {
    if (ex.kind === 'listen') speak(item.lemma, lang, store.state.settings.speechRate);
  }, [ex.kind, item.lemma, lang]);

  const options = 'options' in ex ? ex.options : undefined;
  useEffect(() => {
    if (!options || verdict || compact) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const o = options[Number(e.key) - 1];
      if (o) finish(o === ex.answer ? 'exact' : 'wrong', o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const showHint = async () => {
    setHint(localHint(ex));
    if (ai.enabled && ctx?.bookId && (ex.kind === 'type' || ex.kind === 'recall')) {
      try {
        if (!(await isBuiltIn(ctx.bookId))) return;
        const r = await askAi({
          task: 'hint',
          from: lang,
          to,
          bookId: ctx.bookId,
          input: { word: item.lemma, answer: ex.answer, text: ctx.text },
        });
        setHint(ex.kind === 'type' ? `${r.output.hint} ${localHint(ex)}` : r.output.hint);
      } catch {
        /* keep the local hint */
      }
    }
  };

  const prompt = {
    choose: compact ? 'Quick check: what does this mean?' : 'What does this word mean?',
    cloze: 'Which word fits the gap?',
    listen: 'Listen and choose the meaning',
    type: 'Type the missing word',
    recall: 'Recall the meaning, then check',
  }[ex.kind];

  const gapView = 'before' in ex && (
    <p className="sentence" lang={lang}>
      {ex.before}
      <span className={`gap ${verdict ?? ''}`}>
        {verdict ? ex.answer : '\u00a0'.repeat(Math.min(12, ex.answer.length + 2))}
      </span>
      {ex.after}
    </p>
  );

  return (
    <div className={`exercise ${compact ? 'compact' : ''}`}>
      <p className="eyebrow">{prompt}</p>
      {(ex.kind === 'choose' || ex.kind === 'recall') && (
        <>
          <div className="row prompt-word">
            <span lang={lang}>{gap && ex.kind === 'choose' ? gap.form : item.lemma}</span>
            {!compact && <Speak text={item.lemma} lang={lang} />}
          </div>
          {gap && !compact && (
            <p className="sentence" lang={lang}>
              {gap.before}
              <mark>{gap.form}</mark>
              {gap.after}
            </p>
          )}
        </>
      )}
      {ex.kind === 'listen' && (
        <div className="row prompt-word">
          <button
            type="button"
            className="btn big"
            onClick={() => speak(item.lemma, lang, store.state.settings.speechRate)}
          >
            <Volume2 size={22} /> Play again
          </button>
          {verdict ? (
            <span lang={lang}>{item.lemma}</span>
          ) : (
            <button type="button" className="link" onClick={() => setHint(`The word is “${item.lemma}”.`)}>
              Can’t listen now
            </button>
          )}
        </div>
      )}
      {gapView}
      {'before' in ex && ctx?.translation && (
        <p className="sentence-tr" lang={to}>
          {ctx.translation.length > 240 ? `${ctx.translation.slice(0, 240)}…` : ctx.translation}
        </p>
      )}
      {ex.kind === 'type' && (
        <p className="muted">
          Meaning: <strong>{item.gloss}</strong> ({POS_NAMES[item.pos]})
        </p>
      )}

      {options && (
        <div className="options">
          {options.map((o, i) => {
            const cls = verdict ? (o === ex.answer ? 'right' : o === picked ? 'wrong' : 'dim') : '';
            return (
              <button
                type="button"
                key={o}
                className={`option ${cls}`}
                disabled={!!verdict}
                onClick={() => finish(o === ex.answer ? 'exact' : 'wrong', o)}
                lang={ex.kind === 'cloze' ? lang : to}
              >
                {!compact && <kbd>{i + 1}</kbd>}
                <span>{o}</span>
                {cls === 'right' && <Check size={18} />}
                {cls === 'wrong' && <X size={18} />}
              </button>
            );
          })}
        </div>
      )}

      {ex.kind === 'type' && !verdict && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) finish(checkTyped(typed, ex.answer, item.lemma));
          }}
        >
          <input
            className="grow"
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            aria-label="Your answer"
            placeholder="Your answer"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            lang={lang}
          />
          <button type="submit" className="btn primary" disabled={!typed.trim()}>
            Check
          </button>
        </form>
      )}

      {ex.kind === 'recall' &&
        (revealed ? (
          <>
            <p className="revealed" lang={to}>
              {ex.answer}
            </p>
            {ctx?.translation && <p className="sentence-tr">{ctx.translation}</p>}
            <div className="grades">
              {(
                [
                  ['again', 'Forgot'],
                  ['hard', 'Hard'],
                  ['good', 'Good'],
                  ['easy', 'Easy'],
                ] as [Grade, string][]
              ).map(([g, l]) => (
                <button
                  type="button"
                  key={g}
                  className={`btn grade-${g}`}
                  onClick={() => {
                    onAnswer?.(g);
                    onDone(g, secs());
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </>
        ) : (
          <button type="button" className="btn primary" onClick={() => setRevealed(true)}>
            Show meaning
          </button>
        ))}

      {hint && !verdict && <p className="hint">{hint}</p>}

      {!verdict && !revealed && ex.kind !== 'recall' && (
        <div className="row ex-tools">
          {!hint && ex.kind !== 'listen' && (
            <button type="button" className="link" onClick={showHint}>
              <Lightbulb size={15} /> Hint
            </button>
          )}
          <button type="button" className="link" onClick={() => finish('wrong')}>
            I don’t know
          </button>
        </div>
      )}

      {verdict && (
        <div className={`feedback ${verdict}`} role="status">
          <div>
            <strong>
              {verdict === 'exact'
                ? 'Correct'
                : verdict === 'close'
                  ? `Close. It’s spelled “${ex.answer}”`
                  : picked || typed
                    ? 'Not quite'
                    : 'Here it is'}
            </strong>
            <span>
              <b lang={lang}>{item.lemma}</b> — {item.gloss}
            </span>
            {!compact && ex.kind === 'choose' && ctx?.translation && ctx.translation.length < 200 && (
              <small>{ctx.translation}</small>
            )}
          </div>
          <button type="button" ref={nextRef} className="btn primary" onClick={() => onDone(result.current, secs())}>
            {nextLabel}
          </button>
        </div>
      )}
    </div>
  );
}
