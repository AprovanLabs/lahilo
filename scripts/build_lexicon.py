#!/usr/bin/env python3
"""Build compact lexicon packs for Lahilo.

Inputs (in SRC dir):
  {es-en,fr-en,en-es,en-fr}-enwiktionary.txt  Wiktionary extracts by Matthias Buchmeier (CC BY-SA 3.0)
  {es,en,fr}.freq                              FrequencyWords lists (CC BY-SA 4.0)
  {es,en,fr}.lem                               michmech/lemmatization-lists (ODbL)
Usage: build_lexicon.py SRC GLOSSARY OVERRIDES OUT [CONTENT_DIR...]
"""
import json, math, os, re, sys, glob, unicodedata
from collections import defaultdict, Counter

SRC, GLOSS, OVR, OUT, *CONTENT = sys.argv[1:]
LANGS = ['es', 'en', 'fr']

def norm(w):
    return unicodedata.normalize('NFC', w.strip().lower().replace('’', "'"))

WORD = re.compile(r"^[^\W\d_]+(?:['-][^\W\d_]+)*$")

freq = {}
for l in LANGS:
    f = {}
    for i, line in enumerate(open(f'{SRC}/{l}.freq', encoding='utf-8')):
        w = norm(line.split(' ')[0])
        f.setdefault(w, i + 1)
    freq[l] = f

corpus = {l: Counter() for l in LANGS}
for d in CONTENT:
    for p in glob.glob(f'{d}/*.txt'):
        langs = ['es', 'en', 'fr']
        for line in open(p, encoding='utf-8'):
            if line.startswith('@langs:'): langs = line.split()[1:]
            if line[0] in '@#' or ' | ' not in line: continue
            for l, cell in zip(langs, line.split(' | ')):
                for w in re.findall(r"[^\W\d_]+(?:['’-][^\W\d_]+)*", cell):
                    w = norm(w); corpus[l][w] += 1
                    for part in re.split(r"['-]", w): corpus[l][part] += 1

def pos_of(p):
    p = p.strip()
    if p in ('m', 'f', 'n', 'mf', 'mp', 'fp', 'p', 's', 'm-p', 'f-p', 'm-f'): return 'n'
    if p.startswith('prop'): return 'p'
    if p in ('v', 'vt', 'vi', 'vr', 'vp', 'vtr', 'vit', 'vir', 'vrr', 'vtp', 'vm', 'vf'): return 'v'
    if p == 'adj': return 'a'
    if p == 'adv': return 'd'
    if p in ('prep', 'conj', 'pron', 'art', 'article', 'num', 'cardinal num', 'contraction', 'determiner', 'particle', 'interj'): return 'x'
    if p in ('phrase', 'idiom'): return 'i'
    return None

BAD_LABEL = re.compile(r'obsolete|archaic|vulgar|offensive|derogatory|pejorative|slur|rare|dated|slang|euphemis|double entendre|ethnic|proscribed|nonstandard|misspelling|humorous|heraldry|nonce', re.I)
SOFT_LABEL = re.compile(r'colloquial|figurative|informal|transitive|intransitive|reflexive|countable|uncountable|idiomatic|literally|auxiliary|usually|often|followed|with|before|after|of |in the|chiefly|especially|by extension|impersonal', re.I)
BAD_GLOSS = re.compile(r'name of the letter|letter of the|sexual|intercourse|copulat|coitus|fornicat|whore|brothel|testic|semen|masturbat|orgasm|anus|buttocks|nigg|faggot|retard|wetback|spic\b|bitch|dick\b|cock\b|pussy|slut|cunt|homosexual|\bgay\b|queer|nazi|\brape\b|molest|incest|the letter [a-z]\b|prostitut|genital|penis|vagin|fuck|shit|musical note|obsolete|archaic|misspelling|abbreviation|initialism|acronym|eye dialect|pronunciation spelling|surname|given name|the greek letter', re.I)
FORM_OF = re.compile(r"^(?:[\w\s,'-]*?\b(?:form|spelling|participle|inflection|plural|singular|tense|preterite|indicative|subjunctive|imperative|gerund|feminine|masculine|superlative|comparative|apocope|clipping|diminutive|augmentative)s?\b(?: form)? of)\s+([^\W\d_]+)", re.I)

def clean(s):
    s = re.sub(r'\[\[|\]\]', '', s)
    s = re.sub(r'\{[^}]*\}', '', s)
    s = re.sub(r'\[[^\]]*\]', '', s)
    prev = None
    while prev != s:
        prev = s; s = re.sub(r'\([^()]*\)', '', s)
    s = re.sub(r'[()\[\]]', '', s)
    s = re.sub(r'\s+', ' ', s).strip(' ,;:')
    s = re.sub(r'\s+([,;])', r'\1', s)
    s = re.sub(r'([,;])[,; ]+', r'\1 ', s)
    return s

def shorten(s, n=70):
    if len(s) <= n: return s
    for sep in (';', ',', ':'):
        head = s.split(sep)[0]
        if 3 <= len(head) <= n:
            acc = head
            for part in s.split(sep)[1:]:
                if len(acc) + len(part) + 1 > n: break
                acc += sep + part
            return acc.strip()
    return s[:n].rsplit(' ', 1)[0].rstrip(' ,;') + '…'

def terms(gloss):
    out = []
    for t in re.split(r'[,;/]| or ', gloss):
        t = re.sub(r'^(to|a|an|the|be) ', '', t.strip().lower()).strip(' .!')
        if t: out.append(t)
    return out

def parse(pair):
    rows = []
    for line in open(f'{SRC}/{pair}-enwiktionary.txt', encoding='utf-8'):
        if line.startswith('#') or '::' not in line: continue
        left, right = line.split('::', 1)
        m = re.match(r'^(.+?)\s*\{([^}]*)\}(.*)$', left.strip())
        if not m: continue
        rows.append((m.group(1).strip(), m.group(2), m.group(3).strip(), right.strip()))
    return rows

raw = {p: parse(p) for p in ['es-en', 'fr-en', 'en-es', 'en-fr']}
forms_extra = {l: {} for l in LANGS}

# reverse index: (lang word) -> {english word: weight}
rev = {'es': defaultdict(Counter), 'fr': defaultdict(Counter)}
fwd = {'es': defaultdict(list), 'fr': defaultdict(list)}

def en_rows(l):
    for i, (w, p, meta, right) in enumerate(raw[f'en-{l}']):
        pos = pos_of(p)
        if not pos or not right: continue
        if BAD_LABEL.search(meta): continue
        note = re.search(r'\((.*)\)', meta)
        note = clean(note.group(1)) if note else ''
        ipa = bool(re.match(r'^/', meta))
        ts = []
        for t in re.sub(r'\([^()]*\)', '', right).split(','):
            lab = re.search(r'\[([^\]]*)\]', t)
            if lab and BAD_LABEL.search(lab.group(1)): continue
            t = clean(t).strip('¡!¿? .')
            if t and len(t.split()) <= 4 and len(t) < 40: ts.append(t)
        if ts: yield norm(w), pos, note, ipa, ts, w

