import { isIndexable } from '@/lib/content-gate';
import type { ScoreMode } from '@/lib/brain/scores';

export type OriginalKind = 'legacy' | 'brain';

export type OriginalGame = {
  slug: string;
  title: string;
  kind: OriginalKind;
  how: string;
  scoreMode: ScoreMode;
  storageKey: string;
};

export const ORIGINALS = [
  {
    slug: 'cps-test',
    title: 'CPS test',
    kind: 'legacy',
    how: 'Tap as fast as you can until the timer ends.',
    scoreMode: 'high',
    storageKey: 'ph:cps-best:v1',
  },
  {
    slug: 'reaction-time-test',
    title: 'Reaction time test',
    kind: 'legacy',
    how: 'Wait for the color change, then tap.',
    scoreMode: 'low',
    storageKey: 'ph:reaction-best:v1',
  },
  {
    slug: 'number-memory',
    title: 'Number memory',
    kind: 'brain',
    how: 'A number appears, then hides. Type it back. Each clear round adds one digit. One miss ends the game.',
    scoreMode: 'high',
    storageKey: 'ph:brain:number-memory:v1',
  },
  {
    slug: 'night-lane',
    title: 'Night Lane',
    kind: 'brain',
    how: 'A sign flashes one blocked lane, then vanishes. Change lane, dodge traffic, and keep your speed for 60 seconds.',
    scoreMode: 'high',
    storageKey: 'ph:brain:night-lane:v1',
  },
  {
    slug: 'lit-windows',
    title: 'Lit Windows',
    kind: 'brain',
    how: 'Watch the yellow windows, then tap them back. Memory practice. Scores stay on this device.',
    scoreMode: 'high',
    storageKey: 'ph:brain:lit-windows:v1',
  },
] as const satisfies readonly OriginalGame[];

export type OriginalSlug = (typeof ORIGINALS)[number]['slug'];

const BY_SLUG = new Map<string, OriginalGame>(ORIGINALS.map((game) => [game.slug, game]));

export function isOriginalSlug(slug: string): slug is OriginalSlug {
  return BY_SLUG.has(slug);
}

export function originalBySlug(slug: string): OriginalGame | undefined {
  return BY_SLUG.get(slug);
}

export function listOriginals(input: { includeDrafts: boolean }): OriginalGame[] {
  return ORIGINALS.filter((game) => input.includeDrafts || isIndexable('originals', game.slug));
}

export function showOriginalDrafts(): boolean {
  return process.env.PH_MAIN_BUILD !== '1';
}

export function hasPublishedOriginals(): boolean {
  return ORIGINALS.some((game) => isIndexable('originals', game.slug));
}
