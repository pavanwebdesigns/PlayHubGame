'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonClass } from '@/components/ui/Button';
import { useGameShell, type GameApi } from '@/components/brain/GameShell';
import {
  NUMBER_MEMORY_SHOW_SECONDS,
  backspace,
  beginRecall,
  redrawNumberMemory,
  startNumberMemory,
  submitNumberMemory,
  typeDigit,
  type NumberMemoryState,
} from '@/lib/brain/number-memory';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;

export function NumberMemoryGame({ seed }: { seed: number }) {
  const { register, onEnded, paused, playing } = useGameShell();
  const [state, setState] = useState<NumberMemoryState>(() => startNumberMemory(seed));
  const stateRef = useRef(state);
  const endedRef = useRef(false);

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
    const ms = NUMBER_MEMORY_SHOW_SECONDS(state.length) * 1000;
    const timer = window.setTimeout(() => {
      setState((current) => beginRecall(current));
    }, ms);
    return () => window.clearTimeout(timer);
  }, [playing, paused, state.phase, state.length, state.round, state.ended, state.prompt]);

  useEffect(() => {
    if (!state.ended || endedRef.current) return;
    endedRef.current = true;
    const timer = window.setTimeout(() => {
      onEnded(state.score, `${state.score} digits`);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [state.ended, state.score, onEnded]);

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
        event.preventDefault();
        setState((current) => submitNumberMemory(current));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, paused, state.phase, state.ended]);

  const spoken = playing && state.phase === 'show' && !paused ? state.prompt.split('').join(' ') : '';

  return (
    <div className="flex min-h-[28rem] flex-col items-center justify-center gap-4 text-center">
      <p className="sr-only" aria-live="assertive">
        {spoken}
      </p>
      {state.phase === 'show' ? (
        <p className="font-display text-display tracking-[0.2em] text-ink" aria-hidden="true">
          {state.prompt}
        </p>
      ) : (
        <>
          <p className="min-h-12 font-display text-display tracking-[0.2em] text-ink">
            {state.input.length > 0 ? state.input : '·'}
          </p>
          {state.miss ? (
            <p className="text-ink" role="status">
              You typed {state.miss.given.length > 0 ? state.miss.given : 'nothing'}. The number was{' '}
              {state.miss.expected}.
            </p>
          ) : null}
          <div className="grid w-full max-w-xs grid-cols-3 gap-2" aria-label="Number keypad">
            {KEYS.slice(0, 9).map((key) => (
              <button
                key={key}
                type="button"
                className={buttonClass('secondary')}
                onPointerDown={(event) => {
                  event.preventDefault();
                  setState((current) => typeDigit(current, key));
                }}
              >
                {key}
              </button>
            ))}
            <button
              type="button"
              className={buttonClass('ghost')}
              onPointerDown={(event) => {
                event.preventDefault();
                setState((current) => backspace(current));
              }}
            >
              Delete
            </button>
            <button
              type="button"
              className={buttonClass('secondary')}
              onPointerDown={(event) => {
                event.preventDefault();
                setState((current) => typeDigit(current, '0'));
              }}
            >
              0
            </button>
            <button
              type="button"
              className={buttonClass('play')}
              onPointerDown={(event) => {
                event.preventDefault();
                setState((current) => submitNumberMemory(current));
              }}
            >
              Submit
            </button>
          </div>
        </>
      )}
    </div>
  );
}
