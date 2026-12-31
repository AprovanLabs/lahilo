// Try the Explore screen and see which books each language pair and filter returns.
import { useState } from 'react';

const LANGS = ['es-es', 'en-us', 'fr-fr'];
const NAMES: Record<string, string> = { 'es-es': 'Spanish', 'en-us': 'English', 'fr-fr': 'French' };
const PAIRS = ['es-es>en-us', 'fr-fr>en-us', 'en-us>es-es'];
const label = (l: string) => `${l.slice(0, 2)} ${l.slice(3).toUpperCase()}`;

type Book = { id: string; titles: Record<string, string>; author: string; level: number | null; demo?: boolean; started?: boolean };
const BOOKS: Book[] = [
  { id: 'odyssey', author: 'Homer', level: 2, demo: true, started: true, titles: { 'es-es': 'La Odisea', 'en-us': 'The Odyssey', 'fr-fr': "L'Odyssée" } },
  { id: 'dante', author: 'Dante Alighieri', level: 2, demo: true, titles: { 'es-es': 'La Divina Comedia', 'en-us': 'The Divine Comedy' } },
  { id: 'aesop', author: 'Aesop', level: 0, titles: { 'es-es': 'Fábulas de Esopo', 'en-us': "Aesop's Fables", 'fr-fr': "Fables d'Ésope" } },
  { id: 'candide', author: 'Voltaire', level: null, titles: { 'es-es': 'Cándido', 'fr-fr': 'Candide' } },
  { id: 'quixote', author: 'Miguel de Cervantes', level: 2, titles: { 'es-es': 'Don Quijote de la Mancha', 'en-us': 'Don Quixote', 'fr-fr': 'Don Quichotte' } },
  { id: 'perrault', author: 'Charles Perrault', level: 0, titles: { 'es-es': 'Cuentos de Perrault', 'fr-fr': 'Contes de Perrault', 'en-us': 'Tales of Mother Goose' } },
  { id: 'verne', author: 'Jules Verne', level: 1, titles: { 'fr-fr': 'Le Tour du monde en quatre-vingts jours', 'en-us': 'Around the World in Eighty Days' } },
  { id: 'cid', author: 'Anonymous', level: null, titles: { 'es-es': 'Cantar de mio Cid' } },
];

const css = `
*{box-sizing:border-box}
body{margin:0;background:#f1f5f9;color:#020817;font:15px/1.45 ui-sans-serif,system-ui,sans-serif}
button,select{font:inherit;color:inherit;cursor:pointer}
button:focus-visible,select:focus-visible{outline:2px solid #0f172a;outline-offset:2px}
.wrap{display:flex;flex-wrap:wrap;gap:20px;justify-content:center;padding:20px 12px}
.phone{width:384px;max-width:100%;background:#fff;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.1);padding:18px;height:560px;overflow:auto}
.langs{display:flex;align-items:flex-end;justify-content:center;gap:10px;margin-bottom:16px}
.langs label{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;color:#64748b}
select{border:0;border-radius:999px;padding:5px 12px;font-size:14px;font-weight:600}
.swap{border:0;background:none;font-size:20px;border-radius:8px;padding:0 8px}
.swap:hover{background:#e2e8f0}
h4{text-align:center;font-weight:500;margin:14px 0 8px}
.tabs{display:flex;width:fit-content;margin:0 auto 12px;background:#f1f5f9;border-radius:6px;padding:4px}
.tabs button{border:0;background:none;border-radius:4px;padding:4px 10px;font-size:13px;color:#64748b}
.tabs button[aria-pressed=true]{background:#fff;color:#020817;box-shadow:0 1px 2px rgba(0,0,0,.1)}
.book{background:#f8fafc;border-bottom:2px solid #e2e8f0;border-radius:4px;padding:10px 12px;margin-bottom:10px}
.book span.a{color:#64748b;font-size:14px}
.tags{display:flex;justify-content:flex-end;gap:6px;margin-top:4px}
.tag{border-radius:999px;padding:0 8px;font-size:11px;line-height:18px;background:#8fe78a;color:#000}
.tag.off{background:#e2e8f0;color:#64748b}
.banner{background:#fef08a;color:#854d0e;font:12px/1.4 ui-monospace,monospace;padding:8px 10px;border-radius:4px;margin-bottom:14px}
.side{width:230px;font-size:14px;color:#334155}
.side h3{margin:14px 0 6px;font-size:14px;color:#020817}
.side .tabs{margin:0}
.note{background:#fff;border-radius:8px;padding:10px 12px;margin-bottom:8px}
.warn{background:#fef3c7}
@media(max-width:650px){.side{width:384px;max-width:100%}}
`;