def x_rows(l):
    for w, p, meta, right in raw[f'{l}-en']:
        pos = pos_of(p)
        key = norm(w)
        label = meta.strip('[] ')
        if not right:
            parts = [x.strip() for x in label.split(',')]
            if parts[0] == 'es-compound of' and len(parts) > 3:
                forms_extra[l][key] = norm(parts[3] or parts[1] + parts[2])
            elif ' of' in parts[0] and len(parts) > 1:
                forms_extra[l][key] = norm(parts[1])
            continue
        if not pos: continue
        m = FORM_OF.match(right)
        if m and ' ' not in key:
            target = norm(m.group(1))
            if target != key: forms_extra[l].setdefault(key, target)
            continue
        if BAD_LABEL.search(label) or BAD_GLOSS.search(right): continue
        g = clean(right)
        if not g: g = clean(right.replace('(', '').replace(')', ''))
        if not g or len(g) < 1: continue
        note = ''
        mm = re.search(r'\(([^()]{3,50})\)', right)
        if mm: note = mm.group(1)
        pen = 0
        if label and not SOFT_LABEL.search(label): pen += 2.5; note = note or label
        if p in ('vr', 'vir', 'vrr'): pen += 1.5
        if p == 'interj': pen += 2
        if pos == 'p': pen += 1.5 if w[0].isupper() else 3
        yield key, pos, g, note, pen

EN = {l: list(en_rows(l)) for l in ('es', 'fr')}
XX = {l: list(x_rows(l)) for l in ('es', 'fr')}
for l in ('es', 'fr'):
    for w, pos, note, ipa, ts, _ in EN[l]:
        for j, t in enumerate(ts):
            rev[l][norm(t)][w] += (1.0 if j == 0 else 0.6) + (0.5 if ipa else 0)
    for w, pos, g, note, pen in XX[l]:
        for j, t in enumerate(terms(g)):
            fwd[l][(t, w)] = 1

def prior(l, w):
    r = freq[l].get(w.split(' ')[0] if ' ' in w else w, 60000)
    if ' ' in w: r = max(r, 8000)
    return -math.log10(r + 10)

def lower1(g, pos):
    if pos != 'p' and len(g) > 1 and g[0].isupper() and g[1].islower() and not g.startswith('I '):
        return g[0].lower() + g[1:]
    return g

def pack(scored, limit=4):
    scored.sort(key=lambda x: -x[0])
    out, seen = [], set()
    for _, pos, g, note in scored:
        g = shorten(lower1(g, pos))
        k = terms(g)[0] if terms(g) else g
        if k in seen: continue
        seen.add(k)
        e = [pos, g]
        if note and len(note) <= 48 and note.lower() not in g.lower(): e.append(note)
        out.append(e)
        if len(out) == limit: break
    if out and out[0][0] != 'p': out = [e for e in out if e[0] != 'p']
    return out

dicts = {}
for l in ('es', 'fr'):
    acc = defaultdict(list)
    for i, (w, pos, g, note, pen) in enumerate(XX[l]):
        ts = terms(g)[:4]
        s = -pen
        if ts:
            best = max((rev[l][w].get(t, 0) for t in ts), default=0) if w in rev[l] else 0
            s += min(best, 3) * 1.2
            s += 0.9 * max(prior('en', t) for t in ts[:2])
        s -= len(g) / 60
        if pos == 'x': s += 1
        acc[w].append((s - i * 1e-6, pos, g, note))
    # fill gaps from the reverse dictionary
    back = defaultdict(list)
    for w, pos, note, ipa, ts, _ in EN[l]:
        for j, t in enumerate(ts[:3]):
            k = norm(t)
            if k in acc or pos == 'p': continue
            g = ('to ' + w) if pos == 'v' else w
            back[k].append((prior('en', w) - j * 0.5 + (0.5 if ipa else 0), pos, g, ''))
    acc.update(back)
    dicts[f'{l}-en'] = {w: pack(v) for w, v in acc.items()}

    acc = defaultdict(list)
    for i, (w, pos, note, ipa, ts, orig) in enumerate(EN[l]):
        t0 = norm(ts[0])
        s = (1.0 if ipa else 0) + 1.3 * prior(l, t0)
        if (w, t0) in fwd[l]: s += 1.5
        s += 0.4 * min(rev[l][t0][w], 4)
        if ':' in note: s -= 1.5
        if pos == 'p': s -= 2
        if pos == 'x': s += 0.5
        acc[w].append((s - i * 1e-6, pos, ', '.join(ts[:3]), note))
    back = defaultdict(list)
    for w, pos, g, note, pen in XX[l]:
        if pen or pos == 'p': continue
        for j, t in enumerate(terms(g)[:1]):
            if t in acc or not WORD.match(t): continue
            back[t].append((prior(l, w) - j * 0.5, pos, w, ''))
    for t, v in back.items():
        v.sort(key=lambda x: -x[0])
        acc[t] = [(0, v[0][1], ', '.join(dict.fromkeys(x[2] for x in v[:2])), '')]
    dicts[f'en-{l}'] = {w: pack(v) for w, v in acc.items()}

# pivot es <-> fr through English
for a, b in (('es', 'fr'), ('fr', 'es')):
    d = {}
    for w, senses in dicts[f'{a}-en'].items():
        out, seen = [], set()
        for pos, g, *_ in senses:
            if pos == 'p': continue
            for t in terms(g)[:2]:
                allc = [c for c in dicts[f'en-{b}'].get(t, []) if c[0] != 'p']
                cands = [c for c in allc if c[0] == pos or (pos in 'di' and c[0] in 'dix')]
                if not cands and t == terms(g)[-1 if len(terms(g)) < 2 else 1]: cands = allc
                if not cands: continue
                tr = cands[0][1].split(', ')[0]
                if tr in seen: break
                seen.add(tr); out.append([pos, tr]); break
            if len(out) == 3: break
        if out: d[w] = out
    dicts[f'{a}-{b}'] = d

for a, b in (('es', 'fr'), ('fr', 'es')):
    for w, senses in dicts[f'en-{a}'].items():
        if w in dicts[f'en-{b}']: continue
        out = []
        for pos, g, *_ in senses[:2]:
            hit = dicts[f'{a}-{b}'].get(norm(g.split(', ')[0]))
            if hit: out.append([pos, hit[0][1]])
        if out: dicts[f'en-{b}'][w] = out

# curated core
core = defaultdict(lambda: defaultdict(list))
idx = {'en': 1, 'es': 2, 'fr': 3}
for line in open(GLOSS, encoding='utf-8'):
    if line.startswith('#') or '|' not in line: continue
    cells = line.rstrip('\n').split('|')
    pos = cells[0]
    alts = {l: [c.strip() for c in cells[i].split(',') if c.strip() != '-'] for l, i in idx.items()}
    for a in LANGS:
        for b in LANGS:
            if a == b: continue
            tgt = alts[b][:3] if b == 'en' else alts[b][:2]
            if not tgt: continue
            g = ', '.join(tgt)
            if pos == 'v' and b == 'en' and tgt[0] not in ('can', 'must'): g = 'to ' + g
            for k, w in enumerate(alts[a]):
                w = norm(w)
                lst = core[f'{a}-{b}'][w]
                if any(e[1] == g for e in lst): continue
                lst.append((k, [pos, g]))

