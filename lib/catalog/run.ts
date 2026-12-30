import {
  COLLECTIONS,
  collectionSize,
  COLLECTION_MIN,
} from '@/config/collections';
import { curate } from '@/config/curation';
import { MAX_INVALID_RATIO, MIN_VALID_GAMES } from '@/config/site';
import { catalogWithinThresholds } from '@/lib/catalog/assess';
import { normalizeFeedItems } from '@/lib/catalog/normalize';
import {
  applyCoverWidths,
  coverWidthWarning,
  widthsFromGames,
} from '@/lib/catalog/cover-widths';
import type { CatalogSnapshot } from '@/lib/catalog/snapshot';
import type {
  CatalogMeta,
  CoverSample,
  GameRecord,
  SearchIndexEntry,
} from '@/lib/catalog/types';
import type { FeedFetchResult } from '@/lib/catalog/fetch-feed';

export class CatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogError';
  }
}

export type CatalogOutputs = {
  catalog: GameRecord[];
  curated: GameRecord[];
  searchIndex: SearchIndexEntry[];
  legacyIds: Record<string, string>;
  meta: CatalogMeta;
  coverWidths: Record<string, number>;
  coverWidthNote: string | null;
  unmapped: string[];
};

type BuildInput = {
  fetchFeed: () => Promise<FeedFetchResult>;
  loadSnapshot: () => CatalogSnapshot | null;
  measureCovers: (games: readonly GameRecord[]) => Promise<CoverSample>;
  loadCoverWidths?: () => Record<string, number>;
  measureCoverWidths?: (
    games: readonly GameRecord[],
    known: Readonly<Record<string, number>>,
  ) => Promise<{ widths: Record<string, number>; failed: number }>;
  now?: Date;
  withinThresholds?: (valid: number, invalid: number) => boolean;
};

function hubCounts(games: readonly GameRecord[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const game of games) {
    counts[game.hub] = (counts[game.hub] ?? 0) + 1;
  }
  return counts;
}

function assemble(
  catalog: readonly GameRecord[],
  details: {
    validCount: number;
    invalidCount: number;
    pagesFetched: number;
    feedModified: string | null;
    stale: boolean;
    coverSample: CoverSample;
    now: Date;
  },
): CatalogOutputs {
  const curated = curate(catalog);
  const legacyIds: Record<string, string> = {};
  for (const game of [...curated].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    legacyIds[game.id] = game.slug;
  }
  return {
    catalog: [...catalog],
    curated,
    searchIndex: curated.map((game) => ({
      slug: game.slug,
      title: game.title,
      hub: game.hub,
      tags: game.tags,
    })),
    legacyIds,
    coverWidths: widthsFromGames(catalog),
    coverWidthNote: null,
    meta: {
      generatedAt: details.now.toISOString(),
      feedModified: details.feedModified,
      validCount: details.validCount,
      invalidCount: details.invalidCount,
      curatedCount: curated.length,
      pagesFetched: details.pagesFetched,
      stale: details.stale,
      hubCounts: hubCounts(curated),
      collectionCounts: Object.fromEntries(
        COLLECTIONS.map((collection) => {
          const count = collectionSize(curated, collection.slug, details.now);
          return [collection.slug, { count, visible: count >= COLLECTION_MIN }];
        }),
      ),
      coverSample: details.coverSample,
      thresholds: {
        minValidGames: MIN_VALID_GAMES,
        maxInvalidRatio: MAX_INVALID_RATIO,
      },
    },
    unmapped: [],
  };
}

function fromSnapshot(input: BuildInput, reason: string): CatalogOutputs {
  const snapshot = input.loadSnapshot();
  if (!snapshot || !catalogWithinThresholds(snapshot.catalog.length, 0)) {
    throw new CatalogError(
      `Catalog build failed (${reason}) and no usable snapshot was found. Refusing to publish an empty catalog.`,
    );
  }
  const coverSample = snapshot.meta?.coverSample ?? {
    requested: 0,
    measured: 0,
    medianAspect: 0,
    aspects: [],
  };
  console.warn(
    `Using the last good catalog snapshot (${reason}). This build is stale.`,
  );
  const known = {
    ...widthsFromGames(snapshot.catalog),
    ...(input.loadCoverWidths?.() ?? {}),
  };
  const outputs = assemble(applyCoverWidths(snapshot.catalog, known), {
    validCount: snapshot.catalog.length,
    invalidCount: snapshot.meta?.invalidCount ?? 0,
    pagesFetched: snapshot.meta?.pagesFetched ?? 0,
    feedModified: snapshot.meta?.feedModified ?? null,
    stale: true,
    coverSample,
    now: input.now ?? new Date(),
  });
  outputs.coverWidths = known;
  outputs.coverWidthNote = null;
  outputs.unmapped = [];
  return outputs;
}

export async function buildCatalog(input: BuildInput): Promise<CatalogOutputs> {
  const within = input.withinThresholds ?? catalogWithinThresholds;
  try {
    const feed = await input.fetchFeed();
    const normalized = normalizeFeedItems(feed.items);
    if (normalized.unmapped.length > 0) {
      console.warn(
        `Unmapped categories: ${normalized.unmapped.join(', ')}. Placed in the casual hub; raw tags kept.`,
      );
    }
    for (const sample of normalized.invalidSamples)
      console.warn(`invalid game: ${sample}`);
    if (!within(normalized.catalog.length, normalized.invalidCount)) {
      console.warn(
        `Catalog thresholds failed: valid=${normalized.catalog.length} invalid=${normalized.invalidCount}`,
      );
      return fromSnapshot(input, 'thresholds');
    }
    const coverSample = await input.measureCovers(normalized.catalog);
    const known = input.loadCoverWidths?.() ?? {};
    const curatedIds = new Set(curate(normalized.catalog).map((game) => game.id));
    const toMeasure = normalized.catalog.filter((game) => curatedIds.has(game.id));
    const measured = input.measureCoverWidths
      ? await input.measureCoverWidths(toMeasure, known)
      : { widths: {}, failed: 0 };
    const widths = { ...known, ...measured.widths };
    const warning = coverWidthWarning(toMeasure.length, measured.failed);
    const outputs = assemble(applyCoverWidths(normalized.catalog, widths), {
      validCount: normalized.catalog.length,
      invalidCount: normalized.invalidCount,
      pagesFetched: feed.pagesFetched,
      feedModified: feed.feedModified,
      stale: false,
      coverSample,
      now: input.now ?? new Date(),
    });
    outputs.coverWidths = widths;
    outputs.coverWidthNote = warning;
    outputs.unmapped = normalized.unmapped;
    return outputs;
  } catch (error) {
    if (error instanceof CatalogError) throw error;
    console.warn(
      error instanceof Error ? error.message : 'Catalog fetch failed',
    );
    return fromSnapshot(input, 'fetch');
  }
}
