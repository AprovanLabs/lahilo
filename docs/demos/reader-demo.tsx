// Try the Lahilo reader: turn pages, look up words, save them, and flip to English.
import { useState } from 'react';

const TEXT = "Háblame, Musa, de aquel varón de multiforme ingenio que, después de destruir la sacra ciudad de Troya, anduvo peregrinando larguísimo tiempo, vió las poblaciones y conoció las costumbres de muchos hombres y padeció en su ánimo gran número de trabajos en su navegación por el ponto, en cuanto procuraba salvar su vida y la vuelta de sus compañeros á la patria. Mas ni aun así pudo librarlos, como deseaba, y todos perecieron por sus propias locuras. ¡Insensatos! Comiéronse las vacas del Sol, hijo de Hiperión; el cual no permitió que les llegara el día del regreso. ¡Oh diosa, hija de Júpiter!: cuéntanos aunque no sea más que una parte de tales cosas. Ya en aquel tiempo los que habían podido escapar de una muerte horrorosa estaban en sus hogares, salvos de los peligros de la guerra y del mar; y solamente Ulises, que tan gran necesidad sentía de restituirse á su patria y ver á su consorte, hallábase detenido en hueca gruta por Calipso, la ninfa veneranda, la divina entre las deidades, que anhelaba tomarlo por esposo. Con el transcurso de los años llegó por fin la época en que los dioses habían decretado que volviese á su patria, á Ítaca, aunque no por eso debía poner fin á sus trabajos, ni siquiera después de juntarse con los suyos. Y todos los dioses le compadecían, á excepción de Neptuno, que permaneció constantemente airado contra el divinal Ulises hasta que el héroe no arribó á su tierra.";
const ENGLISH = "Tell me, O Muse, of that ingenious hero who travelled far and wide after he had sacked the famous town of Troy. Many cities did he visit, and many were the nations with whose manners and customs he was acquainted; moreover he suffered much by sea while trying to save his own life and bring his men safely home; but do what he might he could not save his men, for they perished through their own sheer folly in eating the cattle of the Sun-god Hyperion; so the god prevented them from ever reaching home. Tell me, too, about all these things, oh daughter of Jove, from whatsoever source you may know them.\n\nSo now all who escaped death in battle or by shipwreck had got safely home except Ulysses, and he, though he was longing to return to his wife and country, was detained by the goddess Calypso, who had got him into a large cave and wanted to marry him. But as years went by, there came a time when the gods settled that he should go back to Ithaca; even then, however, when he was among his own people, his troubles were not yet over; nevertheless all the gods had now begun to pity him except Neptune, who still persecuted him without ceasing and would not let him get home.";
// word -> [dictionary headword, [part of speech, meaning], ...]
const DICT: Record<string, any[]> = {
  "háblame": ["hablar", ["vi", "to talk; to speak; to communicate using words"], ["vt", "to speak, a language"]],
  "musa": ["musa", ["f", "A poet's creative and poetic genius"], ["f", "poetry"], ["f", "Muse"]],
  "de": ["de", ["f", "Name of the letter d"], ["prep", "from"], ["prep", "of; ’s"]],
  "aquel": ["aquel", ["adj", "that, over there; implying some distance"], ["pron", "alternative spelling of aquél"]],
  "varón": ["varón", ["m", "person of male sex"]],
  "ingenio": ["ingenio", ["m", "genius"], ["m", "mind"]],
  "que": ["que", ["conj", "if I were you"], ["conj", "indicating a reason, roughly because"], ["conj", "indicating desire or permission"]],
  "después": ["después", ["adv", "after"], ["adv", "later"], ["adv", "next"]],
  "destruir": ["destruir", ["v", "to destroy"]],
  "la": ["la", ["art", "the"], ["m", "A, the musical note or key"], ["m", "la, sixth note of the scale"]],
  "sacra": ["sacro", ["adj", "sacral"], ["adj", "sacred"], ["m", "sacrum"]],
  "ciudad": ["ciudad", ["f", "city, large town"]],
  "troya": ["troya", ["prop", "Troy"]],
  "anduvo": ["andar", ["m", "behavior, manner"], ["m", "walk, pace, gait"], ["vr", "to go away, to leave"]],
  "peregrinando": ["peregrinar", ["v", "to peregrinate; to travel abroad"]],
  "larguísimo": ["larguísimo", ["adj", "endless, interminable"], ["adj", "superlative form of largo"]],
  "tiempo": ["tiempo", ["m", "tense"], ["m", "time"], ["m", "weather"]],
  "vió": ["vió", ["v", "obsolete spelling of vio"]],
  "las": ["las", ["art", "the"], ["pron", "Accusative of ellas and ustedes, when referring to more than one woman"], ["pron", "feminine plural pronoun"]],
  "poblaciones": ["población", ["f", "population"], ["f", "town, village"]],
  "y": ["y", ["conj", "and"], ["conj", "plus"], ["conj", "well"]],
  "conoció": ["conocer", ["v", "to get to know, become acquainted, with"], ["v", "to know, a person"]],
  "costumbres": ["costumbre", ["f", "custom, tradition"], ["f", "habit"]],
  "muchos": ["muchos", ["adj", "much; many, of something"]],
  "hombres": ["hombre", ["interj", "Hey!"], ["interj", "Man!"], ["interj", "Oh, come on! , ¡Si hombre!"]],
  "padeció": ["padecer", ["vt", "to suffer"]],
  "en": ["en", ["prep", "in, a language"], ["prep", "in, a time"], ["prep", "in, at, on"]],
  "su": ["su", ["adj", "apocopic form of suyo His, her, its, one's, their"], ["adj", "apocopic form of suyo Your"], ["adv", "About, approximately"]],
  "ánimo": ["ánimo", ["interj", "courage! keep your head up! good luck!"], ["m", "soul, spirit, mood"], ["m", "vigor"]],
  "gran": ["grande", ["adj", "aged, old"], ["adj", "big, large"], ["adj", "great"]],
  "número": ["número", ["m", "musical number"], ["m", "number, counting"]],
  "trabajos": ["trabajo", ["m", "work"], ["m", "work"]],
  "navegación": ["navegación", ["f", "navigation"], ["f", "sailing"]],
  "por": ["por", ["prep", "by"], ["prep", "due to"], ["prep", "for"]],
  "el": ["el", ["art", "Feminine singular definite article used before nouns which start with a stressed /a/:"], ["art", "Masculine singular definite article; the"]],
  "cuanto": ["cuanto", ["adj", "few; quite a few. A handful"], ["adj", "as much [of]; as many; however much; however many"], ["adj", "as many things or people, all"]],
  "procuraba": ["procurar", ["v", "to try, attempt"], ["v", "to obtain, acquire"], ["v", "to work as a procurator [attorney or agent]"]],
  "salvar": ["salvar", ["v", "to cover, a distance"], ["v", "to rescue"], ["v", "to save"]],
  "vida": ["vida", ["f", "a term of endearment; darling, sweetheart"], ["f", "life"], ["f", "life span; lifetime"]],
  "vuelta": ["vuelta", ["f", "return"], ["f", "tour, trip"], ["f", "turn"]],
  "sus": ["sus", ["adj", "Your"]],
  "compañeros": ["compañero", ["f", "colleague"], ["f", "comrade"], ["f", "fellow, companion"]],
  "á": ["á", ["prep", "obsolete spelling of a"]],
  "patria": ["patria", ["f", "fatherland"]],
  "mas": ["mas", ["conj", "but"], ["conj", "however"]],
  "ni": ["ni", ["conj", "Neither ... nor"], ["f", "nu; the Greek letter Ν, ν"]],
  "aun": ["aun", ["adv", "even"]],
  "así": ["así", ["adv", "like this; like that; as such; thus; so"]],
  "pudo": ["poder", ["m", "authorization"], ["m", "power, reign"], ["m", "proxy"]],
  "librarlos": ["librar", ["v", "to expel the placenta"], ["v", "to free, to exempt"], ["v", "to give birth"]],
  "como": ["como", ["adv", "as"], ["adv", "how"], ["adv", "like"]],
  "deseaba": ["desear", ["v", "to desire"], ["v", "to wish"]],
  "todos": ["todo", ["adj", "all"], ["adj", "every"], ["pron", "everything"]],
  "perecieron": ["perecer", ["v", "to die, to perish"], ["v", "to long for"]],
  "propias": ["propio", ["adj", "own, belonging to"], ["adj", "proper"], ["adj", "typical, characteristic"]],
  "locuras": ["locura", ["f", "an act of madness"], ["f", "madness"]],
  "insensatos": ["insensato", ["adj", "senseless, crazy, foolish, insensate"]],
  "comiéronse": ["comer", ["m", "eating, food"], ["v", "to eat away, corrode"], ["v", "to have sexual intercourse, because of similitude to coger"]],
  "vacas": ["vaca", ["f", "cow"], ["f", "leather"]],
  "del": ["del", ["contraction", "of the, from the, + a masculine noun in singular"]],
  "sol": ["sol", ["m", "sol, a colloid suspension of a solid in a liquid"], ["m", "daylight, time between sunrise and sunset"], ["m", "sol [musical note]"]],
  "hijo": ["hijo", ["f", "child, when the gender of the child is unknown"], ["f", "son"]],
  "cual": ["cual", ["adv", "like, as, in the manner of"]],
  "no": ["no", ["abbr", "number"], ["adv", "no"], ["adv", "not"]],
  "permitió": ["permitir", ["v", "to allow, to permit"]],
  "les": ["les", ["pron", "dative of ellos and ellas; to them, for them"], ["pron", "dative of ustedes; to you all, for you all, formal"]],
  "llegara": ["llegar", ["v", "to arrive, get, to"]],
  "día": ["día", ["m", "Period of daylight: day"], ["m", "Period of rotation of a planet: day, especially Earth's 24 hours day"]],
  "regreso": ["regreso", ["m", "return"]],
  "oh": ["oh", ["interj", "oh, expression of awe, surprise, pain or realization"]],
  "diosa": ["diosa", ["f", "goddess"]],
  "hija": ["hija", ["f", "daughter; feminine form of hijo"]],
  "júpiter": ["júpiter", ["prop", "tin"], ["prop", "Jupiter, god"], ["prop", "Jupiter, planet"]],
  "cuéntanos": ["contar", ["v", "to be, a certain number of years of age"], ["v", "to count; to tally"], ["v", "to have available"]],
  "aunque": ["aunque", ["conj", "and though; although; even though"], ["conj", "even if, irrespective of, followed by subjunctive verb form"]],
  "sea": ["ser", ["m", "A being, organism"], ["m", "Nature, essence"], ["m", "Value, worth"]],
  "más": ["más", ["adv", "else"], ["adv", "furthermore"], ["adv", "in addition"]],
  "una": ["una", ["art", "feminine form of un"], ["f", "feminine form of uno"], ["pron", "we"]],
  "parte": ["parte", ["f", "part, section, portion"], ["f", "place"], ["f", "side"]],
  "tales": ["tal", ["adj", "such"]],
  "cosas": ["cosa", ["f", "thing, living being or creature"], ["f", "thing, object"]],
  "ya": ["ya", ["adv", "already"], ["adv", "anymore; no longer"], ["adv", "yes"]],
  "los": ["los", ["art", "the"], ["pron", "Accusative of ellos and ustedes, when referring to more than one man"], ["pron", "Plural masculine or neuter pronoun, e.g. los que no hablan, \"those who do not speak\""]],
  "habían": ["habían", ["v", "There were"]],
  "podido": ["poder", ["m", "authorization"], ["m", "power, reign"], ["m", "proxy"]],
  "escapar": ["escapar", ["v", "to escape"]],
  "muerte": ["muerte", ["f", "death"]],
  "estaban": ["estar", ["vr", "To be, feel, Denotes a copula, in a transient fashion"], ["v", "to be"], ["v", "to be, Denotes a copula, in a transient fashion"]],
  "hogares": ["hogar", ["m", "hearth"], ["m", "home"], ["m", "housekeeping"]],
  "salvos": ["salvo", ["adj", "safe"], ["adv", "except, apart from"]],
  "peligros": ["peligro", ["m", "peril, danger"]],
  "guerra": ["guerra", ["f", "war, warfare"], ["prop", "Spanish surname"]],
  "mar": ["mar", ["m", "sea"], ["m", "seaside"]],
  "solamente": ["solamente", ["adv", "only, alone, merely"]],
  "ulises": ["ulises", ["prop", "The letter U in the Spanish phonetic alphabet"], ["prop", "Ulysses"]],
  "tan": ["tan", ["adv", "so, as"]],
  "necesidad": ["necesidad", ["f", "necessity"], ["f", "need"], ["f", "neediness, state of being in need"]],
  "sentía": ["sentir", ["vr", "to feel"], ["vt", "to feel"], ["vt", "to hear"]],
  "restituirse": ["restituir", ["v", "restore, bring back, return"]],
  "ver": ["ver", ["v", "to see"], ["v", "to watch"]],
  "hallábase": ["hallar", ["v", "to find"]],
  "detenido": ["detenido", ["adj", "arrested"], ["adj", "stopped"], ["adj", "thorough, careful"]],
  "hueca": ["hueco", ["adj", "hollow"], ["m", "hole, gap"], ["m", "hollow"]],
  "gruta": ["gruta", ["f", "grotto"]],
  "ninfa": ["ninfa", ["f", "nymph"]],
  "divina": ["divino", ["adj", "divine"], ["adj", "heavenly"]],
  "entre": ["entre", ["prep", "among, amongst"], ["prep", "between"]],
  "deidades": ["deidad", ["f", "deity"]],
  "anhelaba": ["anhelar", ["v", "to crave"], ["v", "to gasp"], ["v", "to pant"]],
  "tomarlo": ["tomar", ["v", "to drink, have, especially an alcoholic beverage"], ["v", "to take"], ["v", "to travel by means of"]],
  "esposo": ["esposo", ["f", "husband"]],
  "con": ["con", ["prep", "on"], ["prep", "with"]],
  "transcurso": ["transcurso", ["m", "course, passing"]],
  "años": ["año", ["m", "year"]],
  "llegó": ["llegar", ["v", "to arrive, get, to"]],
  "fin": ["fin", ["m", "purpose"], ["m", "end"]],
  "época": ["época", ["f", "epoch, era, age"], ["f", "period, of time"], ["f", "season, time"]],
  "dioses": ["dios", ["f", "god"], ["prop", "God"]],
  "decretado": ["decretar", ["v", "to decree"]],
  "volviese": ["volver", ["vr", "to get"], ["vr", "to turn"], ["v", "to do something again"]],
  "ítaca": ["ítaca", ["prop", "Ithaca"]],
  "eso": ["eso", ["pron", "neuter form of ése; that"]],
  "debía": ["deber", ["m", "debt"], ["m", "obligation, duty"], ["m", "homework"]],
  "poner": ["poner", ["v", "to play"], ["vr", "to get"], ["vr", "to name, to give a nickname"]],
  "siquiera": ["siquiera", ["adv", "at least, at the least"], ["conj", "if only"]],
  "juntarse": ["juntar", ["vr", "to gather together; to socialize"], ["vr", "to join together"], ["vt", "to close partway"]],
  "suyos": ["suyos", ["adj", "Yours, your, to you"], ["adj", "Theirs, their, to them"], ["pron", "Yours"]],
  "le": ["le", ["pron", "To her, for her, dative of ella"], ["pron", "To him, for him, dative of él"], ["pron", "To it, for it, dative of ello"]],
  "compadecían": ["compadecer", ["v", "to feel sorry, for"]],
  "excepción": ["excepción", ["f", "exception"]],
  "neptuno": ["neptuno", ["prop", "Neptune"]],
  "permaneció": ["permanecer", ["vi", "to stay"]],
  "constantemente": ["constantemente", ["adv", "constantly"]],
  "airado": ["airado", ["adj", "angry, irate"]],
  "contra": ["contra", ["prep", "against"]],
  "hasta": ["hasta", ["prep", "even"], ["prep", "until"], ["prep", "up to, to the point of, as much as"]],
  "héroe": ["héroe", ["m", "hero"]],
  "arribó": ["arribar", ["v", "to arrive"]],
  "tierra": ["tierra", ["f", "A nation or province"], ["f", "land, as opposed to the sea"], ["f", "soil, earth"]]
};