# Hand fixes for frequent words the tables handle poorly.
FIX = {
 'es-en': {'hay': ['v', 'there is, there are'], 'usted': ['x', 'you (formal)'], 'sino': ['x', 'but rather'], 'pues': ['x', 'well, then, since'], 'ello': ['x', 'it'], 'ustedes': ['x', 'you (plural)'], 'os': ['x', 'you (plural)'], 'don': ['n', 'Mr., Don (title)'], 'doña': ['n', 'Mrs., Lady'], 'cómo': ['x', 'how'], 'dónde': ['x', 'where'], 'cuándo': ['x', 'when'], 'quién': ['x', 'who'], 'cuál': ['x', 'which'], 'cuánto': ['x', 'how much, how many'], 'cuanto': ['x', 'as much as, all that'], 'tampoco': ['x', 'neither, not either'], 'apenas': ['x', 'barely, hardly'], 'incluso': ['x', 'even'], 'aun': ['x', 'even'], 'demasiado': ['x', 'too, too much'], 'bastante': ['x', 'quite, enough'], 'varios': ['x', 'several'], 'ambos': ['x', 'both'], 'cualquier': ['x', 'any'], 'cierto': ['a', 'certain, true'], 'mas': ['x', 'but'], 'encima': ['d', 'on top, above'], 'despacio': ['d', 'slowly'], 'vosotros': ['x', 'you (plural)'], 'mío': ['x', 'mine'], 'suyo': ['x', 'his, hers, theirs'], 'vuestro': ['x', 'your'], 'haber': ['v', 'to have (auxiliary); there is'], 'ser': ['v', 'to be'], 'estar': ['v', 'to be'], 'tener': ['v', 'to have'], 'sólo': ['d', 'only'], 'éste': ['x', 'this one'], 'aquél': ['x', 'that one']},
 'fr-en': {'on': ['x', 'one, we, people'], 'il': ['x', 'he, it'], 'ne': ['x', 'not'], 'pas': ['x', 'not'], 'y': ['x', 'there'], 'en': ['x', 'in; of it, some'], 'car': ['x', 'for, because'], 'dont': ['x', 'whose, of which'], 'donc': ['x', 'so, therefore'], 'celui': ['x', 'the one'], 'celle': ['x', 'the one'], 'ceux': ['x', 'those'], 'ceci': ['x', 'this'], 'ça': ['x', 'that, it'], 'cela': ['x', 'that'], 'leur': ['x', 'their; to them'], 'lui': ['x', 'him; to him, to her'], 'eux': ['x', 'them'], 'personne': ['n', 'person; nobody'], 'chez': ['x', 'at the home of'], 'depuis': ['x', 'since, for'], 'lorsque': ['x', 'when'], 'puisque': ['x', 'since, because'], 'afin': ['x', 'in order (to)'], 'aucun': ['x', 'no, none, any'], 'plusieurs': ['x', 'several'], 'quel': ['x', 'which, what'], 'trop': ['x', 'too, too much'], 'assez': ['x', 'enough, quite'], 'environ': ['d', 'about, around'], 'ainsi': ['d', 'thus, so'], "d'abord": ['d', 'first, at first'], "lorsqu": ['x', 'when'], 'voilà': ['x', 'there is'], 'voici': ['x', 'here is'], 'ci': ['x', 'this, here'], 'là-dessus': ['d', 'on that, thereupon'], 'falloir': ['v', 'to be necessary, must'], 'savoir': ['v', 'to know'], 'connaître': ['v', 'to know, be familiar with'], 'aimer': ['v', 'to love, like'], 'vouloir': ['v', 'to want'], 'été': ['n', 'summer'], 'fois': ['n', 'time, occasion'], 'temps': ['n', 'time; weather'], 'monde': ['n', 'world; people'], 'point': ['n', 'point; not at all'], 'or': ['n', 'gold; now, yet'], 'encore': ['d', 'still, again'], 'aussi': ['d', 'also, as, so']},
 'en-es': {'there': ['x', 'allí, ahí'], 'it': ['x', 'lo, ello'], 'its': ['x', 'su'], 'one': ['x', 'uno, un'], 'will': ['x', '(auxiliar de futuro)'], 'would': ['x', '(auxiliar condicional)'], 'could': ['v', 'podía, podría'], 'should': ['v', 'debería'], 'might': ['v', 'podría'], 'may': ['v', 'poder'], 'can': ['v', 'poder'], 'must': ['v', 'deber'], "don't": ['x', 'no'], "can't": ['x', 'no poder'], "won't": ['x', 'no (futuro)'], "didn't": ['x', 'no (pasado)'], "it's": ['x', 'es, está'], "i'm": ['x', 'soy, estoy'], "isn't": ['x', 'no es'], "wasn't": ['x', 'no era'], "doesn't": ['x', 'no'], 'not': ['x', 'no'], 'get': ['v', 'conseguir, obtener; llegar'], 'got': ['v', 'consiguió; (pasado de get)'], 'just': ['d', 'justo, solo'], 'right': ['a', 'correcto; derecho'], 'left': ['a', 'izquierdo; dejado'], 'like': ['x', 'como; gustar'], 'well': ['d', 'bien'], 'back': ['d', 'de vuelta, atrás'], 'out': ['d', 'fuera'], 'up': ['d', 'arriba'], 'down': ['d', 'abajo'], 'off': ['d', 'fuera, lejos'], 'over': ['x', 'sobre, encima de'], 'into': ['x', 'en, dentro de'], 'through': ['x', 'a través de'], 'around': ['x', 'alrededor de'], 'along': ['x', 'a lo largo de'], 'across': ['x', 'a través de'], 'about': ['x', 'sobre, acerca de'], 'as': ['x', 'como, mientras'], 'than': ['x', 'que'], 'then': ['d', 'entonces, luego'], 'once': ['d', 'una vez'], 'ever': ['d', 'alguna vez, nunca'], 'even': ['d', 'incluso'], 'any': ['x', 'cualquier, algún'], 'whether': ['x', 'si'], 'though': ['x', 'aunque'], 'upon': ['x', 'sobre'], 'yet': ['d', 'todavía, sin embargo'], 'away': ['d', 'lejos'], 'own': ['a', 'propio'], 'let': ['v', 'dejar, permitir'], 'keep': ['v', 'guardar, mantener'], 'shall': ['x', '(auxiliar de futuro)'], 'ought': ['v', 'deber'], 'nor': ['x', 'ni'], 'either': ['x', 'cualquiera; o'], 'both': ['x', 'ambos'], 'such': ['x', 'tal'], 'quite': ['d', 'bastante'], 'rather': ['d', 'bastante, más bien'], 'too': ['d', 'demasiado; también'], 'enough': ['d', 'suficiente'], 'several': ['x', 'varios'], 'mr': ['n', 'señor'], 'mrs': ['n', 'señora'], 'miss': ['n', 'señorita'], 'sir': ['n', 'señor'], 'oh': ['x', 'oh'], 'her': ['x', 'su; la, ella'], 'his': ['x', 'su'], 'him': ['x', 'lo, le, él'], 'them': ['x', 'los, les, ellos'], 'us': ['x', 'nos, nosotros'], 'their': ['x', 'su, sus'], 'my': ['x', 'mi, mis'], 'your': ['x', 'tu, su'], 'mine': ['x', 'mío'], 'himself': ['x', 'se, sí mismo'], 'herself': ['x', 'se, sí misma'], 'myself': ['x', 'me, mí mismo'], 'itself': ['x', 'se, sí mismo'], 'themselves': ['x', 'se, sí mismos'], 'yourself': ['x', 'te, ti mismo'], 'who': ['x', 'quien, que'], 'whom': ['x', 'quien'], 'which': ['x', 'que, cual'], 'that': ['x', 'que; ese, eso'], 'what': ['x', 'qué, lo que'], 'why': ['x', 'por qué'], 'how': ['x', 'cómo'], 'where': ['x', 'dónde, donde'], 'no': ['x', 'no, ningún'], 'do': ['v', 'hacer'], 'go': ['v', 'ir'], 'say': ['v', 'decir'], 'tell': ['v', 'decir, contar'], 'know': ['v', 'saber, conocer'], 'time': ['n', 'tiempo; vez; hora'], 'way': ['n', 'camino; manera'], 'people': ['n', 'gente'], 'little': ['a', 'pequeño; poco'], 'great': ['a', 'gran, grande'], 'old': ['a', 'viejo'], 'last': ['a', 'último'], 'next': ['a', 'próximo, siguiente'], 'long': ['a', 'largo'], 'few': ['x', 'pocos'], 'many': ['x', 'muchos'], 'much': ['x', 'mucho'], 'most': ['x', 'la mayoría; más'], 'more': ['x', 'más'], 'other': ['x', 'otro'], 'another': ['x', 'otro'], 'every': ['x', 'cada, todo'], 'everyone': ['x', 'todos'], 'everything': ['x', 'todo'], 'anything': ['x', 'algo, nada'], 'anyone': ['x', 'alguien, cualquiera'], 'something': ['x', 'algo'], 'nothing': ['x', 'nada'], 'nobody': ['x', 'nadie'], 'yes': ['x', 'sí'], 'so': ['x', 'así, tan; entonces'], 'very': ['d', 'muy'], 'only': ['d', 'solo, solamente'], 'still': ['d', 'todavía'], 'again': ['d', 'otra vez'], 'here': ['d', 'aquí'], 'soon': ['d', 'pronto'], 'later': ['d', 'más tarde'], 'after': ['x', 'después de'], 'before': ['x', 'antes de'], 'until': ['x', 'hasta'], 'since': ['x', 'desde; ya que'], 'because': ['x', 'porque'], 'while': ['x', 'mientras'], 'however': ['d', 'sin embargo'], 'therefore': ['d', 'por lo tanto'], 'indeed': ['d', 'en efecto'], 'perhaps': ['d', 'quizás'], 'maybe': ['d', 'quizás'], 'else': ['d', 'más, otro'], 'instead': ['d', 'en cambio'], 'behind': ['x', 'detrás de'], 'beside': ['x', 'al lado de'], 'near': ['x', 'cerca de'], 'far': ['d', 'lejos'], 'above': ['x', 'encima de'], 'below': ['x', 'debajo'], 'under': ['x', 'debajo de'], 'among': ['x', 'entre'], 'within': ['x', 'dentro de'], 'towards': ['x', 'hacia'], 'except': ['x', 'excepto'], 'despite': ['x', 'a pesar de'], 'unless': ['x', 'a menos que']},
 'en-fr': {'there': ['x', 'là, y'], 'it': ['x', 'il, le, cela'], 'its': ['x', 'son, sa'], 'one': ['x', 'un, on'], 'will': ['x', '(auxiliaire du futur)'], 'would': ['x', '(auxiliaire du conditionnel)'], 'could': ['v', 'pouvait, pourrait'], 'should': ['v', 'devrait'], 'might': ['v', 'pourrait'], 'may': ['v', 'pouvoir'], 'can': ['v', 'pouvoir'], 'must': ['v', 'devoir'], "don't": ['x', 'ne … pas'], "can't": ['x', 'ne pas pouvoir'], "won't": ['x', 'ne … pas (futur)'], "didn't": ['x', 'ne … pas (passé)'], "it's": ['x', "c'est, il est"], "i'm": ['x', 'je suis'], "isn't": ['x', "n'est pas"], "wasn't": ['x', "n'était pas"], "doesn't": ['x', 'ne … pas'], 'not': ['x', 'ne … pas'], 'get': ['v', 'obtenir; devenir; arriver'], 'got': ['v', 'a obtenu; (passé de get)'], 'just': ['d', 'juste, seulement'], 'right': ['a', 'juste, correct; droit'], 'left': ['a', 'gauche; laissé'], 'like': ['x', 'comme; aimer'], 'well': ['d', 'bien'], 'back': ['d', 'de retour, en arrière'], 'out': ['d', 'dehors'], 'up': ['d', 'en haut'], 'down': ['d', 'en bas'], 'off': ['d', 'au loin, hors'], 'over': ['x', 'sur, au-dessus de'], 'into': ['x', 'dans'], 'through': ['x', 'à travers'], 'around': ['x', 'autour de'], 'along': ['x', 'le long de'], 'across': ['x', 'à travers'], 'about': ['x', 'sur, environ'], 'as': ['x', 'comme, alors que'], 'than': ['x', 'que'], 'then': ['d', 'alors, ensuite'], 'once': ['d', 'une fois'], 'ever': ['d', 'jamais'], 'even': ['d', 'même'], 'any': ['x', "n'importe quel, aucun"], 'whether': ['x', 'si'], 'though': ['x', 'bien que'], 'upon': ['x', 'sur'], 'yet': ['d', 'encore, pourtant'], 'away': ['d', 'loin, au loin'], 'own': ['a', 'propre'], 'let': ['v', 'laisser'], 'keep': ['v', 'garder'], 'shall': ['x', '(auxiliaire du futur)'], 'ought': ['v', 'devoir'], 'nor': ['x', 'ni'], 'either': ['x', "l'un ou l'autre; soit"], 'both': ['x', 'tous les deux'], 'such': ['x', 'tel'], 'quite': ['d', 'assez, tout à fait'], 'rather': ['d', 'plutôt'], 'too': ['d', 'trop; aussi'], 'enough': ['d', 'assez'], 'several': ['x', 'plusieurs'], 'mr': ['n', 'monsieur'], 'mrs': ['n', 'madame'], 'miss': ['n', 'mademoiselle'], 'sir': ['n', 'monsieur'], 'oh': ['x', 'oh'], 'her': ['x', 'son, sa; la, elle'], 'his': ['x', 'son, sa'], 'him': ['x', 'le, lui'], 'them': ['x', 'les, leur, eux'], 'us': ['x', 'nous'], 'their': ['x', 'leur'], 'my': ['x', 'mon, ma, mes'], 'your': ['x', 'ton, votre'], 'mine': ['x', 'le mien'], 'himself': ['x', 'se, lui-même'], 'herself': ['x', 'se, elle-même'], 'myself': ['x', 'me, moi-même'], 'itself': ['x', 'se, lui-même'], 'themselves': ['x', 'se, eux-mêmes'], 'yourself': ['x', 'te, toi-même'], 'who': ['x', 'qui'], 'whom': ['x', 'qui, que'], 'which': ['x', 'que, qui, lequel'], 'that': ['x', 'que; ce, cela'], 'what': ['x', 'que, quoi, ce que'], 'why': ['x', 'pourquoi'], 'how': ['x', 'comment'], 'where': ['x', 'où'], 'no': ['x', 'non, aucun'], 'do': ['v', 'faire'], 'go': ['v', 'aller'], 'say': ['v', 'dire'], 'tell': ['v', 'dire, raconter'], 'know': ['v', 'savoir, connaître'], 'time': ['n', 'temps; fois; heure'], 'way': ['n', 'chemin; façon'], 'people': ['n', 'gens'], 'little': ['a', 'petit; peu'], 'great': ['a', 'grand'], 'old': ['a', 'vieux'], 'last': ['a', 'dernier'], 'next': ['a', 'prochain, suivant'], 'long': ['a', 'long'], 'few': ['x', 'peu de'], 'many': ['x', 'beaucoup de'], 'much': ['x', 'beaucoup'], 'most': ['x', 'la plupart; le plus'], 'more': ['x', 'plus'], 'other': ['x', 'autre'], 'another': ['x', 'un autre'], 'every': ['x', 'chaque, tout'], 'everyone': ['x', 'tout le monde'], 'everything': ['x', 'tout'], 'anything': ['x', 'quelque chose, rien'], 'anyone': ['x', "quelqu'un, n'importe qui"], 'something': ['x', 'quelque chose'], 'nothing': ['x', 'rien'], 'nobody': ['x', 'personne'], 'yes': ['x', 'oui'], 'so': ['x', 'si, tellement; alors'], 'very': ['d', 'très'], 'only': ['d', 'seulement'], 'still': ['d', 'encore, toujours'], 'again': ['d', 'encore, de nouveau'], 'here': ['d', 'ici'], 'soon': ['d', 'bientôt'], 'later': ['d', 'plus tard'], 'after': ['x', 'après'], 'before': ['x', 'avant'], 'until': ['x', "jusqu'à"], 'since': ['x', 'depuis; puisque'], 'because': ['x', 'parce que'], 'while': ['x', 'pendant que, tandis que'], 'however': ['d', 'cependant'], 'therefore': ['d', 'donc'], 'indeed': ['d', 'en effet'], 'perhaps': ['d', 'peut-être'], 'maybe': ['d', 'peut-être'], 'else': ['d', "d'autre"], 'instead': ['d', 'à la place'], 'behind': ['x', 'derrière'], 'beside': ['x', 'à côté de'], 'near': ['x', 'près de'], 'far': ['d', 'loin'], 'above': ['x', 'au-dessus de'], 'below': ['x', 'en dessous'], 'under': ['x', 'sous'], 'among': ['x', 'parmi'], 'within': ['x', "dans, à l'intérieur de"], 'towards': ['x', 'vers'], 'except': ['x', 'sauf'], 'despite': ['x', 'malgré'], 'unless': ['x', 'à moins que']},
}

