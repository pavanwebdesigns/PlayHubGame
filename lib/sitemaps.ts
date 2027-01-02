import { GAMES_HOME } from '@/config/site';
import { visibleCollections } from '@/config/collections';
import { HUB_SLUGS } from '@/config/taxonomy';
import { contentUpdated, isIndexable } from '@/lib/content-gate';
import type { GameRecord } from '@/lib/catalog/types';
import { absoluteUrl } from '@/lib/seo';

export type SitemapUrl = { loc: string; lastmod: string | null };

function later(a: string | null, b: string | null): string | null {
  const dates = [a, b].filter((value): value is string => Boolean(value));
  if (dates.length === 0) return null;
  return dates.sort()[dates.length - 1]?.slice(0, 10) ?? null;
}

export function sitemapSets(
  games: readonly GameRecord[],
  now: Date,
): { pages: SitemapUrl[]; categories: SitemapUrl[]; games: SitemapUrl[] } {
  const pages: SitemapUrl[] = [
    // The start page is PlayHub Brain. Its other pages are in /brain/sitemap.xml.
    { loc: absoluteUrl('/'), lastmod: null },
    { loc: absoluteUrl(GAMES_HOME), lastmod: contentUpdated('pages', 'home') },
    { loc: absoluteUrl('/about/'), lastmod: null },
    { loc: absoluteUrl('/contact/'), lastmod: null },
    { loc: absoluteUrl('/privacy/'), lastmod: null },
    { loc: absoluteUrl('/cookies/'), lastmod: null },
    { loc: absoluteUrl('/terms/'), lastmod: null },
  ];
  if (isIndexable('pages', 'new')) {
    pages.push({
      loc: absoluteUrl('/new/'),
      lastmod: contentUpdated('pages', 'new'),
    });
  }
  for (const slug of ['reaction-time-test', 'cps-test'] as const) {
    if (isIndexable('originals', slug)) {
      pages.push({
        loc: absoluteUrl(`/originals/${slug}/`),
        lastmod: contentUpdated('originals', slug),
      });
    }
  }

  const categories: SitemapUrl[] = [];
  for (const hub of HUB_SLUGS) {
    const count = games.filter((game) => game.hub === hub).length;
    if (count > 0 && isIndexable('categories', hub)) {
      categories.push({
        loc: absoluteUrl(`/category/${hub}/`),
        lastmod: contentUpdated('categories', hub),
      });
    }
  }
  for (const collection of visibleCollections(games, now)) {
    if (isIndexable('collections', collection.slug)) {
      categories.push({
        loc: absoluteUrl(`/collection/${collection.slug}/`),
        lastmod: contentUpdated('collections', collection.slug),
      });
    }
  }

  const gameUrls: SitemapUrl[] = [];
  for (const game of games) {
    if (!isIndexable('games', game.slug)) continue;
    gameUrls.push({
      loc: absoluteUrl(`/game/${game.slug}/`),
      lastmod: later(contentUpdated('games', game.slug), game.updatedAt),
    });
  }

  return { pages, categories, games: gameUrls };
}

export function urlsetXml(urls: readonly SitemapUrl[]): string {
  const body = urls
    .map((url) => {
      const lastmod = url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : '';
      return `  <url><loc>${url.loc}</loc>${lastmod}</url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function sitemapIndexXml(locs: readonly string[]): string {
  const body = locs
    .map((loc) => `  <sitemap><loc>${loc}</loc></sitemap>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

export const SITEMAP_CHILDREN = [
  { key: 'pages', file: 'public/sitemap-pages.xml', path: '/sitemap-pages.xml' },
  { key: 'categories', file: 'public/sitemap-categories.xml', path: '/sitemap-categories.xml' },
  { key: 'games', file: 'public/sitemap-games.xml', path: '/sitemap-games.xml' },
] as const;

export type SitemapChild = (typeof SITEMAP_CHILDREN)[number];

/** A child sitemap is listed only after it has at least one URL. */
export function populatedSitemaps(sets: {
  pages: readonly SitemapUrl[];
  categories: readonly SitemapUrl[];
  games: readonly SitemapUrl[];
}): { child: SitemapChild; urls: readonly SitemapUrl[] }[] {
  return SITEMAP_CHILDREN.flatMap((child) => {
    const urls = sets[child.key];
    return urls.length > 0 ? [{ child, urls }] : [];
  });
}
