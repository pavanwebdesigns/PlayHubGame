'use client';

import dynamic from 'next/dynamic';
import type { OriginalGame } from '@/config/originals';

const Placeholder = () => <div className="min-h-[28rem]" aria-hidden="true" />;

const CpsTest = dynamic(
  () => import('@/components/originals/CpsTest').then((mod) => mod.CpsTest),
  { ssr: false, loading: Placeholder },
);
const ReactionTest = dynamic(
  () => import('@/components/originals/ReactionTest').then((mod) => mod.ReactionTest),
  { ssr: false, loading: Placeholder },
);
const NumberMemorySlot = dynamic(
  () => import('@/components/brain/NumberMemorySlot').then((mod) => mod.NumberMemorySlot),
  { loading: Placeholder },
);
const NightLaneSlot = dynamic(
  () => import('@/components/brain/NightLaneSlot').then((mod) => mod.NightLaneSlot),
  { loading: Placeholder },
);
const LitWindowsSlot = dynamic(
  () => import('@/components/brain/LitWindowsSlot').then((mod) => mod.LitWindowsSlot),
  { loading: Placeholder },
);

export function OriginalGameSlot({ game, seed }: { game: OriginalGame; seed?: number }) {
  if (game.slug === 'cps-test') return <CpsTest />;
  if (game.slug === 'reaction-time-test') return <ReactionTest />;
  if (game.slug === 'number-memory') return <NumberMemorySlot game={game} seed={seed} />;
  if (game.slug === 'night-lane') return <NightLaneSlot game={game} seed={seed} />;
  if (game.slug === 'lit-windows') return <LitWindowsSlot game={game} />;
  return <Placeholder />;
}