# derive es<->fr fixes through the English fixes
for a, b in (('es', 'fr'), ('fr', 'es')):
    fx = {}
    for w, (pos, g) in FIX[f'{a}-en'].items():
        t = terms(clean(g))
        for t in t:
            hit = FIX[f'en-{b}'].get(t) or next(iter(dicts[f'en-{b}'].get(t, [])), None)
            if hit: fx[w] = [pos, hit[1]]; break
    FIX[f'{a}-{b}'] = fx
FIX['es-fr'].update({'hay': ['v', 'il y a'], 'ser': ['v', 'être'], 'estar': ['v', 'être'], 'haber': ['v', 'avoir'], 'tener': ['v', 'avoir'], 'cómo': ['x', 'comment'], 'dónde': ['x', 'où'], 'cuándo': ['x', 'quand'], 'quién': ['x', 'qui'], 'usted': ['x', 'vous'], 'pues': ['x', 'donc, eh bien'], 'sino': ['x', 'mais']})
FIX['fr-es'].update({'on': ['x', 'uno, se'], 'il': ['x', 'él'], 'ne': ['x', 'no'], 'pas': ['x', 'no'], 'en': ['x', 'en; de ello'], 'falloir': ['v', 'ser necesario, hacer falta'], 'été': ['n', 'verano'], 'temps': ['n', 'tiempo'], 'fois': ['n', 'vez'], 'chez': ['x', 'en casa de'], 'lui': ['x', 'le; él'], 'personne': ['n', 'persona; nadie'], 'savoir': ['v', 'saber'], 'connaître': ['v', 'conocer'], 'aimer': ['v', 'amar, gustar'], 'vouloir': ['v', 'querer'], 'monde': ['n', 'mundo; gente'], 'or': ['n', 'oro; ahora bien'], 'point': ['n', 'punto']})

