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
import {
  exitNodeFullscreen,
  popImmersiveHistory,
  pushImmersiveHistory,
  requestNodeFullscreen,
} from '@/lib/immersive';
import { shareOrCopy } from '@/lib/share';

export type ShellPhase = 'intro' | 'countdown' | 'play' | 'result';
export type PromptKind = 'idle' | 'show' | 'input';
export type PauseReason = 'hidden' | 'rotate' | 'leave';

export type NightLaneEnd = {
  signMs: number | null;
  avoided: number;
  streak: number;
  share: string;
};

export type GameApi = {
  pause: () => void;
  resume: () => void;
  interruptShow: () => void;
  promptKind: () => PromptKind;
};

export type ShellContextValue = {
  register: (api: GameApi) => void;
  onEnded: (score: number, label: string, note?: string, extras?: NightLaneEnd) => void;
  seed: number;
  paused: boolean;
  playing: boolean;
  enterImmersive: () => void;
  leaveToPage: () => void;
  setRunActive: (active: boolean) => void;
  immersive: boolean;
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
  if (game.slug === 'night-lane') return `${Math.round(score)} km/h`;
  return fallback;
}

function LastTenChart({ scores }: { scores: number[] }) {
  if (scores.length < 2) return null;
  const width = 280;
  const height = 96;
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const span = Math.max(1, max - min);
  const points = scores
    .map((score, index) => {
      const x = (index / (scores.length - 1)) * (width - 16) + 8;
      const y = height - 12 - ((score - min) / span) * (height - 24);
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <figure className="w-full max-w-sm rounded-tile bg-deck p-3">
      <figcaption className="mb-2 flex justify-between text-ui text-ink-muted">
        <span>Last 10 runs</span>
        <span>Higher is better</span>
      </figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full" role="img" aria-label="Last 10 average speeds, higher is better">
        <polyline points={points} fill="none" stroke="currentColor" className="text-play" strokeWidth="3" />
      </svg>
    </figure>
  );
}

export function GameShell({
  game,
  seed,
  ownScreens = false,
  children,
}: {
  game: OriginalGame;
  seed?: number;
  ownScreens?: boolean;
  children: ReactNode;
}) {
  const { showToast } = useToast();
  const [phase, setPhase] = useState<ShellPhase>('intro');
  const [count, setCount] = useState<3 | 2 | 1 | null>(null);
  const [paused, setPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState<PauseReason>('hidden');
  const [hiddenDuringShow, setHiddenDuringShow] = useState(false);
  const [runSeed, setRunSeed] = useState(0);
  const [board, setBoard] = useState<ScoreBoard>(emptyScores);
  const [last, setLast] = useState<{
    score: number;
    label: string;
    note?: string;
    extras?: NightLaneEnd;
    newBest: boolean;
  } | null>(null);
  const apiRef = useRef<GameApi | null>(null);
  const reduceMotion = useRef(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const scrollY = useRef(0);
  const wakeRef = useRef<WakeLockSentinel | null>(null);
  const leaveAskRef = useRef(false);
  const runActiveRef = useRef(false);
  const leavingRef = useRef(false);
  const ownScreensRef = useRef(ownScreens);
  const [immersive, setImmersive] = useState(false);
  const [leaveAsk, setLeaveAsk] = useState(false);
  const [runActive, setRunActiveState] = useState(false);

  useEffect(() => {
    ownScreensRef.current = ownScreens;
  }, [ownScreens]);

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    leaveAskRef.current = leaveAsk;
  }, [leaveAsk]);

  const enterImmersive = useCallback(() => {
    scrollY.current = window.scrollY;
    if (!pushed.current) {
      pushImmersiveHistory();
      pushed.current = true;
    }
    setImmersive(true);
    requestNodeFullscreen(shellRef.current);
    track({ name: 'immersive_enter', slug: game.slug });
  }, [game.slug]);

  const leaveImmersive = useCallback(() => {
    leavingRef.current = true;
    setLeaveAsk(false);
    setImmersive(false);
    exitNodeFullscreen();
    if (pushed.current) {
      pushed.current = false;
      popImmersiveHistory();
    }
    window.scrollTo(0, scrollY.current);
    track({ name: 'immersive_exit', slug: game.slug, seconds_in_game: 0 });
  }, [game.slug]);

  const setRunActive = useCallback((active: boolean) => {
    runActiveRef.current = active;
    setRunActiveState(active);
  }, []);

  const requestLeave = useCallback(() => {
    if (ownScreensRef.current) {
      if (runActiveRef.current) {
        apiRef.current?.pause();
        setLeaveAsk(true);
        return;
      }
      leaveImmersive();
      return;
    }
    if (phase === 'play') {
      apiRef.current?.pause();
      setPaused(true);
      setPauseReason('leave');
      setLeaveAsk(true);
      return;
    }
    leaveImmersive();
  }, [leaveImmersive, phase]);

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
    enterImmersive();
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

  const continuePlay = useCallback(() => {
    if (hiddenDuringShow) apiRef.current?.interruptShow();
    else apiRef.current?.resume();
    setHiddenDuringShow(false);
    setPaused(false);
  }, [hiddenDuringShow]);

  useEffect(() => {
    if (ownScreens || phase !== 'play') return;
    function onVisibility() {
      if (document.hidden) {
        const showing = apiRef.current?.promptKind() === 'show';
        setHiddenDuringShow(showing);
        apiRef.current?.pause();
        setPaused(true);
        setPauseReason('hidden');
      }
    }
    function onRotate() {
      apiRef.current?.pause();
      setPaused(true);
      setPauseReason('rotate');
      window.setTimeout(() => {
        if (document.hidden || leaveAskRef.current) return;
        continuePlay();
      }, 350);
    }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('orientationchange', onRotate);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('orientationchange', onRotate);
    };
  }, [phase, continuePlay, ownScreens]);

  useEffect(() => {
    function onPop() {
      if (leavingRef.current) {
        leavingRef.current = false;
        pushed.current = false;
        setImmersive(false);
        setLeaveAsk(false);
        exitNodeFullscreen();
        window.scrollTo(0, scrollY.current);
        return;
      }
      if (ownScreensRef.current && runActiveRef.current) {
        pushImmersiveHistory();
        pushed.current = true;
        apiRef.current?.pause();
        setLeaveAsk(true);
        return;
      }
      pushed.current = false;
      setImmersive(false);
      setLeaveAsk(false);
      exitNodeFullscreen();
      window.scrollTo(0, scrollY.current);
    }
    function onKey(event: KeyboardEvent) {
      if (ownScreensRef.current) return;
      if (event.key === 'Escape' && immersive) {
        event.preventDefault();
        requestLeave();
      }
    }
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, [immersive, phase, requestLeave]);

  useEffect(() => {
    const awake = ownScreens ? runActive : phase === 'play' && !paused;
    if (!awake) {
      void wakeRef.current?.release().catch(() => {});
      wakeRef.current = null;
      return;
    }
    const lock = navigator.wakeLock;
    if (!lock) return;
    void lock.request('screen').then((sentinel) => {
      wakeRef.current = sentinel;
    }).catch(() => {});
    return () => {
      void wakeRef.current?.release().catch(() => {});
      wakeRef.current = null;
    };
  }, [phase, paused, ownScreens, runActive]);

  const onEnded = useCallback(
    (score: number, label: string, note?: string, extras?: NightLaneEnd) => {
      const at = new Date().toISOString();
      const previous = readScores(game.storageKey);
      const next = recordScore(previous, { at, score, label }, game.scoreMode);
      writeScores(game.storageKey, next);
      setBoard(next);
      const newBest = previous.best == null ? score > 0 : score > previous.best;
      setLast({ score, label, note, extras, newBest });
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
      text: last.extras?.share ?? (last.note?.includes('Beat me?')
        ? last.note
        : `I scored ${last.label} on PlayHubPlace ${game.title}.`),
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
    playing: ownScreens ? runActive : phase === 'play' && !paused,
    enterImmersive,
    leaveToPage: leaveImmersive,
    setRunActive,
    immersive,
  };

  const shownBoard = phase === 'intro' ? introBoard : board;
  const bestText =
    shownBoard.best != null
      ? `Your best: ${unitLabel(game, shownBoard.best, String(shownBoard.best))}`
      : null;
  const fillScene = game.slug === 'night-lane' || game.slug === 'lit-windows';
  const shellPhase = ownScreens ? (immersive ? 'play' : 'intro') : phase;
  const pauseCopy =
    pauseReason === 'hidden'
      ? 'Paused. This tab was hidden, so the board is hidden too.'
      : pauseReason === 'rotate'
        ? 'Paused while the screen turns.'
        : 'Paused.';

  return (
    <GameApiContext.Provider value={context}>
      <div
        ref={shellRef}
        data-game-phase={shellPhase}
        data-immersive={immersive ? 'true' : 'false'}
        data-own-screens={ownScreens ? 'true' : 'false'}
        data-scene={fillScene ? 'fill' : 'board'}
        className={
          immersive
            ? 'game-immersive'
            : 'relative mx-auto flex w-full max-w-xl flex-col rounded-sheet bg-raised p-4'
        }
      >
        {immersive && !(ownScreens && runActive) ? (
          <button
            type="button"
            className={`game-exit press inline-flex min-h-tap items-center justify-center rounded-button bg-deck px-4 text-ink${ownScreens ? ' game-exit-own' : ''}`}
            onClick={requestLeave}
          >
            Leave
          </button>
        ) : null}
        <div className={immersive ? 'game-immersive-inner relative flex h-full flex-col' : undefined}>
        {ownScreens ? (
          <div className="relative h-full min-h-[22rem] flex-1">{children}</div>
        ) : null}
        {!ownScreens && phase === 'intro' ? (
          <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-4 text-center">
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

        {!ownScreens && phase === 'countdown' ? (
          <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-4 text-center">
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

        {!ownScreens && phase === 'play' ? (
          <div className="relative h-full min-h-[22rem] flex-1">
            <div
              className={paused ? 'hidden h-full' : 'h-full'}
              hidden={paused}
              inert={paused ? true : undefined}
              aria-hidden={paused || undefined}
            >
              {children}
            </div>
            {paused ? (
              <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-4 text-center">
                <p className="text-ink">{pauseCopy}</p>
                <button type="button" className={buttonClass('play', 'lg')} onClick={continuePlay}>
                  Continue
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {!ownScreens && phase === 'result' && last ? (
          <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-3 text-center">
            <p className="font-display text-display text-ink" role="status">
              {last.label}
            </p>
            {last.newBest ? (
              <p className="rounded-button bg-spark px-4 py-1 text-night">New best!</p>
            ) : null}
            {game.slug === 'night-lane' && last.extras ? (
              <div className="grid w-full max-w-md grid-cols-3 gap-2">
                <p className="rounded-tile bg-deck p-3">
                  <span className="block text-title text-ink">
                    {last.extras.signMs == null ? '—' : Math.round(last.extras.signMs)}
                  </span>
                  <span className="text-ui text-ink-muted">Sign speed ms</span>
                </p>
                <p className="rounded-tile bg-deck p-3">
                  <span className="block text-title text-ink">{last.extras.avoided}</span>
                  <span className="text-ui text-ink-muted">Hazards avoided</span>
                </p>
                <p className="rounded-tile bg-deck p-3">
                  <span className="block text-title text-ink">{last.extras.streak}</span>
                  <span className="text-ui text-ink-muted">Longest streak</span>
                </p>
              </div>
            ) : last.note ? (
              <p className="text-ink">{last.note}</p>
            ) : null}
            {board.best != null ? (
              <p className="text-ink-muted">
                Your best: {unitLabel(game, board.best, last.label)}
              </p>
            ) : null}
            {game.slug === 'night-lane' ? (
              <LastTenChart scores={[...board.recent].reverse().map((entry) => entry.score)} />
            ) : board.recent.length > 1 ? (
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
                {game.slug === 'night-lane' ? 'Play again' : 'Try again'}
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
        {leaveAsk ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-night/80 p-4">
            <div className="w-full max-w-sm rounded-sheet bg-raised p-4 text-center">
              <p className="text-ink">Leave this run?</p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  className={buttonClass('play', 'lg')}
                  onClick={() => {
                    setLeaveAsk(false);
                    if (ownScreens) {
                      apiRef.current?.resume();
                      enterImmersive();
                      return;
                    }
                    continuePlay();
                  }}
                >
                  Keep playing
                </button>
                <button
                  type="button"
                  className="press inline-flex min-h-tap items-center justify-center rounded-button border border-edge bg-deck px-5 text-ink"
                  onClick={leaveImmersive}
                >
                  Leave
                </button>
              </div>
            </div>
          </div>
        ) : null}
        </div>
      </div>
    </GameApiContext.Provider>
  );
}
