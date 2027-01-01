import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { askAi, useAi, useLibrary } from '../app/data';
import { actions, useStore, useToast } from '../app/store';
import { OriginTag, Strength } from '../app/ui';
import type { AiTasks } from '../core/ai';
import { titleOf } from '../core/book';
import { localPlan, myWords, recommend, strain, streakDays, suggestedLevel, weakWords, week } from '../core/plan';
import { isDue, status } from '../core/srs';
import { LEVEL_NAMES, type Origin } from '../core/types';

export function ProgressPage() {
  const state = useStore();
  const { learn, know, level, dailyGoal } = state.settings;
  const { books } = useLibrary();
  const ai = useAi();
  const toast = useToast();
  const [coach, setCoach] = useState<{ out: AiTasks['plan']['out']; origin: Origin }>();
  const [busy, setBusy] = useState(false);
  const ws = myWords(state);
  const wk = week(state);
  const plan = localPlan(books, state);
  const sug = suggestedLevel(state);
  const right = ws.reduce((n, w) => n + w.right, 0);
  const total = right + ws.reduce((n, w) => n + w.wrong, 0);
  const read = wk.reduce((n, d) => n + d.words, 0);
  const finished = Object.values(state.progress).filter((p) => p.lang === learn && p.finished).length;
  const max = Math.max(dailyGoal, ...wk.map((d) => d.seconds / 60));
  const groups = (['new', 'learning', 'familiar', 'known'] as const).map(
    (g) => [g, ws.filter((w) => status(w) === g).length] as const,
  );
  const weak = weakWords(ws);
  const st = strain(state);

  const ask = async () => {
    setBusy(true);
    const stats = `saved=${ws.length} due=${ws.filter((w) => isDue(w)).length} known=${groups[3][1]} accuracy=${total ? Math.round((right / total) * 100) : 0} wordsRead=${read} lookupsPer100=${Math.round(st ?? 0)} goal=${dailyGoal}`;
    try {
      const r = await askAi({
        task: 'plan',
        from: learn,
        to: know,
        input: {
          level,
          stats,
          books: recommend(
            books.filter((b) => b.kind !== 'import'),
            state,
          )
            .slice(0, 8)
            .map((r) => ({ id: r.book.id, title: titleOf(r.book.title, learn), level: r.book.level })),
        },
      });
      setCoach({ out: r.output, origin: r.origin });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const coachBook = coach?.out.bookId && books.find((b) => b.id === coach.out.bookId);

  return (
    <main className="container mid stack loose">
      <div className="page-h">
        <div>
          <h1>Progress</h1>
          <p className="muted">
            Level {level} · {LEVEL_NAMES[level]}
          </p>
        </div>
      </div>
      <dl className="stats">
        {[
          ['Words read this week', read.toLocaleString('en')],
          ['Day streak', streakDays(state)],
          ['Recall accuracy', total ? `${Math.round((right / total) * 100)}%` : '—'],
          ['Books finished', finished],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <section className="panel stack">
        <div className="row between wrap">
          <h2>Your plan</h2>
          <OriginTag origin={coach?.origin ?? 'local'} />
        </div>
        <p>{coach?.out.summary ?? plan.summary}</p>
        {coach && (
          <ul className="advice">
            {coach.out.advice.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
        {coachBook && (
          <p>
            Suggested next read:{' '}
            <a href={`#/book/${encodeURIComponent(coachBook.id)}`}>{titleOf(coachBook.title, learn)}</a>
          </p>
        )}
        <ul className="steps">
          {plan.steps
            .filter((s) => s.kind !== 'level')
            .map((s) => (
              <li key={s.kind}>
                <a href={s.href}>
                  <span>
                    <strong>{s.title}</strong>
                    <small>{s.detail}</small>
                  </span>
                </a>
              </li>
            ))}
        </ul>
        {sug.why && (
          <div className="banner row between wrap">
            <span>{sug.why}</span>
            <button type="button" className="btn small" onClick={() => actions.settings({ level: sug.level })}>
              Switch to {sug.level}
            </button>
          </div>
        )}
        {ai.enabled && !coach && (
          <div>
            <button type="button" className="btn" disabled={busy} onClick={ask}>
              <Sparkles size={16} /> {busy ? 'Thinking…' : 'Get coaching tips'}
            </button>
          </div>
        )}
      </section>

      <div className="two-col even">
        <section className="panel">
          <h2>Minutes this week</h2>
          <div
            className="chart"
            role="img"
            aria-label={wk
              .map(
                (d) => `${d.date.toLocaleDateString('en', { weekday: 'short' })} ${Math.round(d.seconds / 60)} minutes`,
              )
              .join(', ')}
          >
            {wk.map((d) => (
              <div key={d.key} className="chart-col">
                <small>{Math.round(d.seconds / 60) || ''}</small>
                <i style={{ height: `${(d.seconds / 60 / max) * 100}%` }} />
                <span>{d.date.toLocaleDateString('en', { weekday: 'narrow' })}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h2>Vocabulary</h2>
          {ws.length ? (
            <>
              <div className="stackbar">
                {groups.map(([g, n]) => n > 0 && <i key={g} className={`g-${g}`} style={{ flex: n }} />)}
              </div>
              <ul className="legend">
                {groups.map(([g, n]) => (
                  <li key={g}>
                    <i className={`g-${g}`} /> {g[0].toUpperCase() + g.slice(1)} <b>{n}</b>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">Saved words will show up here as they grow stronger.</p>
          )}
        </section>
      </div>

      {weak.length > 0 && (
        <section className="panel">
          <div className="row between wrap">
            <h2>Words that need attention</h2>
            <a className="btn small" href="#/review?mode=weak">
              Practice these
            </a>
          </div>
          <ul className="word-list">
            {weak.map((w) => (
              <li key={w.key}>
                <span className="grow">
                  <b lang={learn}>{w.lemma}</b>
                  <small className="muted">
                    {w.gloss} · missed {w.wrong}×
                  </small>
                </span>
                <Strength stage={w.stage} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