FIX['es-fr'].update({'cuanto': ['x', 'autant que, tout ce que'], 'suyo': ['x', 'le sien'], 'mío': ['x', 'le mien'], 'vuestro': ['x', 'votre'], 'ustedes': ['x', 'vous'], 'vosotros': ['x', 'vous'], 'os': ['x', 'vous'], 'tampoco': ['x', 'non plus'], 'apenas': ['x', 'à peine'], 'incluso': ['x', 'même'], 'aun': ['x', 'même'], 'ello': ['x', 'cela'], 'cuál': ['x', 'lequel, quel'], 'cuánto': ['x', 'combien'], 'don': ['n', 'monsieur, don'], 'doña': ['n', 'madame'], 'éste': ['x', 'celui-ci'], 'aquél': ['x', 'celui-là'], 'sólo': ['d', 'seulement'], 'encima': ['d', 'dessus'], 'cualquier': ['x', "n'importe quel"], 'cierto': ['a', 'certain, vrai'], 'mas': ['x', 'mais']})
FIX['fr-es'].update({'parce': ['x', 'parce que: porque'], 'tandis': ['x', 'tandis que: mientras'], 'afin': ['x', 'afin de: para'], 'quant': ['x', 'quant à: en cuanto a'], 'celui': ['x', 'el, aquel'], 'celle': ['x', 'la, aquella'], 'ceux': ['x', 'los, aquellos'], 'ceci': ['x', 'esto'], 'ça': ['x', 'eso, esto'], 'cela': ['x', 'eso'], 'leur': ['x', 'su; les'], 'eux': ['x', 'ellos'], 'dont': ['x', 'cuyo, del que'], 'donc': ['x', 'entonces, así que'], 'y': ['x', 'allí'], 'car': ['x', 'porque, pues'], 'lequel': ['x', 'el cual, cuál'], 'laquelle': ['x', 'la cual, cuál'], 'lesquels': ['x', 'los cuales'], 'lesquelles': ['x', 'las cuales'], 'auquel': ['x', 'al cual'], 'voilà': ['x', 'ahí está, eso es'], 'voici': ['x', 'aquí está'], 'ci': ['x', 'este, aquí'], "d'abord": ['d', 'primero'], 'lorsque': ['x', 'cuando'], 'puisque': ['x', 'ya que'], 'aucun': ['x', 'ningún'], 'plusieurs': ['x', 'varios'], 'quel': ['x', 'qué, cuál'], 'trop': ['x', 'demasiado'], 'assez': ['x', 'bastante'], 'environ': ['d', 'alrededor de'], 'ainsi': ['d', 'así'], 'encore': ['d', 'todavía, otra vez'], 'aussi': ['d', 'también, tan'], 'depuis': ['x', 'desde, desde hace'], 'lendemain': ['n', 'día siguiente'], 'là-dessus': ['d', 'sobre eso']})
FIX['fr-en'].update({'parce': ['x', 'parce que: because'], 'tandis': ['x', 'tandis que: while'], 'quant': ['x', 'quant à: as for'], 'laquelle': ['x', 'which, who'], 'lesquels': ['x', 'which, who'], 'lesquelles': ['x', 'which, who'], 'auquel': ['x', 'to which, to whom'], 'lendemain': ['n', 'next day, following day']})
FIX['es-en'].update({'obstante': ['x', 'no obstante: however, despite'], 'varón': ['n', 'man, male'], 'caballero': ['n', 'gentleman, knight'], 'don': ['n', 'Don, Mr. (title)']})
FIX['es-fr'].update({'obstante': ['x', 'no obstante: pourtant'], 'varón': ['n', 'homme'], 'caballero': ['n', 'monsieur, chevalier']})
for pr, vals in (('en-es', ["no (condicional)", "no (pasado)", "no (condicional)", "ellos (futuro)", "yo (futuro)", "yo (condicional)", "yo (perfecto)", "tú eres, estás", "eso es", "hay", "vamos a", "qué es", "él es", "ella es", "nosotros somos", "ellos son"]),
                 ('en-fr', ["ne … pas (conditionnel)", "ne … pas", "ne pourrait pas", "ils (futur)", "je (futur)", "je (conditionnel)", "j'ai", "tu es, vous êtes", "c'est", "il y a", "allons, (impératif)", "qu'est-ce que", "il est", "elle est", "nous sommes", "ils sont"])):
    for w, g in zip("wouldn't hadn't couldn't they'll i'll i'd i've you're that's there's let's what's he's she's we're they're".split(), vals):
        FIX[pr][w] = ['x', g]

