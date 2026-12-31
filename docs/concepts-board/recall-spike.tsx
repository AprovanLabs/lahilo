// Try the first proposed experiment: recall a saved word before seeing it, then review words in their sentences.
import { useState } from 'react';

// Sentences from the opening of La Odisea. Meanings come from Lahilo's
// Spanish to English dictionary.
const WORDS = [
  { word: 'ingenio', before: 'Háblame, Musa, de aquel varón de multiforme ', after: '…', meaning: 'genius; mind' },
  { word: 'costumbres', before: '…vió las poblaciones y conoció las ', after: ' de muchos hombres.', meaning: 'customs, traditions; habits' },
  { word: 'patria', before: '…procuraba salvar su vida y la vuelta de sus compañeros á la ', after: '.', meaning: 'fatherland' },
];
type Word = (typeof WORDS)[number];

const css = `
*{box-sizing:border-box}
body{margin:0;background:#f1f5f9;color:#020817;font:16px/1.5 ui-sans-serif,system-ui,sans-serif}
button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0}
button:focus-visible{outline:2px solid #0f172a;outline-offset:2px}
.wrap{max-width:460px;margin:0 auto;padding:12px}
.tabs{display:flex;gap:4px;background:#e2e8f0;border-radius:8px;padding:4px;margin-bottom:12px}
.tabs button{flex:1;border-radius:6px;padding:5px;font-size:14px;color:#475569}
.tabs button[aria-pressed=true]{background:#fff;color:#020817;font-weight:600}
.panel{background:#fff;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.1);padding:14px 16px;min-height:0;display:flex;flex-direction:column;gap:12px}
.head{display:flex;justify-content:space-between;font-weight:800;font-size:18px}
.text{line-height:28px}
.w{background:#8fe78a;border-radius:6px;padding:2px 4px}
.w[aria-pressed=true]{box-shadow:inset 0 0 0 2px #0f172a}
.blank{display:inline-block;min-width:80px;border-bottom:2px solid #bd99fe;text-align:center;font-weight:700;line-height:24px}
.ask{margin-top:auto;border-radius:8px;padding:12px 14px;box-shadow:0 4px 18px rgba(15,23,42,.18);font-size:15px}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.acts button{background:#e2e8f0;border-radius:6px;padding:5px 12px;font-size:14px;font-weight:600}
.acts button.yes{background:#8fe78a}
.small{margin:8px 0 0;color:#64748b;font-size:13px}
`;

function Ask({ w, grade }: { w: Word; grade: (knew: boolean) => void }) {
  const [shown, show] = useState(false);
  return (
    <div className="ask">
      <b>What did “{w.word}” mean?</b>
      {shown && <div>{w.meaning}</div>}
      <div className="acts">
        {!shown && <button onClick={() => show(true)}>Show definition</button>}
        <button className="yes" onClick={() => grade(true)}>Knew it</button>
        <button onClick={() => grade(false)}>Still learning</button>
      </div>
    </div>
  );
}

function Review({ w, grade }: { w: Word; grade: (knew: boolean) => void }) {
  const [shown, show] = useState(false);
  return (
    <>
      <div className="text">
        {w.before}<span className="blank">{shown ? w.word : ' '}</span>{w.after}
      </div>
      <div className="ask">
        {shown ? <b>{w.meaning}</b> : <b>Which word is missing?</b>}
        <div className="acts">
          {shown ? (
            <>
              <button className="yes" onClick={() => grade(true)}>Knew it</button>
              <button onClick={() => grade(false)}>Still learning</button>
            </>
          ) : <button onClick={() => show(true)}>Show the word</button>}
        </div>
      </div>
    </>
  );
}

export default function RecallSpike() {
  const [tab, setTab] = useState<'read' | 'review'>('read');
  const [open, setOpen] = useState<Word | null>(WORDS[0]);
  const [at, setAt] = useState(0);
  const [grades, setGrades] = useState<Record<string, boolean>>({});
  const grade = (w: Word, knew: boolean) => setGrades({ ...grades, [w.word]: knew });
  const known = Object.values(grades).filter(Boolean).length;
  const cur = WORDS[at];
  return (
    <div className="wrap">
      <style>{css}</style>
      <div className="tabs">
        <button aria-pressed={tab === 'read'} onClick={() => setTab('read')}>Recall while reading</button>
        <button aria-pressed={tab === 'review'} onClick={() => setTab('review')}>Review 3 words</button>
      </div>
      <div className="panel">
        {tab === 'read' ? (
          <>
            <div className="head">La Odisea</div>
            <div className="text">
              {WORDS.map((w) => (
                <span key={w.word}>
                  {w.before}<button className="w" aria-pressed={open === w} onClick={() => setOpen(open === w ? null : w)}>{w.word}</button>{w.after}{' '}
                </span>
              ))}
            </div>
            {open ? <Ask key={open.word} w={open} grade={(k) => { grade(open, k); setOpen(null); }} /> : <div className="small">Tap a saved word to try recalling it.</div>}
          </>
        ) : cur ? (
          <>
            <div className="head">Review <span>{at + 1} / {WORDS.length}</span></div>
            <Review key={cur.word} w={cur} grade={(k) => { grade(cur, k); setAt(at + 1); }} />
          </>
        ) : (
          <>
            <div className="head">Review done</div>
            <div>You knew {known} of {WORDS.length} words.</div>
            <div className="acts"><button onClick={() => { setAt(0); setGrades({}); }}>Start over</button></div>
          </>
        )}
      </div>
      <p className="small">Concept prototype of proposals A2 and A3. Graded {Object.keys(grades).length}, knew {known}.</p>
    </div>
  );
}
