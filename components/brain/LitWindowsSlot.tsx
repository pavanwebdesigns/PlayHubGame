'use client';

import { useSyncExternalStore } from 'react';
import { GameShell } from '@/components/brain/GameShell';
import { LitWindowsGame } from '@/components/brain/LitWindowsGame';
import type { OriginalGame } from '@/config/originals';
import { parseChallenge, type ChallengeLink } from '@/lib/brain/lit-windows';

let cachedSearch = '';
let cachedChallenge: ChallengeLink | null = null;

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener('popstate', onStoreChange);
  return () => window.removeEventListener('popstate', onStoreChange);
}

function clientChallenge(): ChallengeLink | null {
  const search = window.location.search;
  if (search !== cachedSearch) {
    cachedSearch = search;
    cachedChallenge = parseChallenge(search);
  }
  return cachedChallenge;
}

function serverChallenge(): ChallengeLink | null {
  return null;
}

function clientReady(): boolean {
  return true;
}

function serverReady(): boolean {
  return false;
}

export function LitWindowsSlot({ game }: { game: OriginalGame }) {
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  const challenge = useSyncExternalStore(subscribe, clientChallenge, serverChallenge);

  return (
    <GameShell game={game} ownScreens>
      {ready ? <LitWindowsGame challenge={challenge} /> : <div className="lw-stage" aria-hidden="true" />}
    </GameShell>
  );
}