core_words = {l: set() for l in LANGS}
for pair, d in dicts.items():
    a, b = pair.split('-')
    merged = {}
    for w, lst in core[pair].items():
        lst.sort(key=lambda x: x[0] > 0)
        merged[w] = [e for _, e in lst][:3]
    for w, e in FIX[pair].items():
        rest = [x for x in merged.get(w, []) if x[0] != e[0] and e[0] not in 'xd']
        merged[w] = [e] + rest[:1]
    first = 'es' if a == 'en' else 'en'
    for line in open(OVR, encoding='utf-8'):
        if line.startswith('#') or '|' not in line: continue
        head, body = line.split('|', 1)
        lang, w = head.split(None, 1); w = w.strip()
        if lang != a: continue
        lst = []
        for part in body.split(' ; '):
            pos, gl = part.strip().split(':', 1)
            g1, g2 = gl.split('=')
            g = (g1 if b == first else g2).strip()
            if not any(e[1] == g for e in lst): lst.append([pos, g])
        merged[w] = lst
        FIX[pair][w] = lst[0]
    for w, lst in merged.items():
        core_words[a].add(w)
        seen = {t for e in lst for t in terms(e[1])}
        extra = []
        if lst[0][0] not in 'xd' and w not in FIX[pair] and ' ' not in w:
            for e in d.get(w, []):
                ts = terms(e[1])
                if e[0] in 'px' or not ts or any(t in seen for t in ts): continue
                extra.append(e); seen.update(ts)
                if len(extra) == 2: break
        d[w] = lst + extra

NAMES = set('ana pablo tomás mateo clara lucía inés inès samir miko alice'.split())
KEEP_ELIDED = {"aujourd'hui", "quelqu'un", "quelqu'une", "d'abord", "c'est", "presqu'île", "prud'homme", "d'accord", "chef-d'œuvre", "hors-d'œuvre", "c'est-à-dire", "jusqu'ici", "jusqu'alors", "d'ailleurs", "entr'apercevoir", "s'entr'aider", "quelqu'uns"}
for pair, d in dicts.items():
    for w in list(d):
        if w in core_words[pair[:2]]: continue
        if pair.startswith('fr') and re.match(r"^(c|d|j|l|m|n|s|t|qu|jusqu|lorsqu|puisqu|quoiqu)'", w) and w not in KEEP_ELIDED:
            del d[w]; continue
        if re.search(r'^(contraction of|see |abbreviation|alternative|eye dialect|obsolete|archaic|misspelling|nonstandard|initialism)', d[w][0][1], re.I) or re.fullmatch(r"\S+ \+ \S+", d[w][0][1]):
            del d[w]; continue
        if d[w][0][0] == 'p' and (w in NAMES or (w not in corpus[pair[:2]] and freq[pair[:2]].get(w, 1e9) > 3000)):
            del d[w]

