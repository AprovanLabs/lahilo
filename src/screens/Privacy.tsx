import { ArrowLeft } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useAsync } from '../app/data';
import { useStore } from '../app/store';
import { ErrorState, Loading } from '../app/ui';

/** The static page is the single source, so the public URL and the app always match. */
async function loadPolicy() {
  // Bundled apps need the file name; some hosts serve the page only at /privacy.
  for (const url of ['/privacy.html', '/privacy']) {
    const r = await fetch(url).catch(() => undefined);
    if (!r?.ok) continue;
    const article = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('article');
    if (article) return article.innerHTML;
  }
  throw new Error('Could not load the privacy policy');
}

// Section links would otherwise be read as app routes.
function followSection(e: MouseEvent<HTMLElement>) {
  const href = (e.target as Element).closest('a')?.getAttribute('href');
  if (!href?.startsWith('#')) return;
  e.preventDefault();
  e.currentTarget.querySelector(`#${CSS.escape(href.slice(1))}`)?.scrollIntoView();
}

export function PrivacyScreen() {
  const { onboarded } = useStore().settings;
  const { data, error, retry } = useAsync(loadPolicy, []);
  if (error)
    return (
      <ErrorState
        title="Couldn’t load the privacy policy"
        detail="Check your connection and try again."
        retry={retry}
      />
    );
  if (!data) return <Loading />;
  return (
    <main className="container narrow-c stack loose">
      {!onboarded && (
        <a className="link" href="#/">
          <ArrowLeft size={16} /> Back
        </a>
      )}
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: our own bundled page */}
      <article className="prose" onClick={followSection} dangerouslySetInnerHTML={{ __html: data }} />
    </main>
  );
}