export default function ExploreDemo() {
  const [from, setFrom] = useState('es-es');
  const [to, setTo] = useState('en-us');
  const [beginner, setBeginner] = useState(false);
  const [visitor, setVisitor] = useState(false);
  const others = (b: Book) => Object.keys(b.titles).filter((l) => l !== from);
  const has = (b: Book) => Boolean(b.titles[to]);
  const inLang = BOOKS.filter((b) => b.titles[from]);
  const started = visitor ? [] : inLang.filter((b) => b.started && from === 'es-es' && to === 'en-us');
  const why = (b: Book) => {
    if (visitor) return b.demo ? '' : 'outside the demo collection';
    if (started.includes(b)) return '';
    const o = others(b);
    if (!o.length) return 'has no translation';
    if (o.length > 1 && !has(b)) return `has no ${NAMES[to]} edition`;
    if (beginner && b.level !== 0) return b.level === null ? 'has no difficulty rating' : 'is above beginner level';
    return '';
  };
  const shown = inLang.filter((b) => !why(b) && !started.includes(b)).sort((a, b) => +has(b) - +has(a));
  const hidden = inLang.filter((b) => why(b));
  const pick = (v: string, set: (l: string) => void, other: string, bg: string, fg: string, name: string) => (
    <label>{name}
      <select value={v} onChange={(e) => set(e.target.value)} style={{ background: bg, color: fg }}>
        {LANGS.filter((l) => l !== other).map((l) => <option key={l} value={l}>{label(l)}</option>)}
      </select>
    </label>
  );
  const entry = (b: Book, now = false) => (
    <div className="book" key={b.id}>
      <div>{b.titles[from]}</div>
      <span className="a">{b.author}</span>
      <div className="tags">
        {now && <span className="tag">Currently Reading</span>}
        <span className={has(b) ? 'tag' : 'tag off'}>{label(to)}</span>
      </div>
    </div>
  );
  return (
    <div className="wrap">
      <style>{css}</style>
      <div className="phone">
        {visitor && <div className="banner">Viewing the demo version of Lahilo.</div>}
        <div className="langs">
          {pick(from, setFrom, to, '#bd99fe', '#fff', 'Original language')}
          <button className="swap" aria-label="Swap languages" onClick={() => { setFrom(to); setTo(from); }}>⇄</button>
          {pick(to, setTo, from, '#8fe78a', '#000', 'Translation')}
        </div>
        {started.length > 0 && <><h4>Continue reading</h4>{started.map((b) => entry(b, true))}</>}
        <h4>Explore</h4>
        <div className="tabs">
          <button aria-pressed={beginner} onClick={() => setBeginner(true)}>Beginner</button>
          <button aria-pressed={!beginner} onClick={() => setBeginner(false)}>Intermediate/Advanced</button>
        </div>
        {shown.map((b) => entry(b))}
        {!shown.length && <p style={{ textAlign: 'center', color: '#64748b' }}>No books match.</p>}
      </div>
      <div className="side">
        <div className="tabs">
          <button aria-pressed={!visitor} onClick={() => setVisitor(false)}>Signed in</button>
          <button aria-pressed={visitor} onClick={() => setVisitor(true)}>Visitor</button>
        </div>
        <h3>What the rules did</h3>
        <div className="note">
          {visitor
            ? 'Visitors see the demo collection in the original language. The translation and the tabs change nothing.'
            : `Showing ${NAMES[from]} books with a ${NAMES[to]} edition, or with exactly one translation in any language.${beginner ? ' Only beginner books pass.' : ' This tab applies no difficulty filter.'}`}
        </div>
        {!PAIRS.includes(`${from}>${to}`) && <div className="note warn">There is no {NAMES[from]} to {NAMES[to]} dictionary, so word lookups would fail.</div>}
        {hidden.length > 0 && (
          <>
            <h3>Left out</h3>
            {hidden.map((b) => <div className="note" key={b.id}><b>{b.titles[from]}</b> {why(b)}.</div>)}
          </>
        )}
      </div>
    </div>
  );
}