# Lemmas
FORCE = {
 'es': {'fue': 'ser', 'fui': 'ser', 'era': 'ser', 'eran': 'ser', 'fueron': 'ser', 'sea': 'ser', 'son': 'ser', 'es': 'ser', 'soy': 'ser', 'eres': 'ser', 'somos': 'ser', 'sido': 'ser', 'fuera': 'fuera', 'vino': 'venir', 'sé': 'saber', 've': 'ver', 'di': 'dar', 'dice': 'decir', 'dijo': 'decir', 'hecho': 'hacer', 'visto': 'ver', 'dicho': 'decir', 'puesto': 'poner', 'vuelto': 'volver', 'escrito': 'escribir', 'creo': 'creer', 'esté': 'estar', 'está': 'estar', 'estaba': 'estar', 'dé': 'dar', 'da': 'dar', 'dio': 'dar', 'va': 'ir', 'voy': 'ir', 'van': 'ir', 'iba': 'ir', 'ido': 'ir', 'ha': 'haber', 'he': 'haber', 'han': 'haber', 'había': 'haber', 'hay': 'hay', 'unos': 'un', 'unas': 'un', 'esos': 'ese', 'esas': 'ese', 'aquellos': 'aquel', 'aquellas': 'aquel', 'ojos': 'ojo', 'cuenta': 'contar', 'siento': 'sentir', 'trajo': 'traer', 'leyó': 'leer', 'oído': 'oír', 'abierta': 'abierto', 'lista': 'lista', 'tarde': 'tarde', 'nada': 'nada', 'cerca': 'cerca', 'cara': 'cara', 'sala': 'sala', 'ayuda': 'ayuda', 'comida': 'comida', 'llena': 'lleno', 'llenas': 'lleno', 'juntas': 'junto', 'veces': 'vez', 'luces': 'luz', 'fué': 'ser', 'vió': 'ver', 'dió': 'dar', 'á': 'a', 'ó': 'o', 'é': 'y', 'sólo': 'sólo', 'sentó': 'sentar', 'ríe': 'reír', 'parecía': 'parecer', 'hacia': 'hacia', 'guárdala': 'guardar', 'cree': 'creer', 'oye': 'oír', 'sale': 'salir', 'ven': 'venir', 'lee': 'leer', 'vas': 'ir', 'vais': 'ir', 'vamos': 'ir', 'bajo': 'bajo', 'derecha': 'derecha', 'mañana': 'mañana', 'espera': 'esperar', 'paso': 'paso', 'hacía': 'hacer'},
 'fr': {'est': 'être', 'suis': 'être', 'été': 'être', 'a': 'avoir', 'es': 'être', 'sont': 'être', 'fut': 'être', 'soit': 'être', 'fût': 'être', 'étais': 'être', 'était': 'être', 'étaient': 'être', 'eu': 'avoir', 'eut': 'avoir', 'eût': 'avoir', 'ai': 'avoir', 'as': 'avoir', 'ont': 'avoir', 'avait': 'avoir', 'fait': 'faire', 'fais': 'faire', 'fit': 'faire', 'dit': 'dire', 'dis': 'dire', 'vit': 'voir', 'vis': 'voir', 'vu': 'voir', 'voit': 'voir', 'su': 'savoir', 'sait': 'savoir', 'sais': 'savoir', 'pu': 'pouvoir', 'peut': 'pouvoir', 'put': 'pouvoir', 'pût': 'pouvoir', 'dû': 'devoir', 'doit': 'devoir', 'dois': 'devoir', 'faut': 'falloir', 'fallait': 'falloir', 'va': 'aller', 'vais': 'aller', 'vont': 'aller', 'ira': 'aller', 'mis': 'mettre', 'mise': 'mettre', 'pris': 'prendre', 'prit': 'prendre', 'appris': 'apprendre', 'compris': 'comprendre', 'comprit': 'comprendre', 'cru': 'croire', 'crut': 'croire', 'crois': 'croire', 'croit': 'croire', 'lu': 'lire', 'lit': 'lit', 'né': 'naître', 'mort': 'mort', 'beaux': 'beau', 'belle': 'beau', 'bel': 'beau', 'nouvelle': 'nouveau', 'vieille': 'vieux', 'vieil': 'vieux', 'toute': 'tout', 'tous': 'tout', 'toutes': 'tout', 'quelle': 'quel', 'celles': 'celle', 'celles-ci': 'celle', 'aucuns': 'aucun', 'aucune': 'aucun', 'marche': 'marche', 'porte': 'porte', 'montre': 'montre', 'entre': 'entre', 'livre': 'livre', 'joue': 'jouer', 'sens': 'sens', 'part': 'part', 'place': 'place', 'rue': 'rue', 'vins': 'venir', 'vint': 'venir', 'tint': 'tenir', 'assit': 'asseoir', 'assise': 'asseoir', 'assis': 'asseoir', 'rit': 'rire', 'sourit': 'sourire', 'connaît': 'connaître', 'paraît': 'paraître', 'parut': 'paraître', 'paru': 'paraître', 'reçu': 'recevoir', 'plu': 'plaire', 'plût': 'plaire', 'plaît': 'plaire', 'sache': 'savoir', 'aille': 'aller', 'vécu': 'vivre', 'ouvert': 'ouvrir', 'ouverte': 'ouvert', 'écrit': 'écrire', 'sortie': 'sortir', 'savoir': 'savoir', 'avoir': 'avoir', 'être': 'être', 'pouvoir': 'pouvoir', 'devoir': 'devoir', 'rire': 'rire', 'sourire': 'sourire', 'dîner': 'dîner', 'cour': 'cour', 'neuf': 'neuf', 'fils': 'fils', 'moi': 'moi', 'toi': 'toi', 'or': 'or', 'car': 'car', 'si': 'si', 'point': 'point', 'pendant': 'pendant', 'suivant': 'suivant', 'présent': 'présent', 'argent': 'argent', 'content': 'content', 'savait': 'savoir', 'mme': 'madame', 'mm': 'monsieur', 'm': 'monsieur', 'tiens': 'tenir', 'avais': 'avoir', 'souris': 'souris', 'bois': 'bois', 'cours': 'cours', 'pas': 'pas', 'avions': 'avoir', 'fesait': 'faire', 'yeux': 'œil', 'travaux': 'travail', 'ciel': 'ciel', 'cieux': 'ciel'},
 'en': {'was': 'be', 'were': 'be', 'is': 'be', 'are': 'be', 'am': 'be', 'been': 'be', 'being': 'be', 'has': 'have', 'had': 'have', 'having': 'have', 'does': 'do', 'did': 'do', 'done': 'do', 'doing': 'do', 'went': 'go', 'gone': 'go', 'goes': 'go', 'said': 'say', 'says': 'say', 'saw': 'see', 'seen': 'see', 'thought': 'think', 'felt': 'feel', 'found': 'find', 'lay': 'lie', 'knew': 'know', 'known': 'know', 'made': 'make', 'took': 'take', 'came': 'come', 'gave': 'give', 'told': 'tell', 'heard': 'hear', 'sat': 'sit', 'stood': 'stand', 'fell': 'fall', 'fallen': 'fall', 'kept': 'keep', 'held': 'hold', 'brought': 'bring', 'bought': 'buy', 'began': 'begin', 'begun': 'begin', 'ran': 'run', 'ate': 'eat', 'eaten': 'eat', 'spoke': 'speak', 'spoken': 'speak', 'wrote': 'write', 'written': 'write', 'rose': 'rise', 'bore': 'bear', 'born': 'bear', 'led': 'lead', 'meant': 'mean', 'met': 'meet', 'lost': 'lose', 'sent': 'send', 'spent': 'spend', 'slept': 'sleep', 'woke': 'wake', 'woken': 'wake', 'drew': 'draw', 'drawn': 'draw', 'grew': 'grow', 'grown': 'grow', 'threw': 'throw', 'flew': 'fly', 'forgot': 'forget', 'forgotten': 'forget', 'understood': 'understand', 'became': 'become', 'chose': 'choose', 'chosen': 'choose', 'hung': 'hang', 'struck': 'strike', 'sought': 'seek', 'taught': 'teach', 'caught': 'catch', 'fought': 'fight', 'built': 'build', 'paid': 'pay', 'sold': 'sell', 'lain': 'lie', 'men': 'man', 'women': 'woman', 'children': 'child', 'feet': 'foot', 'teeth': 'tooth', 'lives': 'live', 'leaves': 'leave', 'ground': 'ground', 'bit': 'bit', 'left': 'left', 'got': 'got', 'better': 'better', 'best': 'best', 'worse': 'worse', 'worst': 'worst', 'evening': 'evening', 'morning': 'morning', 'building': 'building', 'number': 'number', 'even': 'even', 'seed': 'seed', 'feed': 'feed', 'wicked': 'wicked', 'naked': 'naked', 'sacred': 'sacred', 'hundred': 'hundred', 'tired': 'tired', 'supposed': 'suppose', 'used': 'use', 'according': 'according', 'during': 'during', 'something': 'something', 'nothing': 'nothing', 'wont': 'wont', 'hers': 'hers', 'ours': 'ours', 'theirs': 'theirs', 'news': 'news', 'glasses': 'glass', 'means': 'mean', 'learned': 'learn', 'crooked': 'crooked', 'beloved': 'beloved', 'aged': 'aged', 'rugged': 'rugged', 'ragged': 'ragged', 'kind': 'kind', 'bound': 'bind', 'dove': 'dove', 'hath': 'have', 'doth': 'do', 'art': 'art', 'painting': 'painting', 'meeting': 'meeting', 'arms': 'arm', 'shot': 'shot', 'lying': 'lie', 'mine': 'mine'},
}

