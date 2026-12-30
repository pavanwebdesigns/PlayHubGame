import { notFound } from 'next/navigation';
import { ContentBlocks } from '@/components/content/ContentBlocks';
import { OriginalGameSlot } from '@/components/originals/OriginalGameSlot';
import {
  ORIGINALS,
  isOriginalSlug,
  originalBySlug,
  showOriginalDrafts,
} from '@/config/originals';
import { loadContent } from '@/lib/content';
import { isIndexable } from '@/lib/content-gate';
import { pageMetadata } from '@/lib/seo';

export const dynamicParams = false;

export function generateStaticParams() {
  return ORIGINALS.map((game) => ({ slug: game.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isOriginalSlug(slug)) return {};
  const doc = loadContent('originals', slug);
  return pageMetadata({
    title: doc?.title ?? slug,
    description: doc?.summary ?? 'A PlayHubPlace original.',
    path: `/originals/${slug}/`,
    index: isIndexable('originals', slug),
    ogType: 'article',
  });
}

export default async function OriginalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isOriginalSlug(slug)) notFound();
  const game = originalBySlug(slug);
  if (!game) notFound();
  const published = isIndexable('originals', slug);
  if (!published && !showOriginalDrafts()) notFound();
  const doc = loadContent('originals', slug);
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <p className="mb-2">
        <a href="/originals/" className="text-play">
          PlayHub Originals
        </a>
      </p>
      <h1 className="mb-2 text-display-sm text-ink">{doc?.title ?? game.title}</h1>
      {!published ? (
        <p className="mb-4 text-ink-muted">Draft. This page stays out of search until it is published.</p>
      ) : null}
      <p className="mb-4 max-w-prose text-ink">{game.how}</p>
      <div data-original-slot="">
        <OriginalGameSlot game={game} />
      </div>
      {doc ? (
        <div className="mt-8">
          <ContentBlocks blocks={doc.blocks} />
        </div>
      ) : null}
    </main>
  );
}
