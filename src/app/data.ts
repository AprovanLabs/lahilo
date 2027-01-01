import { useEffect, useMemo, useState } from 'react';
import type { AiRequest, AiResponse, AiStatus, AiTask } from '../core/ai';
import { type Dict, type LangPack, Lexicon, type Shard } from '../core/lexicon';
import { type Distractor, distractorPool } from '../core/quiz';
import type { Book, BookMeta, Lang } from '../core/types';
import { store, useStore } from './store';

const cache = new Map<string, Promise<any>>();

function getJson<T>(url: string): Promise<T> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

const loadIndex = () => getJson<BookMeta[]>('/content/index.json');

async function loadBook(id: string): Promise<Book> {
  const local = store.state.imports.find((b) => b.id === id);
  if (local) return local;
  const index = await loadIndex();
  if (!index.some((b) => b.id === id)) throw new NotFound();
  return getJson<Book>(`/content/${id}.json`);
}
export class NotFound extends Error {}

const lexicons = new Map<string, Lexicon>();
const pools = new Map<Lexicon, Distractor[]>();

export async function loadLexicon(from: Lang, to: Lang): Promise<Lexicon> {
  const k = `${from}-${to}`;
  const hit = lexicons.get(k);
  if (hit) return hit;
  const [pack, dict] = await Promise.all([
    getJson<LangPack>(`/lexicon/${from}.json`),
    getJson<Dict>(`/lexicon/${k}.json`),
  ]);
  const lex = lexicons.get(k) ?? Lexicon.fromPack(from, to, pack, dict);
  lexicons.set(k, lex);
  return lex;
}

async function loadShard(bookId: string, from: Lang, to: Lang): Promise<Lexicon> {
  const full = lexicons.get(`${from}-${to}`);
  if (full) return full;
  return Lexicon.fromShard(from, to, await getJson<Shard>(`/content/${bookId}.${from}.lex.json`));
}

export function poolFor(lex: Lexicon) {
  let p = pools.get(lex);
  if (!p) {
    p = distractorPool(lex);
    pools.set(lex, p);
  }
  return p;
}

type Async<T> = { data?: T; error?: Error; loading: boolean; retry: () => void };

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): Async<T> {
  const [st, setSt] = useState<{ data?: T; error?: Error; loading: boolean }>({ loading: true });
  const [n, setN] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: caller supplies deps
  useEffect(() => {
    let live = true;
    setSt({ loading: true });
    fn().then(
      (data) => live && setSt({ data, loading: false }),
      (error) => live && setSt({ error, loading: false }),
    );
    return () => {
      live = false;
    };
  }, [...deps, n]);
  return { ...st, retry: () => setN((x) => x + 1) };
}

export function useLibrary() {
  const { imports } = useStore();
  const idx = useAsync(loadIndex, []);
  const books = useMemo<BookMeta[]>(() => [...imports, ...(idx.data ?? [])], [imports, idx.data]);
  return { ...idx, books };
}

export function useBook(id: string) {
  const { imports, lessons } = useStore();
  const local = imports.find((b) => b.id === id);
  const res = useAsync(() => loadBook(id), [id, !!local]);
  const base = local ?? (res.data?.id === id ? res.data : undefined);
  const book = useMemo(
    () => (base && lessons[id] && base.kind !== 'import' ? { ...base, lesson: lessons[id] } : base),
    [base, lessons, id],
  );
  return { ...res, data: book, loading: !book && !res.error };
}

/** Full lexicon, optionally preceded by a small per-book shard. */
export function useLexicon(from: Lang, to: Lang, book?: BookMeta) {
  const shardId = book && book.kind !== 'import' ? book.id : undefined;
  const [st, setSt] = useState<{ lex?: Lexicon; error?: Error }>({});
  const [n, setN] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: n triggers retries
  useEffect(() => {
    let live = true;
    const full = lexicons.get(`${from}-${to}`);
    if (full) {
      setSt({ lex: full });
      return;
    }
    setSt({});
    let shardOk = false;
    const shard = shardId
      ? loadShard(shardId, from, to).then(
          (lex) => {
            shardOk = true;
            if (live) setSt((s) => (s.lex ? s : { lex }));
          },
          () => {},
        )
      : Promise.resolve();
    shard.then(() =>
      loadLexicon(from, to).then(
        (lex) => live && setSt({ lex }),
        (error) => live && !shardOk && setSt({ error }),
      ),
    );
    return () => {
      live = false;
    };
  }, [from, to, shardId, n]);
  const lex = st.lex && st.lex.from === from && st.lex.to === to ? st.lex : lexicons.get(`${from}-${to}`);
  return { lex, error: st.error, retry: () => setN((x) => x + 1) };
}

// ---------- AI ----------

const OFF: AiStatus = { mode: 'off', needsCode: false, remaining: 0, imports: false };
/** Set at build time for hosts with no API, so the app never asks for AI status. */
export const STATIC_HOST = import.meta.env.VITE_LAHILO_STATIC === '1';
let statusP: Promise<AiStatus> | undefined;
function aiStatus(refresh = false) {
  if (STATIC_HOST) return Promise.resolve(OFF);
  if (!statusP || refresh)
    statusP = fetch('/api/ai/status')
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : OFF))
      .catch(() => OFF);
  return statusP!;
}

// sessionStorage throws when the browser blocks storage, so fall back to memory.
let memoryCode = '';
export function getCode() {
  try {
    return sessionStorage.getItem('lahilo.code') ?? memoryCode;
  } catch {
    return memoryCode;
  }
}
export function setCode(c: string) {
  memoryCode = c;
  try {
    if (c) sessionStorage.setItem('lahilo.code', c);
    else sessionStorage.removeItem('lahilo.code');
  } catch {}
}

export function useAi(book?: BookMeta) {
  const [status, setStatus] = useState<AiStatus>(OFF);
  useEffect(() => {
    aiStatus().then(setStatus);
  }, []);
  const ready = status.mode !== 'off' && (!status.needsCode || !!getCode());
  const imported = book?.kind === 'import';
  return {
    status,
    /** AI on built-in text. */
    enabled: ready && !imported,
    /** AI on imported text, for Studio only and after confirmation. */
    imports: ready && imported && !!status.imports,
    refresh: () => aiStatus(true).then(setStatus),
  };
}

export const isBuiltIn = async (id: string) => (await loadIndex()).some((b) => b.id === id);

export async function askAi<T extends AiTask>(req: AiRequest<T>): Promise<AiResponse<T>> {
  const r = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-lahilo-code': getCode() },
    body: JSON.stringify(req),
  }).catch(() => {
    throw new Error('Couldn’t reach the AI service. Check your connection and try again.');
  });
  const body = await r.json().catch(() => ({}));
  aiStatus(true);
  if (!r.ok) throw new Error(body.error ?? 'AI is unavailable right now.');
  return body;
}
