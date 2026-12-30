'use client';

import { GameShell, useGameShell } from '@/components/brain/GameShell';
import { NightLaneGame } from '@/components/brain/NightLaneGame';
import type { OriginalGame } from '@/config/originals';

function NightLanePlay() {
  const { seed } = useGameShell();
  if (seed === 0) return <div className="min-h-[22rem]" aria-hidden="true" />;
  return <NightLaneGame key={seed} seed={seed} />;
}

export function NightLaneSlot({ game, seed }: { game: OriginalGame; seed?: number }) {
  return (
    <GameShell game={game} seed={seed}>
      <NightLanePlay />
    </GameShell>
  );
}
