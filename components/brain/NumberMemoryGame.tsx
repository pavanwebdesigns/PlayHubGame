'use client';

import { useEffect, useRef, useState } from 'react';
import { useGameShell, type GameApi } from '@/components/brain/GameShell';
import {
  NUMBER_MEMORY_SHOW_SECONDS,
  advanceAfterCorrect,
  backspace,
  beginRecall,
  redrawNumberMemory,
  scoreLabel,
  startNumberMemory,
  submitNumberMemory,
  typeDigit,
  type NumberMemoryState,
} from '@/lib/brain/number-memory';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

function digitClass(length: number): string {
  if (length >= 13) return 'font-display text-display-xs tracking-wide text-ink';
  if (length >= 8) return 'font-display text-display-sm tracking-wide text-ink';
  return 'font-display text-display-lg tracking-[0.2em] text-ink';
}

export function NumberMemoryGame({ seed }: { seed: number }) {
  const { register, onEnded, paused, playing } = useGameShell();
  const [state, setState] = useState<NumberMemoryState>(() => startNumberMemory(seed));
  const [remain, setRemain] = useState(NUMBER_MEMORY_SHOW_SECONDS(3));
  const stateRef = useRef(state);
  const endedRef = useRef(false);
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const api: GameApi = {
      pause() {},
      resume() {},
      interruptShow() {
        setState((current) => redrawNumberMemory(current));
      },
      promptKind() {
        if (stateRef.current.ended) return 'idle';
        return stateRef.current.phase === 'show' ? 'show' : 'input';
      },
    };
    register(api);
  }, [register]);

  useEffect(() => {
    if (!playing || paused || state.phase !== 'show' || state.ended) return;
    const total = NUMBER_MEMORY_SHOW_SECONDS(state.length);
    const started = Date.now();
    const tick = window.setInterval(() => {
      const left = Math.max(0, total - (Date.now() - started) / 1000);
      setRemain(left);
    }, 100);
    const timer = window.setTimeout(() => {
      setState((current) => beginRecall(current));
    }, total * 1000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(tick);
    };
  }, [playing, paused, state.phase, state.length, state.round, state.ended, state.prompt]);

  useEffect(() => {
    if (state.phase !== 'correct' || paused) return;
    const timer = window.setTimeout(() => {
      setState((current) => advanceAfterCorrect(current));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.round, paused]);

  useEffect(() => {
    if (!state.ended || endedRef.current) return;
    endedRef.current = true;
    const note = state.miss
      ? `The number was ${state.miss.expected}. You typed ${state.miss.given.length > 0 ? state.miss.given : 'nothing'}.`
      : undefined;
    const timer = window.setTimeout(() => {
      onEnded(state.score, scoreLabel(state.score), note);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [state.ended, state.score, state.miss, onEnded]);

  useEffect(() => {
    if (!playing || paused || state.phase !== 'recall' || state.ended) return;
    function onKey(event: KeyboardEvent) {
      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        setState((current) => typeDigit(current, event.key));
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        setState((current) => backspace(current));
        return;
      }
      if (event.key === 'Enter') {
        if (event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        setState((current) => submitNumberMemory(current));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, paused, state.phase, state.ended]);

  const spoken = playing && state.phase === 'show' && !paused ? state.prompt.split('').join(' ') : '';
  const showSeconds = NUMBER_MEMORY_SHOW_SECONDS(state.length);
  const canSubmit = state.input.length === state.length;
  const keyClass =
    'press relative inline-flex min-h-bar w-full items-center justify-center rounded-button border border-edge bg-deck text-ink touch-manipulation';

  return (
    <div
      className={`flex min-h-[22rem] flex-col items-center justify-center gap-3 text-center ${
        state.phase === 'correct' ? 'number-memory-flash rounded-tile' : ''
      }`}
    >
      <p className="sr-only" aria-live="assertive">
        {spoken}
      </p>
      <p className="text-ink-muted">Level {state.length}</p>
      {state.phase === 'show' ? (
        <>
          {reduceMotion ? (
            <p className="text-ink-muted">{Math.ceil(remain)} seconds</p>
          ) : (
            <div className="h-1 w-full max-w-xs overflow-hidden rounded-button bg-line" aria-hidden="true">
              <div
                className="h-full origin-left bg-play"
                style={{
                  transform: `scaleX(${showSeconds === 0 ? 0 : remain / showSeconds})`,
                }}
              />
            </div>
          )}
          <p className={`${digitClass(state.length)} break-all`} aria-hidden="true">
            {state.prompt}
          </p>
        </>
      ) : null}
      {state.phase === 'correct' ? (
        <p className="text-ok" role="status">
          Correct
        </p>
      ) : null}
      {state.phase === 'recall' ? (
        <>
          <p className={`${digitClass(state.length)} min-h-12 break-all`}>
            {state.input.length > 0 ? state.input : '·'}
          </p>
          {state.miss ? (
            <p className="text-ink" role="status">
              The number was {state.miss.expected}. You typed{' '}
              {state.miss.given.length > 0 ? state.miss.given : 'nothing'}.
            </p>
          ) : (
            <div className="grid w-full max-w-xs grid-cols-3 gap-2" aria-label="Number keypad">
              {KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={keyClass}
                  onClick={() => setState((current) => typeDigit(current, key))}
                >
                  {key}
                </button>
              ))}
              <button
                type="button"
                className={keyClass}
                onClick={() => setState((current) => backspace(current))}
              >
                Delete
              </button>
              <button
                type="button"
                className={keyClass}
                onClick={() => setState((current) => typeDigit(current, '0'))}
              >
                0
              </button>
              <button
                type="button"
                className="press relative inline-flex min-h-bar w-full items-center justify-center rounded-button bg-play text-night touch-manipulation disabled:bg-deck disabled:text-ink-muted"
                disabled={!canSubmit}
                onClick={() => setState((current) => submitNumberMemory(current))}
              >
                Submit
              </button>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
