import { ArrowRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLexicon } from '../app/data';
import { actions } from '../app/store';
import { Loading } from '../app/ui';
import { LEVEL_VOCAB } from '../core/analyze';
import { shortGloss } from '../core/lexicon';
import { rng, shuffle } from '../core/text';
import { LANG_NAMES, LANG_NATIVE, LANGS, type Lang, LEVEL_NAMES, LEVELS, type Level } from '../core/types';

const BLURBS: Record<Level, string> = {
  A1: 'I know a few words and phrases.',
  A2: 'I can follow simple everyday texts.',
  B1: 'I can read straightforward stories.',
  B2: 'I can read most articles and some novels.',
  C1: 'I read literature with occasional help.',
};

export function Welcome() {
  const [step, setStep] = useState(0);
  const [learn, setLearn] = useState<Lang>('es');
  const [know, setKnow] = useState<Lang>('en');
  const [placing, setPlacing] = useState(false);
  const done = (level: Level) => actions.settings({ learn, know, level, onboarded: true });

  return (
    <main className="welcome">
      <div className="welcome-art">
        <img src="/art/voyages.jpg" alt="A purple ship and a green ship rising from an open book" />
      </div>
      <div className="welcome-body">
        <img className="logo" src="/brand/logo-6x.png" alt="lahilo" />
        {step === 0 && (
          <div className="stack loose">
            <div>
              <h1>Learn a language by reading it.</h1>
              <p className="lead">
                Tap any word for its meaning, keep the translation one tap away, and remember new words in the sentences
                where you met them.
              </p>
            </div>
            <fieldset className="choices">
              <legend>I want to learn</legend>
              {LANGS.map((l) => (
                <button
                  type="button"
                  key={l}
                  className="choice learn"
                  aria-pressed={learn === l}
                  onClick={() => {
                    setLearn(l);
                    if (l === know) setKnow(l === 'en' ? 'es' : 'en');
                  }}
                >
                  <strong>{LANG_NATIVE[l]}</strong>
                  <small>{LANG_NAMES[l]}</small>
                </button>
              ))}
            </fieldset>
            <label className="field narrow-f">
              <span>Show translations in</span>
              <select value={know} onChange={(e) => setKnow(e.target.value as Lang)}>
                {LANGS.filter((l) => l !== learn).map((l) => (
                  <option key={l} value={l}>
                    {LANG_NAMES[l]}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <button type="button" className="btn primary big" onClick={() => setStep(1)}>
                Continue <ArrowRight size={18} />
              </button>
            </div>
            <p className="muted small">
              No account needed. Your reading stays on this device. <a href="#/privacy">Privacy policy</a>
            </p>
          </div>
        )}
        {step === 1 && !placing && (
          <div className="stack">
            <h1>How well do you read {LANG_NAMES[learn]}?</h1>
            <div className="level-list">
              {LEVELS.map((l) => (
                <button type="button" key={l} className="choice" onClick={() => done(l)}>
                  <b>{l}</b>
                  <span>
                    <strong>{LEVEL_NAMES[l]}</strong>
                    <small>{BLURBS[l]}</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="row wrap">
              <button type="button" className="btn" onClick={() => setPlacing(true)}>
                Not sure? Take a one-minute check
              </button>
              <button type="button" className="link" onClick={() => setStep(0)}>
                Back
              </button>
            </div>
          </div>
        )}
        {placing && <Placement learn={learn} know={know} done={done} back={() => setPlacing(false)} />}
      </div>
    </main>
  );
}

function Placement({
  learn,
  know,
  done,
  back,
}: {
  learn: Lang;
  know: Lang;
  done: (l: Level) => void;
  back: () => void;
}) {
  const { lex, error } = useLexicon(learn, know);
  const items = useMemo(() => {
    if (!lex) return [];
    const rand = rng(Date.now());
    const core = new Set(lex.core);
    const ranked = [...lex.ranks.entries()].filter(([w]) => {
      const s = lex.senses(w)[0];
      return (
        lex.isStudyWord(w) &&
        'nva'.includes(s.pos) &&
        w.length > 3 &&
        s.gloss.length < 30 &&
        !s.gloss.toLowerCase().includes(w.slice(0, 4))
      );
    });
    return LEVELS.flatMap((lv, li) => {
      const target = LEVEL_VOCAB[lv];
      const inBand = shuffle(
        ranked.filter(([, r]) => r > target * 0.6 && r < target * 1.5),
        rand,
      );
      const vetted = inBand.filter(([w]) => core.has(w));
      const band = vetted.length >= 20 ? vetted : inBand;
      return band.slice(0, 2).map(([w], k) => {
        const answer = shortGloss(lex.senses(w)[0].gloss);
        const others = [...new Set(band.slice(2 + k * 5).map(([o]) => shortGloss(lex.senses(o)[0].gloss)))]
          .filter((g) => g !== answer)
          .slice(0, 3);
        return { w, li, answer, options: shuffle([answer, ...others], rand) };
      });
    });
  }, [lex]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [over, setOver] = useState(false);
  if (error)
    return (
      <div className="stack">
        <p>The check couldn’t load. Please pick a level instead.</p>
        <button type="button" className="btn" onClick={back}>
          Back
        </button>
      </div>
    );
  if (!lex) return <Loading />;
  if (over || i >= items.length) {
    const lv = LEVELS[Math.min(4, Math.floor(Math.max(0, score - 1) / 2))];
    return (
      <div className="stack">
        <p className="eyebrow">Suggested level</p>
        <h1>
          {lv} · {LEVEL_NAMES[lv]}
        </h1>
        <p className="lead">
          You knew {score} of {i} words. You can change your level any time in Settings.
        </p>
        <div className="row">
          <button type="button" className="btn primary big" onClick={() => done(lv)}>
            Start at {lv}
          </button>
          <button type="button" className="link" onClick={back}>
            Choose myself
          </button>
        </div>
      </div>
    );
  }
  const it = items[i];
  const answer = (ok: boolean) => {
    const m = ok ? 0 : misses + 1;
    if (ok) setScore(score + 1);
    setMisses(m);
    setI(i + 1);
    if (m >= 3) setOver(true);
  };
  return (
    <div className="stack">
      <p className="eyebrow">
        Word {i + 1} of {items.length}
      </p>
      <div className="prompt-word" lang={learn}>
        {it.w}
      </div>
      <div className="options">
        {it.options.map((o) => (
          <button type="button" key={o} className="option" onClick={() => answer(o === it.answer)}>
            {o}
          </button>
        ))}
      </div>
      <button type="button" className="link" onClick={() => answer(false)}>
        I don’t know
      </button>
    </div>
  );
}