const PER_PAGE = 425;
const clean = (t: string) => t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').toLowerCase();
const PAGES: string[][] = [[]];
{
  let n = 0;
  for (const t of TEXT.split(/\s+/)) {
    const len = clean(t).length + 1;
    if (n + len > PER_PAGE) { PAGES.push([]); n = 0; }
    PAGES[PAGES.length - 1].push(t);
    n += len;
  }
}

type Saved = { token: string; seen: number };
const START: Saved[] = [{ token: 'ingenio', seen: 1 }, { token: 'patria', seen: 1 }];

const css = `
*{box-sizing:border-box}
body{margin:0;background:#f1f5f9;color:#020817;font:16px/1.5 ui-sans-serif,system-ui,sans-serif}
button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0}
button:focus-visible{outline:2px solid #0f172a;outline-offset:2px}
.wrap{display:flex;flex-wrap:wrap;gap:20px;justify-content:center;padding:20px 12px}
.phone{width:384px;max-width:100%;background:#fff;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.1);padding:20px 24px 12px;display:flex;flex-direction:column;height:580px;position:relative}
.head{display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:18px;margin-bottom:10px}
.nav{display:flex;align-items:center;gap:4px;font-size:15px}
.nav button{width:30px;height:30px;border-radius:6px}
.nav button:hover:not(:disabled){background:#e2e8f0}
button:disabled{opacity:.3;cursor:default}
.body{flex:1;overflow:auto;line-height:32px;position:relative}
.w{padding:2px 2px;border-radius:6px;margin:0 -1px;transition:background .15s ease-in-out}
.w:hover{background:#e2e8f0}
.w.saved{background:#8fe78a}
.w.open{box-shadow:inset 0 0 0 2px #0f172a}
.tr{white-space:pre-line;opacity:.75;line-height:30px}
.pill{display:inline-block;border-radius:999px;padding:0 8px;font-size:11px;line-height:18px;background:#8fe78a;color:#000;font-weight:600}
.card{position:absolute;left:12px;right:12px;bottom:76px;background:#fff;border-radius:8px;padding:14px 16px;box-shadow:0 6px 24px rgba(15,23,42,.25);max-height:230px;overflow:auto;font-size:15px;line-height:1.45}
.row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
.pos{color:#64748b;font-size:13px;margin-right:6px}
.small{color:#64748b;font-size:13px}
.add{background:#8fe78a;color:#000;border-radius:6px;padding:3px 12px;font-size:14px;font-weight:600}
.rm{background:#f87171;color:#fff;border-radius:6px;padding:2px 10px;font-size:13px}
.bar{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding-top:10px;border-top:1px solid #e2e8f0;margin-top:8px}
.bar button{border-radius:6px;padding:6px 4px;font-size:13px;display:flex;flex-direction:column;align-items:center;gap:2px}
.bar button:hover,.bar button[aria-pressed=true]{background:#e2e8f0}
.entry{border-radius:8px;padding:10px 12px;margin-bottom:10px;box-shadow:inset 0 2px 4px rgba(0,0,0,.06),0 0 0 2px rgba(15,23,42,.06);font-size:15px;line-height:1.45}
.side{width:220px;font-size:14px;color:#334155;align-self:center}
.side h3{margin:0 0 8px;font-size:15px;color:#020817}
.side ol{padding-left:18px;margin:0 0 14px}
.side li{margin-bottom:6px}
.stat{background:#fff;border-radius:8px;padding:10px 12px;margin-bottom:10px}
.stat b{font-size:20px;display:block;color:#020817}
.reset{text-decoration:underline;font-size:13px}
@media(max-width:640px){.side{width:384px;max-width:100%}}
`;

