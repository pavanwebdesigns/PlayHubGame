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
  onEnded: (score: number, label: string) => void;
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

const BOARD_MIN_HEIGHT = 'min-h-[28rem]';

function freshSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) || 1;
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
  const [last, setLast] = useState<{ score: number; label: string } | null>(null);
  const apiRef = useRef<GameApi | null>(null);
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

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
    (score: number, label: string) => {
      const at = new Date().toISOString();
      const next = recordScore(readScores(game.storageKey), { at, score, label }, game.scoreMode);
      writeScores(game.storageKey, next);
      setBoard(next);
      setLast({ score, label });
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

  return (
    <GameApiContext.Provider value={context}>
      <div className={`relative ${BOARD_MIN_HEIGHT}`}>
        {phase === 'intro' ? (
          <div className="flex min-h-[28rem] flex-col items-center justify-center gap-4 text-center">
            <button type="button" className={buttonClass('play')} onClick={startFromIntro}>
              Play
            </button>
          </div>
        ) : null}

        {phase === 'countdown' ? (
          <div className="flex min-h-[28rem] flex-col items-center justify-center gap-4 text-center">
            <p className="text-display text-ink" aria-live="assertive">
              {count}
            </p>
            <button type="button" className={buttonClass('secondary')} onClick={beginPlay}>
              Play
            </button>
          </div>
        ) : null}

        {phase === 'play' ? (
          <div className="min-h-[28rem]">
            {paused ? (
              <div className="flex min-h-[28rem] flex-col items-center justify-center gap-4 text-center">
                <p className="text-ink">Paused. This tab was hidden, so the board is hidden too.</p>
                <button type="button" className={buttonClass('play')} onClick={continuePlay}>
                  Continue
                </button>
              </div>
            ) : (
              children
            )}
          </div>
        ) : null}

        {phase === 'result' && last ? (
          <div className="flex min-h-[28rem] flex-col items-center justify-center gap-3 text-center">
            <p className="font-display text-display text-ink" role="status">
              {last.label}
            </p>
            {board.best != null ? (
              <p className="text-ink-muted">
                Your best: {formatBest(board.best, last.label, last.score)}
              </p>
            ) : null}
            {board.recent.length > 1 ? (
              <ol className="w-full max-w-xs text-center text-ink-muted">
                {board.recent.slice(1).map((entry) => (
                  <li key={entry.at}>{entry.label}</li>
                ))}
              </ol>
            ) : null}
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <button type="button" className={buttonClass('play')} onClick={startFromIntro}>
                Try again
              </button>
              <button type="button" className={buttonClass('secondary')} onClick={() => void share()}>
                Share
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </GameApiContext.Provider>
  );
}

function formatBest(best: number, label: string, score: number): string {
  if (best === score) return label;
  return String(best);
}
