'use client';

import { GameShell, useGameShell } from '@/components/brain/GameShell';
import { NumberMemoryGame } from '@/components/brain/NumberMemoryGame';
import type { OriginalGame } from '@/config/originals';

function NumberMemoryPlay() {
  const { seed, playing } = useGameShell();
  if (!playing || seed === 0) return <div className="min-h-[28rem]" aria-hidden="true" />;
  return <NumberMemoryGame key={seed} seed={seed} />;
}

export function NumberMemorySlot({ game, seed }: { game: OriginalGame; seed?: number }) {
  return (
    <GameShell game={game} seed={seed}>
      <NumberMemoryPlay />
    </GameShell>
  );
}
