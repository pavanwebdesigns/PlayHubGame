'use client';

import { useEffect, useRef, useState } from 'react';
import { useGameShell, type GameApi, type NightLaneEnd } from '@/components/brain/GameShell';
import { Icon } from '@/components/icons/Icon';
import { drawNightLane } from '@/components/brain/nightLaneDraw';
import {
  NIGHT_LANE,
  advanceNightLane,
  averageKmh,
  hintFor,
  queueLane,
  replaceFlashingWarning,
  resolveNightLane,
  shareLine,
  signSpeedMs,
  startNightLane,
  type NightLaneState,
} from '@/lib/brain/night-lane';

const PRACTICE_KEY = 'ph:brain:night-lane-practice:v1';

function practiceDone(): boolean {
  try {
    return localStorage.getItem(PRACTICE_KEY) === '1';
  } catch {
    return false;
  }
}

function markPractice(): void {
  try {
    localStorage.setItem(PRACTICE_KEY, '1');
  } catch {
    // Practice can repeat if storage is blocked.
  }
}

export function NightLaneGame({ seed }: { seed: number }) {
  const { register, onEnded, paused, playing } = useGameShell();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<NightLaneState>(startNightLane(seed, !practiceDone()));
  const pausedRef = useRef(paused);
  const playingRef = useRef(playing);
  const warnShownAt = useRef<number | null>(null);
  const [hud, setHud] = useState({ time: 60, speed: 0, hint: '', practice: !practiceDone() });
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    playingRef.current = playing;
  }, [paused, playing]);

  useEffect(() => {
    stateRef.current = startNightLane(seed, !practiceDone());
    warnShownAt.current = null;
  }, [seed]);

  useEffect(() => {
    const api: GameApi = {
      pause() {},
      resume() {},
      interruptShow() {
        stateRef.current = replaceFlashingWarning(stateRef.current);
        warnShownAt.current = performance.now();
      },
      promptKind() {
        return stateRef.current.warning ? 'show' : 'input';
      },
    };
    register(api);
  }, [register]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!playingRef.current || pausedRef.current) return;
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        event.preventDefault();
        stateRef.current = queueLane(stateRef.current, -1);
      }
      if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
        event.preventDefault();
        stateRef.current = queueLane(stateRef.current, 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    let last = performance.now();
    let acc = 0;
    let alive = true;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastStreak = 0;
    let pulse = 0;
    let shake = 0;
    let lastHits = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      const width = parent?.clientWidth || window.innerWidth;
      const height = parent?.clientHeight || window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(50, now - last);
      last = now;
      if (playingRef.current && !pausedRef.current) {
        acc += dt;
        while (acc >= NIGHT_LANE.dtMs) {
          stateRef.current = resolveNightLane(advanceNightLane(stateRef.current));
          acc -= NIGHT_LANE.dtMs;
        }
        const warning = stateRef.current.warning;
        if (warning) {
          if (warnShownAt.current == null) warnShownAt.current = now;
          if (now - warnShownAt.current >= warning.warnMs) {
            stateRef.current = { ...stateRef.current, warning: null };
          }
        } else {
          warnShownAt.current = null;
        }
      }
      const state = stateRef.current;
      if (state.hits > lastHits) {
        lastHits = state.hits;
        shake = reduceMotion ? 0 : 8;
      }
      if (state.streak > lastStreak && state.streak % NIGHT_LANE.streakEvery === 0) {
        pulse = 1;
      }
      lastStreak = state.streak;
      shake *= 0.85;
      pulse *= 0.9;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      drawNightLane(ctx, state, { width, height, reduceMotion, shake, pulse });
      const left = Math.max(0, Math.ceil((NIGHT_LANE.durationMs - state.timeMs) / 1000));
      if (Math.floor(now / 100) !== Math.floor((now - dt) / 100)) {
        setHud({
          time: state.practice ? 0 : left,
          speed: Math.round(state.speed),
          hint: state.practice ? hintFor(state.warning ?? state.active) : '',
          practice: state.practice,
        });
      }
      if (state.ended) {
        if (state.practice) {
          markPractice();
          stateRef.current = startNightLane(seed, false);
          warnShownAt.current = null;
        } else {
          const avg = averageKmh(state);
          const sign = signSpeedMs(state.countedWarnMs);
          const extras: NightLaneEnd = {
            signMs: sign,
            avoided: state.avoided,
            streak: state.longestStreak,
            share: shareLine(avg, sign),
          };
          onEnded(avg, `${Math.round(avg)} km/h`, extras.share, extras);
          return;
        }
      }
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => {
      alive = false;
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [onEnded, seed]);

  function steer(dir: -1 | 1) {
    if (!playingRef.current || pausedRef.current) return;
    stateRef.current = queueLane(stateRef.current, dir);
  }

  return (
    <div
      className="relative h-full min-h-[28rem] w-full"
      onPointerDown={(event) => {
        touchX.current = event.clientX;
      }}
      onPointerUp={(event) => {
        if (touchX.current == null) return;
        const dx = event.clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) < 24) return;
        steer(dx < 0 ? -1 : 1);
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] mx-auto flex w-full max-w-[1100px] items-start justify-between px-3 pt-16 text-ink">
        <p className="text-ui text-ink-muted">
          {hud.practice ? 'Practice' : 'Time left'}
          <span className="mt-1 block text-title text-ink">
            {hud.practice ? '5 signs' : `0:${String(hud.time).padStart(2, '0')}`}
          </span>
        </p>
        <p className="text-right text-ui text-ink-muted">
          Speed
          <span className="mt-1 block text-title text-ink">{hud.speed} km/h</span>
        </p>
      </div>
      {hud.hint ? (
        <p className="absolute inset-x-4 top-40 z-[1] mx-auto max-w-[1100px] text-center text-ink" role="status">
          {hud.hint}
        </p>
      ) : null}
      {hud.practice ? (
        <button
          type="button"
          className="absolute right-3 top-40 z-[2] min-h-tap rounded-button bg-deck px-4 text-ink"
          onClick={() => {
            markPractice();
            stateRef.current = startNightLane(seed, false);
            warnShownAt.current = null;
          }}
        >
          Skip practice
        </button>
      ) : null}
      <div className="absolute inset-x-0 bottom-3 z-[1] mx-auto flex w-full max-w-[1100px] gap-3 px-3">
        <button
          type="button"
          className="press inline-flex min-h-bar flex-1 items-center justify-center gap-2 rounded-sheet border border-edge bg-night/80 text-ink"
          onClick={() => steer(-1)}
        >
          <Icon name="chevron-left" size={28} />
          Left
        </button>
        <button
          type="button"
          className="press inline-flex min-h-bar flex-1 items-center justify-center gap-2 rounded-sheet border border-edge bg-night/80 text-ink"
          onClick={() => steer(1)}
        >
          Right
          <Icon name="chevron-right" size={28} />
        </button>
      </div>
    </div>
  );
}
