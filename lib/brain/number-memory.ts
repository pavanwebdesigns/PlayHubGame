import { randomInt, rngFor } from '@/lib/brain/rng';

export const NUMBER_MEMORY_SLUG = 'number-memory';
export const NUMBER_MEMORY_START_LENGTH = 3;
/** Seconds the number stays on screen. Tune after playing. */
export const NUMBER_MEMORY_SHOW_SECONDS = (length: number) => 0.5 + 0.5 * length;

export type NumberMemoryPhase = 'show' | 'recall' | 'correct';

export type NumberMemoryState = {
  seed: number;
  round: number;
  length: number;
  prompt: string;
  input: string;
  phase: NumberMemoryPhase;
  lives: 1;
  score: number;
  ended: boolean;
  miss: { expected: string; given: string } | null;
};

function promptDigits(seed: number, round: number, length: number): string {
  const random = rngFor(NUMBER_MEMORY_SLUG, seed, round);
  let digits = '';
  for (let index = 0; index < length; index += 1) {
    digits += String(randomInt(random, 0, 9));
  }
  return digits;
}

export function startNumberMemory(seed: number): NumberMemoryState {
  const length = NUMBER_MEMORY_START_LENGTH;
  return {
    seed,
    round: 1,
    length,
    prompt: promptDigits(seed, 1, length),
    input: '',
    phase: 'show',
    lives: 1,
    score: 0,
    ended: false,
    miss: null,
  };
}

/** Same difficulty, new digits. Used after a hidden-tab interrupt during show. */
export function redrawNumberMemory(state: NumberMemoryState): NumberMemoryState {
  if (state.ended || state.phase !== 'show') return state;
  const round = state.round + 1;
  return {
    ...state,
    round,
    prompt: promptDigits(state.seed, round, state.length),
    input: '',
    miss: null,
  };
}

export function beginRecall(state: NumberMemoryState): NumberMemoryState {
  if (state.ended || state.phase !== 'show') return state;
  return { ...state, phase: 'recall', input: '' };
}

export function typeDigit(state: NumberMemoryState, digit: string): NumberMemoryState {
  if (state.ended || state.phase !== 'recall') return state;
  if (!/^[0-9]$/.test(digit)) return state;
  if (state.input.length >= state.length) return state;
  return { ...state, input: `${state.input}${digit}` };
}

export function backspace(state: NumberMemoryState): NumberMemoryState {
  if (state.ended || state.phase !== 'recall') return state;
  return { ...state, input: state.input.slice(0, -1) };
}

export function submitNumberMemory(state: NumberMemoryState): NumberMemoryState {
  if (state.ended || state.phase !== 'recall') return state;
  if (state.input.length !== state.length) return state;
  if (state.input === state.prompt) {
    return {
      ...state,
      phase: 'correct',
      score: state.length,
      miss: null,
    };
  }
  return {
    ...state,
    ended: true,
    miss: { expected: state.prompt, given: state.input },
  };
}

export function advanceAfterCorrect(state: NumberMemoryState): NumberMemoryState {
  if (state.ended || state.phase !== 'correct') return state;
  const length = state.length + 1;
  const round = state.round + 1;
  return {
    ...state,
    round,
    length,
    prompt: promptDigits(state.seed, round, length),
    input: '',
    phase: 'show',
    miss: null,
  };
}

export function scoreLabel(score: number): string {
  return score === 1 ? '1 digit' : `${score} digits`;
}
