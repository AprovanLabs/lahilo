import { ArrowLeft } from 'lucide-react';
import { useAsync } from '../app/data';
import { useStore } from '../app/store';
import { ErrorState, Loading } from '../app/ui';

/** The static page is the single source, so the public URL and the app always match. */
async function loadPolicy() {
  const r = await fetch('/privacy/index.html');
  if (!r.ok) throw new Error(`Could not load the privacy policy (${r.status})`);
  const article = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('article');
  if (!article) throw new Error('Privacy policy is missing');
  return article.innerHTML;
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
      <article className="prose" dangerouslySetInnerHTML={{ __html: data }} />
    </main>
  );
}
