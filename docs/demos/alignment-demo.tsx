// See how Lahilo pairs chapters across two editions, using the importer's alignment rules.
import { useMemo, useState } from 'react';

// Each scenario lists, for every chapter of the shorter edition, the chapter
// of the longer one that scores highest.
const SCENARIOS: { name: string; about: string; cols: number; best: number[] }[] = [
  { name: 'Front matter', about: 'The longer edition opens with two extra sections, so every match shifts by two.', cols: 10, best: [3, 4, 5, 6, 7, 8, 9, 10] },
  { name: 'One stray match', about: 'Chapter 5 scores highest against chapter 1. That would cross earlier pairs, so its next best valid match is used.', cols: 9, best: [1, 2, 3, 4, 1, 6, 7, 8] },
  { name: 'Split chapter', about: 'Chapter 4 of the shorter edition spans two chapters of the longer one. One of them stays unpaired.', cols: 9, best: [1, 2, 3, 4, 6, 7, 8, 9] },
  { name: 'Noisy scores', about: 'Several chapters have misleading best matches. Long runs of consecutive matches are placed first.', cols: 10, best: [9, 2, 3, 4, 1, 6, 7, 8, 3] },
];

function scores(s: (typeof SCENARIOS)[number]): number[][] {
  return s.best.map((b, i) => {
    const truth = s.name === 'Front matter' ? i + 3 : s.name === 'Split chapter' ? b : i + 1;
    return Array.from({ length: s.cols }, (_, j) => {
      const c = j + 1;
      if (c === b) return 0.62 - (i % 3) * 0.04;
      const d = Math.abs(c - truth);
      return Math.max(0.03, 0.42 - d * 0.09 + ((i * 7 + j * 3) % 5) * 0.01);
    });
  });
}

// A port of map_consecutive_similarity from server/lahilo/language/similarity.py.
function align(m: number[][]): Record<number, number> {
  const best = m.map((r) => r.indexOf(Math.max(...r)));
  let runs: [number, number][][] = [];
  best.forEach((b, i) => {
    const last = runs[runs.length - 1];
    if (last && last[last.length - 1][1] + 1 === b) last.push([i, b]);
    else runs.push([[i, b]]);
  });
  const key = (r: [number, number][]) => (r.length > 1 ? r.length : m[r[0][0]][r[0][1]]);
  runs = [...runs].sort((a, b) => key(b) - key(a));
  const out: Record<number, number> = {};
  const used = new Set<number>();
  for (const run of runs)
    for (const [i, b] of run) {
      const keys = Object.keys(out).map(Number).sort((x, y) => x - y);
      const l = keys.filter((k) => k < i).pop();
      const r = keys.find((k) => k > i);
      const ok = (c: number) => !used.has(c) && (l === undefined || c > out[l]) && (r === undefined || c < out[r]);
      const order = m[i].map((_, c) => c).sort((x, y) => m[i][y] - m[i][x]);
      const pick = ok(b) ? b : order.find(ok);
      if (pick !== undefined) { out[i] = pick; used.add(pick); }
    }
  return out;
}

const css = `
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#020817;font:14px/1.45 ui-sans-serif,system-ui,sans-serif}
.wrap{padding:16px;max-width:760px;margin:0 auto}
.tabs{display:flex;flex-wrap:wrap;gap:4px;background:#f1f5f9;border-radius:6px;padding:4px;width:fit-content}
.tabs button{font:inherit;border:0;background:none;border-radius:4px;padding:4px 10px;color:#64748b;cursor:pointer}
.tabs button[aria-pressed=true]{background:#fff;color:#020817;box-shadow:0 1px 2px rgba(0,0,0,.1)}
.cols{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start}
table{border-collapse:separate;border-spacing:3px}
th{font-weight:500;color:#64748b;font-size:12px}
td{width:28px;height:28px;min-width:22px;border-radius:5px;text-align:center;font-weight:700;font-size:13px;position:relative}
td.best::after{content:'';position:absolute;inset:0;border:2px dashed #7c3aed;border-radius:5px}
td.on{background:#8fe78a!important}
.cap{font-size:12px;color:#64748b;margin:0 0 4px}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:#475569;margin-top:12px}
.legend i{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-1px;margin-right:5px}
@media(max-width:480px){.cols>div{max-width:100%;overflow-x:auto}td{width:22px;height:22px}}
`;

export default function AlignmentDemo() {
  const [n, setN] = useState(0);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const s = SCENARIOS[n];
  const m = useMemo(() => scores(s), [s]);
  const map = useMemo(() => align(m), [m]);
  const paired = new Set(Object.values(map));
  const step = 28;
  const y = (i: number) => 16 + i * step;
  return (
    <div className="wrap">
      <style>{css}</style>
      <div className="tabs">
        {SCENARIOS.map((x, i) => <button key={x.name} aria-pressed={i === n} onClick={() => { setN(i); setHover(null); }}>{x.name}</button>)}
      </div>
      <p>{s.about}</p>
      <div className="cols">
        <div>
          <p className="cap">Similarity. Rows are the shorter edition, columns the longer.</p>
          <table onMouseLeave={() => setHover(null)}>
            <thead><tr><th />{m[0].map((_, c) => <th key={c}>{c + 1}</th>)}</tr></thead>
            <tbody>
              {m.map((r, i) => {
                const b = r.indexOf(Math.max(...r));
                return (
                  <tr key={i}><th>{i + 1}</th>
                    {r.map((v, c) => (
                      <td key={c} className={`${map[i] === c ? 'on ' : ''}${b === c ? 'best' : ''}`} style={{ background: `rgba(189,153,254,${Math.min(1, v * 1.3)})` }} onMouseEnter={() => setHover([i, c])} onClick={() => setHover([i, c])}>{map[i] === c ? '✓' : ''}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="cap" aria-live="polite">{hover ? `Chapter ${hover[0] + 1} and chapter ${hover[1] + 1}: similarity ${m[hover[0]][hover[1]].toFixed(2)}` : 'Point at a cell to see its score.'}</p>
        </div>
        <div>
          <p className="cap">{Object.keys(map).length} pairs. {s.cols - paired.size} unpaired in the longer edition.</p>
          <svg width="220" height={s.cols * step + 6} role="img" aria-label="Lines joining paired chapters">
            {Object.entries(map).map(([i, c]) => <line key={i} x1="44" y1={y(+i)} x2="176" y2={y(c)} stroke="#475569" strokeWidth="1.5" />)}
            {m.map((_, i) => <g key={i}><rect x="4" y={y(i) - 10} width="40" height="20" rx="10" fill={map[i] === undefined ? '#e2e8f0' : '#bd99fe'} /><text x="24" y={y(i) + 4} textAnchor="middle" fontSize="12" fill={map[i] === undefined ? '#64748b' : '#fff'}>{i + 1}</text></g>)}
            {m[0].map((_, c) => <g key={c}><rect x="176" y={y(c) - 10} width="40" height="20" rx="10" fill={paired.has(c) ? '#8fe78a' : '#e2e8f0'} /><text x="196" y={y(c) + 4} textAnchor="middle" fontSize="12" fill={paired.has(c) ? '#000' : '#64748b'}>{c + 1}</text></g>)}
          </svg>
        </div>
      </div>
      <div className="legend">
        <span><i style={{ border: '2px dashed #7c3aed' }} />Highest score in the row</span>
        <span><i style={{ background: '#8fe78a' }} />Chosen pair</span>
        <span><i style={{ background: '#e2e8f0' }} />Unpaired chapter</span>
      </div>
    </div>
  );
}
