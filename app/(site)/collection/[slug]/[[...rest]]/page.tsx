import { GAMES_HOME } from '@/config/site';
import { notFound } from 'next/navigation';
import { GameListing } from '@/components/listing/GameListing';
import { COLLECTIONS, visibleCollections } from '@/config/collections';
import { loadCurated } from '@/lib/catalog/load';
import { buildToday } from '@/lib/build-clock';
import { loadContent } from '@/lib/content';
import { isIndexable } from '@/lib/content-gate';
import { pageCount, pageSlice } from '@/lib/listing';
import { listingGames, listingRests, parsedListing } from '@/lib/listing-build';
import { listingMeta } from '@/lib/listing-meta';
import { pageMetadata } from '@/lib/seo';
import { toTileGame } from '@/lib/tile-game';

export const dynamicParams = false;

export function generateStaticParams() {
  const now = buildToday();
  const games = loadCurated();
  const params: { slug: string; rest?: string[] }[] = [];
  for (const collection of visibleCollections(games, now)) {
    const matched = games.filter((game) => collection.matches(game, now));
    for (const rest of listingRests(matched, { defaultSort: 'popular', tags: false })) {
      params.push({ slug: collection.slug, rest });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; rest?: string[] }>;
}) {
  const { slug, rest } = await params;
  const collection = COLLECTIONS.find((item) => item.slug === slug);
  const query = parsedListing(rest, 'popular');
  if (!collection || !query) return {};
  const doc = loadContent('collections', slug);
  const now = buildToday();
  const matched = loadCurated().filter((game) => collection.matches(game, now));
  const meta = listingMeta({
    name: collection.name,
    summary:
      doc?.summary ??
      `${collection.name} you can play free in your browser on PlayHubPlace.`,
    query,
    pages: pageCount(listingGames(matched, query).length),
    base: `/collection/${slug}`,
    defaultSort: 'popular',
    indexable: isIndexable('collections', slug),
    kind: 'collection',
  });
  return pageMetadata({ ...meta, absoluteTitle: true });
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string; rest?: string[] }>;
}) {
  const { slug, rest } = await params;
  const now = buildToday();
  const games = loadCurated();
  const collection = visibleCollections(games, now).find((item) => item.slug === slug);
  const query = parsedListing(rest, 'popular');
  if (!collection || !query) notFound();
  const matched = games.filter((game) => collection.matches(game, now));
  const filtered = listingGames(matched, query);
  const pages = pageCount(filtered.length);
  if (query.page > pages) notFound();
  return (
    <GameListing
      title={collection.name}
      intro={loadContent('collections', slug)}
      games={pageSlice(filtered, query.page).map((game) => toTileGame(game))}
      query={query}
      pages={pages}
      base={`/collection/${slug}`}
      crumbs={[
        { href: GAMES_HOME, label: 'Home' },
        { href: `/collection/${slug}/`, label: collection.name },
      ]}
    />
  );
}
