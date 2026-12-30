import {
  hasPublishedOriginals,
  listOriginals,
  showOriginalDrafts,
} from '@/config/originals';
import { isIndexable } from '@/lib/content-gate';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'PlayHub Originals',
  description: 'Small games we made: click tests, reaction time, number memory, and Night Lane.',
  path: '/originals/',
  index: hasPublishedOriginals(),
});

export default function OriginalsIndexPage() {
  const includeDrafts = showOriginalDrafts();
  const games = listOriginals({ includeDrafts });
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-4 text-display-sm text-ink">PlayHub Originals</h1>
      <p className="mb-6 max-w-prose text-ink">
        Games we made. They run in this page. No download.
      </p>
      {games.length === 0 ? (
        <p className="text-ink-muted">No originals are published yet.</p>
      ) : (
        <ul className="grid gap-3">
          {games.map((game) => {
            const draft = !isIndexable('originals', game.slug);
            return (
              <li key={game.slug}>
                <a
                  href={`/originals/${game.slug}/`}
                  className="flex min-h-tap items-center justify-between rounded-tile bg-deck px-4 py-3 text-ink"
                >
                  <span>{game.title}</span>
                  {draft ? <span className="text-ink-muted">Draft</span> : null}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
