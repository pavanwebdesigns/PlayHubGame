'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { buttonClass } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import type { OriginalGame } from '@/config/originals';
import { scoreLabel } from '@/lib/brain/number-memory';
import {
  emptyScores,
  readScores,
  recordScore,
  writeScores,
  type ScoreBoard,
} from '@/lib/brain/scores';
import { track } from '@/lib/analytics';
import { shareOrCopy } from '@/lib/share';

export type ShellPhase = 'intro' | 'countdown' | 'play' | 'result';
export type PromptKind = 'idle' | 'show' | 'input';

export type GameApi = {
  pause: () => void;
  resume: () => void;
  interruptShow: () => void;
  promptKind: () => PromptKind;
};

export type ShellContextValue = {
  register: (api: GameApi) => void;
  onEnded: (score: number, label: string, note?: string) => void;
  seed: number;
  paused: boolean;
  playing: boolean;
};

const GameApiContext = createContext<ShellContextValue | null>(null);

export function useGameShell(): ShellContextValue {
  const value = useContext(GameApiContext);
  if (!value) throw new Error('useGameShell must be used inside GameShell');
  return value;
}

function freshSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) || 1;
}

function unitLabel(game: OriginalGame, score: number, fallback: string): string {
  if (game.slug === 'number-memory') return scoreLabel(score);
  return fallback;
}

export function GameShell({
  game,
  seed,
  children,
}: {
  game: OriginalGame;
  seed?: number;
  children: ReactNode;
}) {
  const { showToast } = useToast();
  const [phase, setPhase] = useState<ShellPhase>('intro');
  const [count, setCount] = useState<3 | 2 | 1 | null>(null);
  const [paused, setPaused] = useState(false);
  const [hiddenDuringShow, setHiddenDuringShow] = useState(false);
  const [runSeed, setRunSeed] = useState(0);
  const [board, setBoard] = useState<ScoreBoard>(emptyScores);
  const [last, setLast] = useState<{
    score: number;
    label: string;
    note?: string;
    newBest: boolean;
  } | null>(null);
  const apiRef = useRef<GameApi | null>(null);
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const introBoard = phase === 'intro' && typeof window !== 'undefined' ? readScores(game.storageKey) : board;

  const beginPlay = useCallback(() => {
    setRunSeed(seed ?? freshSeed());
    setPaused(false);
    setHiddenDuringShow(false);
    setLast(null);
    setPhase('play');
  }, [seed]);

  function startFromIntro() {
    setBoard(readScores(game.storageKey));
    if (reduceMotion.current) {
      beginPlay();
      return;
    }
    setPhase('countdown');
    setCount(3);
  }

  useEffect(() => {
    if (phase !== 'countdown' || count == null) return;
    const timer = window.setTimeout(() => {
      if (count <= 1) {
        beginPlay();
        return;
      }
      setCount((prev) => (prev === 3 ? 2 : 1));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [phase, count, beginPlay]);

  useEffect(() => {
    if (phase !== 'play') return;
    function onVisibility() {
      if (document.hidden) {
        const showing = apiRef.current?.promptKind() === 'show';
        setHiddenDuringShow(showing);
        apiRef.current?.pause();
        setPaused(true);
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  function continuePlay() {
    if (hiddenDuringShow) apiRef.current?.interruptShow();
    else apiRef.current?.resume();
    setHiddenDuringShow(false);
    setPaused(false);
  }

  const onEnded = useCallback(
    (score: number, label: string, note?: string) => {
      const at = new Date().toISOString();
      const previous = readScores(game.storageKey);
      const next = recordScore(previous, { at, score, label }, game.scoreMode);
      writeScores(game.storageKey, next);
      setBoard(next);
      const newBest = previous.best == null ? score > 0 : score > previous.best;
      setLast({ score, label, note, newBest });
      setPhase('result');
      setPaused(false);
      track({ name: 'original_result', slug: game.slug, score });
    },
    [game.scoreMode, game.slug, game.storageKey],
  );

  const register = useCallback((api: GameApi) => {
    apiRef.current = api;
  }, []);

  async function share() {
    if (!last) return;
    const outcome = await shareOrCopy({
      title: game.title,
      text: `I scored ${last.label} on PlayHubPlace ${game.title}.`,
      url: window.location.href,
    });
    if (outcome === 'shared' || outcome === 'copied') {
      track({
        name: 'share',
        slug: game.slug,
        method: outcome === 'shared' ? 'native' : 'copy',
      });
    }
    if (outcome === 'copied') showToast('Link copied');
  }

  const context: ShellContextValue = {
    register,
    onEnded,
    seed: runSeed,
    paused,
    playing: phase === 'play' && !paused,
  };

  const shownBoard = phase === 'intro' ? introBoard : board;
  const bestText =
    shownBoard.best != null
      ? `Your best: ${unitLabel(game, shownBoard.best, String(shownBoard.best))}`
      : null;

  return (
    <GameApiContext.Provider value={context}>
      <div
        data-game-phase={phase}
        className="relative mx-auto flex w-full max-w-xl flex-col rounded-sheet bg-raised p-4"
      >
        {phase === 'intro' ? (
          <div className="flex min-h-[22rem] flex-col items-center justify-center gap-4 text-center">
            {bestText ? <p className="text-ink-muted">{bestText}</p> : null}
            <button
              type="button"
              className={buttonClass('play', 'lg')}
              onClick={startFromIntro}
            >
              Play
            </button>
          </div>
        ) : null}

        {phase === 'countdown' ? (
          <div className="flex min-h-[22rem] flex-col items-center justify-center gap-4 text-center">
            <p className="text-display text-ink" aria-live="assertive">
              {count}
            </p>
            <button
              type="button"
              className="press inline-flex min-h-tap items-center justify-center rounded-button border border-edge bg-deck px-5 text-ink"
              onClick={beginPlay}
            >
              Play
            </button>
          </div>
        ) : null}

        {phase === 'play' ? (
          <div className="relative min-h-[22rem]">
            <div
              className={paused ? 'hidden' : undefined}
              hidden={paused}
              inert={paused ? true : undefined}
              aria-hidden={paused || undefined}
            >
              {children}
            </div>
            {paused ? (
              <div className="flex min-h-[22rem] flex-col items-center justify-center gap-4 text-center">
                <p className="text-ink">Paused. This tab was hidden, so the board is hidden too.</p>
                <button type="button" className={buttonClass('play', 'lg')} onClick={continuePlay}>
                  Continue
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {phase === 'result' && last ? (
          <div className="flex min-h-[22rem] flex-col items-center justify-center gap-3 text-center">
            <p className="font-display text-display text-ink" role="status">
              {last.label}
            </p>
            {last.newBest ? <p className="text-ok">New best!</p> : null}
            {last.note ? <p className="text-ink">{last.note}</p> : null}
            {board.best != null ? (
              <p className="text-ink-muted">
                Your best: {unitLabel(game, board.best, last.label)}
              </p>
            ) : null}
            {board.recent.length > 1 ? (
              <ol className="w-full max-w-xs text-center text-ink-muted">
                {board.recent.slice(1).map((entry) => (
                  <li key={entry.at}>{unitLabel(game, entry.score, entry.label)}</li>
                ))}
              </ol>
            ) : null}
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                className={buttonClass('play', 'lg')}
                onClick={startFromIntro}
              >
                Try again
              </button>
              <button
                type="button"
                className="press inline-flex min-h-tap items-center justify-center rounded-button border border-edge bg-deck px-5 text-ink"
                onClick={() => void share()}
              >
                Share
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </GameApiContext.Provider>
  );
}