function Defs({ token }: { token: string }) {
  const e = DICT[clean(token)];
  if (!e) return <div>No definition available</div>;
  return (
    <div>
      {e[0] !== clean(token) && <div className="small">From the entry for <i>{e[0]}</i></div>}
      {e.slice(1).map(([pos, d]: string[], i: number) => (
        <div key={i}><span className="pos">{pos}</span>{d}</div>
      ))}
    </div>
  );
}
const times = (n: number) => `Seen ${n} time${n === 1 ? '' : 's'}`;

export default function ReaderDemo() {
  const [page, setPage] = useState(0);
  const [view, setView] = useState<'read' | 'english' | 'words'>('read');
  const [saved, setSaved] = useState<Saved[]>(START);
  const [open, setOpen] = useState<string | null>(null);
  const words = PAGES[page];
  const find = (t: string) => saved.find((s) => s.token === t);
  const turn = (d: number) => {
    setSaved(saved.map((s) => ({ ...s, seen: s.seen + words.filter((w) => clean(w) === clean(s.token)).length })));
    setPage(page + d);
    setOpen(null);
  };
  const go = (v: typeof view) => { setView(view === v ? 'read' : v); setOpen(null); };
  const cur = open ? find(open) : undefined;
  return (
    <div className="wrap">
      <style>{css}</style>
      <div className="phone">
        <div className="head">
          <span>{view === 'words' ? 'Saved words' : 'La Odisea'}</span>
          {view === 'read' && (
            <span className="nav">
              <button aria-label="Previous page" disabled={page === 0} onClick={() => turn(-1)}>←</button>
              <span>{page + 1} / {PAGES.length}</span>
              <button aria-label="Next page" disabled={page === PAGES.length - 1} onClick={() => turn(1)}>→</button>
            </span>
          )}
          {view === 'english' && <span className="pill">Translation View</span>}
        </div>
        <div className="body" key={view}>
          {view === 'read' && words.map((w, i) => (
            <span key={i}>
              <button className={`w${find(w) ? ' saved' : ''}${open === w ? ' open' : ''}`} onClick={() => setOpen(open === w ? null : w)}>{w}</button>{' '}
            </span>
          ))}
          {view === 'english' && <div className="tr">{ENGLISH}</div>}
          {view === 'words' && (saved.length ? saved.map((s) => (
            <div className="entry" key={s.token}>
              <div className="row"><b>{clean(s.token)}</b><button className="rm" onClick={() => setSaved(saved.filter((x) => x !== s))}>Remove</button></div>
              <Defs token={s.token} />
              <div className="small">{times(s.seen)}</div>
            </div>
          )) : <i className="small">No vocab words added</i>)}
        </div>
        {open && view === 'read' && (
          <div className="card" role="dialog" aria-label="Definition">
            <div className="row">
              <b>{clean(open)}</b>
              <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                {!cur && DICT[clean(open)] && <button className="add" onClick={() => { setSaved([{ token: open, seen: 1 }, ...saved]); setOpen(null); }}>+ Save</button>}
                <button aria-label="Close" onClick={() => setOpen(null)}>✕</button>
              </span>
            </div>
            <Defs token={open} />
            {cur && <div className="small">{times(cur.seen)}</div>}
          </div>
        )}
        <div className="bar">
          <button aria-pressed={view === 'words'} onClick={() => go('words')}><span className="pill">{saved.length}</span>Words</button>
          <button aria-pressed={view === 'read'} onClick={() => go('read')}><span className="pill" style={{ background: '#bd99fe', color: '#fff' }}>es ES</span>Read</button>
          <button aria-pressed={view === 'english'} onClick={() => go('english')}><span className="pill">en US</span>Translation</button>
        </div>
      </div>
      <div className="side">
        <h3>Try it</h3>
        <ol>
          <li>Tap any word, then save it.</li>
          <li>Turn a page to count the saved words you passed.</li>
          <li>Open the translation to check your understanding.</li>
        </ol>
        <div className="stat"><b>{1 + page * PER_PAGE}</b>Saved position, in characters</div>
        <button className="reset" onClick={() => { setPage(0); setView('read'); setSaved(START); setOpen(null); }}>Start over</button>
      </div>
    </div>
  );
}