overridden = defaultdict(set)
for line in open(OVR, encoding='utf-8'):
    if '|' in line and not line.startswith('#'):
        lang, w = line.split('|')[0].split(None, 1); w = w.strip(); overridden[lang].add(w)

os.makedirs(OUT, exist_ok=True)
for l in LANGS:
    heads = set()
    for pair, d in dicts.items():
        if pair.startswith(l): heads |= set(d)
    main = dicts[f'{l}-en'] if l != 'en' else dicts['en-es']
    cand = defaultdict(list)
    for line in open(f'{SRC}/{l}.lem', encoding='utf-8-sig'):
        parts = line.rstrip('\r\n').split('\t')
        if len(parts) != 2: continue
        lem, form = norm(parts[0]), norm(parts[1])
        if lem != form and WORD.match(form) and lem in heads: cand[form].append(lem)
    for form, lem in forms_extra[l].items():
        if lem in heads and form != lem: cand[form].append(lem)
    for w in core_words[l]:
        pos = main.get(w, [['n']])[0][0]
        if ' ' in w or pos not in 'an': continue
        if l == 'es':
            vs = [w + 's', w + 'es']
            if w.endswith('o') and pos == 'a': vs += [w[:-1] + 'a', w[:-1] + 'as']
            if w.endswith('z'): vs.append(w[:-1] + 'ces')
        elif l == 'fr':
            vs = [w + 's']
            if pos == 'a' or w in ('ami', 'voisin', 'cousin'): vs += [w + 'e', w + 'es']
        else:
            vs = [w + 's', w + 'es'] if pos == 'n' else []
        for v in vs:
            if v in freq[l] or v in corpus[l]: cand[v].insert(0, w)
    # lemma frequency
    lf = Counter()
    for w, r in freq[l].items():
        lf[w] += 1e6 / r
        for lem in set(cand.get(w, [])): lf[lem] += 5e5 / r
    fmap = {}
    for form, lems in cand.items():
        if form not in freq[l] and form not in corpus[l]: continue
        def score(x):
            pos = main.get(x, [['n']])[0][0]
            adj = l != 'en' and pos == 'a' and re.search(r'(ad|id)[ao]s?$|ée?s?$', form)
            return (x in core_words[l], bool(adj) and x in core_words[l], lf[x] + (1e5 if x in core_words[l] and form.startswith(x[:4]) and pos != 'v' else 0), x)
        lem = max(set(lems), key=score)
        if form in core_words[l]: continue
        if l == 'es' and form in forms_extra[l] and re.search(r'(ar|er|ir|ando|iendo)(me|te|se|nos|os|lo|la|le|los|las|les)+$', form):
            base = re.sub(r'((me|te|se|nos|os|lo|la|le|los|las|les)+)$', '', form)
            if base in heads: fmap[form] = base; continue
        own = main.get(form) or next((d[form] for p, d in dicts.items() if p.startswith(l) and form in d), None)
        if own:
            tgt = main.get(lem, [['n']])
            ownpos = own[0][0]
            # keep genuine headwords; map inflected-looking forms to common verbs
            if ownpos == 'p' and tgt[0][0] != 'p':
                if lem not in core_words[l]: continue
            elif lem in core_words[l] and (ownpos != 'x' or tgt[0][0] == 'v'): pass
            elif tgt[0][0] == 'v' and ownpos == 'v' and lf[lem] > lf[form]: pass
            elif l == 'en' and re.search(r'(ed|ing|s)$', form) and lf[lem] > 2 * lf[form] and ownpos != 'x': pass
            elif l != 'en' and ownpos == tgt[0][0] == 'a' and lf[lem] > lf[form]: pass
            elif l != 'en' and ownpos == 'n' and tgt[0][0] == 'n' and form in (lem + 's', lem + 'es') : pass
            elif l == 'fr' and ownpos == 'n' and tgt[0][0] == 'a' and lem in core_words[l]: pass
            elif l == 'es' and tgt[0][0] in 'an' and lem in core_words[l] and form.startswith(lem[:-1]) and ownpos in 'an': pass
            elif l == 'fr' and tgt[0][0] in 'an' and lem in core_words[l] and form.startswith(lem[:3]) and ownpos in 'an': pass
            else: continue
        fmap[form] = lem
    for form, lem in FORCE[l].items():
        if form == lem or form in overridden[l]: fmap.pop(form, None)
        elif lem in heads: fmap[form] = lem

    rank = {}
    for w, r in freq[l].items():
        lem = fmap.get(w, w)
        if lem in heads and lem not in rank: rank[lem] = r
    order = sorted(rank, key=rank.get)
    rank = {w: i + 1 for i, w in enumerate(order)}
    keep = {w for w in heads if rank.get(w, 1e9) <= 25000 or w in core_words[l] or w in corpus[l]}
    keep |= {fmap[f] for f in corpus[l] if f in fmap}
    keep |= {w for w in core_words[l]}
    fmap = {f: m for f, m in fmap.items() if m in keep}
    grouped = defaultdict(list)
    for f, m in sorted(fmap.items()): grouped[m].append(f)
    ranked = [w for w in order if w in keep]
    json.dump({'forms': {m: ' '.join(fs) for m, fs in grouped.items()}, 'rank': ' '.join(ranked)},
              open(f'{OUT}/{l}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for pair, d in dicts.items():
        if not pair.startswith(l): continue
        out = {w: d[w] for w in sorted(keep) if w in d and d[w]}
        json.dump(out, open(f'{OUT}/{pair}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print(pair, len(out))
