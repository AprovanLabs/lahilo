import '@fontsource-variable/figtree';
import '@fontsource-variable/literata';
import './styles.css';
import { BarChart3, BookOpen, Layers, PenLine, RotateCw, Settings } from 'lucide-react';
import { Component, type ComponentType, lazy, type ReactNode, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { loadLexicon } from './app/data';
import { store, Toasts, useRoute, useStore } from './app/store';
import { ErrorState, LangTag, Loading } from './app/ui';
import { myWords } from './core/plan';
import { isDue } from './core/srs';
import { BookPage } from './screens/BookPage';
import { LibraryScreen } from './screens/Library';
import { ReaderScreen } from './screens/Reader';
import { Welcome } from './screens/Welcome';

const RELOADED = 'lahilo.reloaded';

/** After a release, an open tab may ask for a chunk that no longer exists. Reload once to pick up the new build. */
function screen<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((e) => {
      try {
        if (navigator.onLine && Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) > 60_000) {
          sessionStorage.setItem(RELOADED, String(Date.now()));
          location.reload();
          return new Promise<never>(() => {});
        }
      } catch {}
      throw e;
    }),
  );
}

const CheckScreen = screen(() => import('./screens/Check').then((m) => ({ default: m.CheckScreen })));
const ReviewScreen = screen(() => import('./screens/Review').then((m) => ({ default: m.ReviewScreen })));
const WordsScreen = screen(() => import('./screens/Words').then((m) => ({ default: m.WordsScreen })));
const ProgressPage = screen(() => import('./screens/ProgressPage').then((m) => ({ default: m.ProgressPage })));
const StudioScreen = screen(() => import('./screens/Studio').then((m) => ({ default: m.StudioScreen })));
const PrivacyScreen = screen(() => import('./screens/Privacy').then((m) => ({ default: m.PrivacyScreen })));
const SettingsScreen = screen(() => import('./screens/Settings').then((m) => ({ default: m.SettingsScreen })));

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <ErrorState detail="This screen ran into a problem. Your data is safe." retry={() => location.reload()} />
    ) : (
      this.props.children
    );
  }
}

const NAV = [
  ['home', '#/', 'Library', BookOpen],
  ['review', '#/review', 'Review', RotateCw],
  ['words', '#/words', 'Words', Layers],
  ['progress', '#/progress', 'Progress', BarChart3],
  ['studio', '#/studio', 'Studio', PenLine],
] as const;

const TITLES: Record<string, string> = {
  ...Object.fromEntries(NAV.map(([k, , label]) => [k, label])),
  home: 'Learn languages by reading',
  book: 'Book',
  read: 'Reading',
  check: 'Chapter check',
  settings: 'Settings',
  privacy: 'Privacy policy',
};

function App() {
  const state = useStore();
  const route = useRoute();
  const { theme, onboarded, learn, know } = state.settings;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on navigation
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.path]);
  const page = onboarded || route.name === 'privacy' ? route.name : 'home';
  useEffect(() => {
    document.title = `lahilo · ${Object.hasOwn(TITLES, page) ? TITLES[page] : 'Page not found'}`;
  }, [page]);
  useEffect(() => {
    if (!onboarded) return;
    const t = setTimeout(() => loadLexicon(learn, know).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [onboarded, learn, know]);

  if (!onboarded)
    return route.name === 'privacy' ? (
      <Boundary key={route.path}>
        <Suspense fallback={<Loading />}>
          <PrivacyScreen />
        </Suspense>
      </Boundary>
    ) : (
      <Welcome />
    );
  const due = myWords(state).filter((w) => isDue(w)).length;
  const { name, id, sub } = route;
  const screen =
    name === 'home' ? (
      <LibraryScreen />
    ) : name === 'book' && id ? (
      <BookPage id={id} />
    ) : name === 'read' && id ? (
      <ReaderScreen id={id} />
    ) : name === 'check' && id ? (
      <CheckScreen id={id} chapter={Number(sub ?? 0)} />
    ) : name === 'review' ? (
      <ReviewScreen />
    ) : name === 'words' ? (
      <WordsScreen />
    ) : name === 'progress' ? (
      <ProgressPage />
    ) : name === 'studio' ? (
      <StudioScreen id={id} />
    ) : name === 'settings' ? (
      <SettingsScreen />
    ) : name === 'privacy' ? (
      <PrivacyScreen />
    ) : (
      <ErrorState title="Page not found" />
    );

  const body = (
    <Boundary key={route.path}>
      {store.error && <p className="banner error">{store.error}</p>}
      <Suspense fallback={<Loading />}>{screen}</Suspense>
    </Boundary>
  );
  if (name === 'read' && id) return body;
  const current = name === 'book' || name === 'check' ? 'home' : name;
  return (
    <div className="shell">
      <header className="topbar">
        <a href="#/" className="brand" aria-label="lahilo home">
          <img className="logo" src={theme === 'dark' ? '/brand/logo-dark.png' : '/brand/logo-6x.png'} alt="lahilo" />
        </a>
        <nav aria-label="Main">
          {NAV.map(([k, href, label, Icon]) => (
            <a key={k} href={href} aria-current={current === k ? 'page' : undefined}>
              <Icon size={18} />
              <span>{label}</span>
              {k === 'review' && due > 0 && <b className="count">{due > 99 ? '99+' : due}</b>}
            </a>
          ))}
        </nav>
        <a
          href="#/settings"
          className="me"
          aria-label="Settings"
          aria-current={name === 'settings' ? 'page' : undefined}
        >
          <LangTag lang={learn} kind="learn" />
          <LangTag lang={know} kind="know" />
          <Settings size={18} />
        </a>
      </header>
      {body}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <Toasts>
    <App />
  </Toasts>,
);
