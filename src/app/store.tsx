import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { type Context, type Grade, grade, newWord, type Word, wordKey } from '../core/srs';
import {
  browserStorage,
  emptyState,
  logDay,
  memoryStorage,
  type Progress,
  progressKey,
  type Settings,
  type State,
  type Storage,
} from '../core/state';
import type { Lang, Pos } from '../core/types';

function pickStorage(): Storage {
  try {
    localStorage.setItem('lahilo.probe', '1');
    localStorage.removeItem('lahilo.probe');
    return browserStorage(localStorage);
  } catch {
    return memoryStorage();
  }
}

export class Store {
  state: State;
  error?: string;
  private subs = new Set<() => void>();
  constructor(private storage: Storage) {
    this.state = storage.load() ?? emptyState();
  }
  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => this.subs.delete(f);
  };
  get = () => this.state;
  set = (fn: (s: State) => State) => {
    const next = fn(this.state);
    if (next === this.state) return;
    this.state = next;
    try {
      this.storage.save(next);
      this.error = undefined;
    } catch {
      this.error = 'Your browser storage is full. Recent changes may not be saved.';
    }
    for (const f of this.subs) f();
  };
  reload() {
    this.state = this.storage.load() ?? emptyState();
    for (const f of this.subs) f();
  }
}

export const store = new Store(pickStorage());
window.addEventListener('storage', (e) => {
  if (e.key === 'lahilo.v1') store.reload();
});

export const useStore = () => useSyncExternalStore(store.subscribe, store.get);

export type NewWord = { lang: Lang; to: Lang; lemma: string; gloss: string; pos: Pos; context?: Context };

export const actions = {
  settings: (patch: Partial<Settings>) => store.set((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
  save(w: NewWord) {
    const key = wordKey(w.lang, w.to, w.lemma);
    store.set((s) => (s.words[key] ? s : logDay({ ...s, words: { ...s.words, [key]: newWord(w) } }, { saved: 1 })));
  },
  saveMany(ws: NewWord[]) {
    store.set((s) => {
      const words = { ...s.words };
      let n = 0;
      for (const w of ws) {
        const key = wordKey(w.lang, w.to, w.lemma);
        if (!words[key]) {
          words[key] = newWord(w);
          n++;
        }
      }
      return logDay({ ...s, words }, { saved: n });
    });
  },
  update: (key: string, fn: (w: Word) => Word) =>
    store.set((s) => (s.words[key] ? { ...s, words: { ...s.words, [key]: fn(s.words[key]) } } : s)),
  remove: (key: string) =>
    store.set((s) => {
      const { [key]: _, ...words } = s.words;
      return { ...s, words };
    }),
  restore: (w: Word) => store.set((s) => ({ ...s, words: { ...s.words, [w.key]: w } })),
  grade(key: string, g: Grade, seconds = 0) {
    store.set((s) => {
      const w = s.words[key];
      if (!w) return s;
      const next = {
        ...s,
        words: { ...s.words, [key]: grade(w, g) },
        history: [...s.history.slice(-1999), { key, grade: g, at: Date.now() }],
      };
      return logDay(next, { reviews: 1, correct: g === 'again' ? 0 : 1, seconds: Math.min(seconds, 60) });
    });
  },
  progress(bookId: string, lang: Lang, fn: (p: Progress) => Partial<Progress>) {
    const k = progressKey(bookId, lang);
    store.set((s) => {
      const cur: Progress = s.progress[k] ?? {
        bookId,
        lang,
        chapter: 0,
        passage: 0,
        done: [],
        lookups: 0,
        read: 0,
        updated: 0,
        lookedUp: [],
      };
      return { ...s, progress: { ...s.progress, [k]: { ...cur, ...fn(cur), updated: Date.now() } } };
    });
  },
  resetProgress: (bookId: string, lang: Lang) =>
    store.set((s) => {
      const { [progressKey(bookId, lang)]: _, ...progress } = s.progress;
      return { ...s, progress };
    }),
  log: (d: Parameters<typeof logDay>[1]) => store.set((s) => logDay(s, d)),
  toggleShelf: (id: string) =>
    store.set((s) => ({ ...s, shelf: s.shelf.includes(id) ? s.shelf.filter((x) => x !== id) : [...s.shelf, id] })),
};

// ---------- routing ----------

const onHash = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};

export function useRoute() {
  const hash = useSyncExternalStore(onHash, () => location.hash);
  return useMemo(() => {
    const [p, q = ''] = hash.replace(/^#/, '').split('?');
    const parts = p
      .split('/')
      .filter(Boolean)
      .map((x) => {
        try {
          return decodeURIComponent(x);
        } catch {
          return x;
        }
      });
    return { name: parts[0] ?? 'home', id: parts[1], sub: parts[2], query: new URLSearchParams(q), path: p };
  }, [hash]);
}

export const go = (to: string) => {
  location.hash = to;
};

// ---------- toasts ----------

type Toast = { id: number; text: string; action?: { label: string; run: () => void } };
const ToastCtx = createContext<(text: string, action?: Toast['action']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function Toasts({ children }: { children: ReactNode }) {
  const [t, setT] = useState<Toast>();
  const timer = useRef<number>(0);
  const show = useCallback((text: string, action?: Toast['action']) => {
    clearTimeout(timer.current);
    setT({ id: Date.now(), text, action });
    timer.current = window.setTimeout(() => setT(undefined), action ? 6000 : 3000);
  }, []);
  useEffect(() => {
    // Toasts raised just before navigating stay; older ones are dismissed.
    const onNav = () => setT((cur) => (cur && Date.now() - cur.id > 400 ? undefined : cur));
    window.addEventListener('hashchange', onNav);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('hashchange', onNav);
    };
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-zone" role="status" aria-live="polite">
        {t && (
          <div className="toast" key={t.id}>
            <span>{t.text}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action!.run();
                  setT(undefined);
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}
