import { describe, expect, it } from 'vitest';
import { hashSeed, rngFor } from '@/lib/brain/rng';
import {
  NUMBER_MEMORY_SHOW_SECONDS,
  backspace,
  beginRecall,
  redrawNumberMemory,
  startNumberMemory,
  submitNumberMemory,
  typeDigit,
} from '@/lib/brain/number-memory';
import { parseScores, recordScore } from '@/lib/brain/scores';
import { signedAccuracy, twoBackScore } from '@/lib/brain/later-scoring';
import { listOriginals } from '@/config/originals';

describe('brain rng', () => {
  it('does not collide seed + round across adjacent seeds', () => {
    expect(hashSeed('number-memory', 5, 2)).not.toBe(hashSeed('number-memory', 6, 1));
    const first = startNumberMemory(5).prompt;
    const second = startNumberMemory(6).prompt;
    expect(first).not.toBe(second);
    const a = rngFor('number-memory', 100, 1);
    const b = rngFor('number-memory', 101, 1);
    const sampleA = Array.from({ length: 8 }, () => a());
    const sampleB = Array.from({ length: 8 }, () => b());
    expect(sampleA).not.toEqual(sampleB);
  });
});

describe('number memory', () => {
  it('uses 0.5 + 0.5 × length seconds with no cap', () => {
    expect(NUMBER_MEMORY_SHOW_SECONDS(3)).toBe(2);
    expect(NUMBER_MEMORY_SHOW_SECONDS(12)).toBe(6.5);
  });

  it('grows after a hit and ends on a miss with both answers kept', () => {
    let state = startNumberMemory(7);
    expect(state.prompt).toHaveLength(3);
    expect(state.phase).toBe('show');
    state = beginRecall(state);
    for (const digit of state.prompt) state = typeDigit(state, digit);
    state = submitNumberMemory(state);
    expect(state.ended).toBe(false);
    expect(state.score).toBe(3);
    expect(state.length).toBe(4);
    expect(state.phase).toBe('show');
    state = beginRecall(state);
    state = typeDigit(state, '0');
    state = submitNumberMemory(state);
    expect(state.ended).toBe(true);
    expect(state.miss).toEqual({ expected: expect.any(String), given: '0' });
    expect(state.miss?.expected).not.toBe('0');
  });

  it('redraws the same length with a new prompt', () => {
    const shown = startNumberMemory(9);
    const next = redrawNumberMemory(shown);
    expect(next.length).toBe(shown.length);
    expect(next.round).toBe(shown.round + 1);
    expect(next.prompt).not.toBe(shown.prompt);
  });

  it('ignores extra digits and supports delete', () => {
    let state = beginRecall(startNumberMemory(3));
    state = typeDigit(state, '1');
    state = typeDigit(state, 'a');
    state = backspace(state);
    expect(state.input).toBe('');
  });
});

describe('scores', () => {
  it('keeps the last 10 and a high best', () => {
    let board = parseScores(null);
    for (let index = 0; index < 12; index += 1) {
      board = recordScore(
        board,
        { at: `2026-01-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`, score: index, label: `${index}` },
        'high',
      );
    }
    expect(board.recent).toHaveLength(10);
    expect(board.best).toBe(11);
    expect(board.recent[0]?.score).toBe(11);
  });
});

describe('later scoring locks', () => {
  it('scores two-back as hit rate minus false-alarm rate on 28 trials', () => {
    const alwaysMatch = Array.from({ length: 30 }, (_, index) => ({
      match: index % 4 === 0,
      response: 'match' as const,
    }));
    expect(twoBackScore(alwaysMatch)).toBe(0);
    const alwaysDifferent = alwaysMatch.map((trial) => ({
      ...trial,
      response: 'different' as const,
    }));
    expect(twoBackScore(alwaysDifferent)).toBe(0);
    const perfect = Array.from({ length: 30 }, (_, index) => {
      const match = index > 1 && index % 4 === 0;
      return { match, response: match ? ('match' as const) : ('different' as const) };
    });
    expect(twoBackScore(perfect)).toBe(100);
  });

  it('scores arrow-focus and color-word as max(0, correct − wrong)', () => {
    expect(signedAccuracy(20, 20)).toBe(0);
    expect(signedAccuracy(10, 30)).toBe(0);
    expect(signedAccuracy(30, 10)).toBe(20);
    const random: number[] = Array.from({ length: 2000 }, () => (Math.random() < 0.5 ? 1 : 0));
    const correct = random.reduce((sum, hit) => sum + hit, 0);
    const wrong = random.length - correct;
    const perTrial = signedAccuracy(correct, wrong) / random.length;
    expect(perTrial).toBeLessThan(0.08);
  });
});

describe('originals listing', () => {
  it('hides drafts unless asked', () => {
    const published = listOriginals({ includeDrafts: false }).map((game) => game.slug);
    expect(published).not.toContain('number-memory');
    const all = listOriginals({ includeDrafts: true }).map((game) => game.slug);
    expect(all).toContain('number-memory');
  });
});
