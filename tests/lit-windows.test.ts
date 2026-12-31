import { describe, expect, it } from 'vitest';
import {
  challengeOutcome,
  challengeOutcomeCopy,
  computeBoardLayout,
  computeNextN,
  computeStartingN,
  floorScore,
  generatePattern,
  getDecoyCount,
  getGridSpec,
  parseChallenge,
  patternBreaksRule,
  patternForFloor,
  patternRound,
} from '@/lib/brain/lit-windows';
import { rngFor } from '@/lib/brain/rng';

describe('lit windows rules', () => {
  it('moves N up, holds, or drops, and clamps to 3 and 16', () => {
    expect(computeNextN(4, 0)).toBe(5);
    expect(computeNextN(4, 1)).toBe(4);
    expect(computeNextN(4, 2)).toBe(3);
    expect(computeNextN(3, 2)).toBe(3);
    expect(computeNextN(16, 0)).toBe(16);
  });

  it('starts the next run at final N minus 2, minimum 4', () => {
    expect(computeStartingN(0, 4)).toBe(4);
    expect(computeStartingN(1, 13)).toBe(11);
    expect(computeStartingN(1, 4)).toBe(4);
  });

  it('uses the listed grids and decoy counts', () => {
    expect(getGridSpec(4)).toEqual({ cols: 4, rows: 4 });
    expect(getGridSpec(6)).toEqual({ cols: 4, rows: 5 });
    expect(getGridSpec(8)).toEqual({ cols: 5, rows: 5 });
    expect(getGridSpec(10)).toEqual({ cols: 5, rows: 6 });
    expect(getGridSpec(12)).toEqual({ cols: 6, rows: 6 });
    expect(getDecoyCount(0, true)).toBe(0);
    expect(getDecoyCount(4, false)).toBe(0);
    expect(getDecoyCount(5, false)).toBe(2);
    expect(getDecoyCount(8, false)).toBe(2);
    expect(getDecoyCount(9, false)).toBe(3);
    expect(getDecoyCount(12, false)).toBe(3);
  });

  it('encodes floor, N and redeal in the seed round', () => {
    expect(patternRound(0, 3, 0)).toBe(300);
    expect(patternRound(6, 8, 1)).toBe(60_801);
  });

  it('gives the same seed the same patterns', () => {
    const usedA = new Set<string>();
    const usedB = new Set<string>();
    const a = patternForFloor({
      seed: 42,
      floor: 1,
      n: 4,
      redeal: 0,
      decoyCount: 0,
      usedSignatures: usedA,
    });
    const b = patternForFloor({
      seed: 42,
      floor: 1,
      n: 4,
      redeal: 0,
      decoyCount: 0,
      usedSignatures: usedB,
    });
    expect(a.yellowIndices).toEqual(b.yellowIndices);
    const other = patternForFloor({
      seed: 43,
      floor: 1,
      n: 4,
      redeal: 0,
      decoyCount: 0,
      usedSignatures: new Set(),
    });
    expect(other.signature).not.toBe(a.signature);
  });

  it('does not repeat a pattern in a run and never fills a row or column', () => {
    const used = new Set<string>();
    let n = 4;
    for (let floor = 1; floor <= 12; floor += 1) {
      const pattern = patternForFloor({
        seed: 99,
        floor,
        n,
        redeal: 0,
        decoyCount: getDecoyCount(floor, false),
        usedSignatures: used,
      });
      expect(patternBreaksRule(pattern)).toBe(false);
      expect(pattern.yellowIndices).toHaveLength(n);
      n = computeNextN(n, 0);
    }
    expect(used.size).toBe(12);
  });

  it('redraws from the same stream when a candidate breaks a rule', () => {
    const random = rngFor('lit-windows', 7, patternRound(1, 4, 0));
    const first = generatePattern(4, 0, new Set(), random);
    expect(patternBreaksRule(first)).toBe(false);
  });

  it('scores the known run at 13,200', () => {
    const mistakes = [0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0];
    let n = 4;
    let score = 0;
    let windows = 0;
    let perfect = 0;
    let most = 0;
    for (const miss of mistakes) {
      const found = n - miss;
      score += floorScore(n, found, miss);
      windows += found;
      if (miss === 0) {
        perfect += 1;
        most = Math.max(most, n);
      }
      n = computeNextN(n, miss);
    }
    expect(score).toBe(13_200);
    expect(windows).toBe(92);
    expect(perfect).toBe(10);
    expect(most).toBe(12);
    expect(n).toBe(13);
  });

  it('keeps windows at least 44 px on short portrait phones', () => {
    for (const [w, h] of [
      [360, 640],
      [375, 553],
      [390, 844],
    ] as const) {
      for (const n of [4, 10, 12]) {
        const grid = getGridSpec(n);
        const layout = computeBoardLayout(w, h, grid.cols, grid.rows);
        expect(layout.cellSize).toBeGreaterThanOrEqual(44);
      }
    }
    const short = computeBoardLayout(375, 553, 5, 6);
    expect(short.topHudH + short.craneClearance + short.bottomReserved).toBeLessThanOrEqual(225);
    expect(short.frame.h).toBe(328);
    const card = computeBoardLayout(390, 304, 4, 4);
    expect(card.topHudH).toBe(80);
  });

  it('accepts a valid challenge and ignores a bad one', () => {
    expect(parseChallenge('?seed=12&n=4&beat=13200')).toEqual({ seed: 12, n: 4, beat: 13200 });
    expect(parseChallenge('?seed=12&n=2&beat=10')).toBeNull();
    expect(parseChallenge('?seed=12&n=4&beat=60001')).toBeNull();
    expect(parseChallenge('?seed=1.5&n=4&beat=10')).toBeNull();
    expect(parseChallenge('?seed=12&n=4')).toBeNull();
    expect(challengeOutcome(100, 90)).toBe('beaten');
    expect(challengeOutcome(90, 90)).toBe('tied');
    expect(challengeOutcome(80, 90)).toBe('missed');
    expect(challengeOutcomeCopy('beaten', 13_200, 13_650)).toBe('You beat 13,200');
    expect(challengeOutcomeCopy('tied', 13_200, 13_200)).toBe('You tied 13,200');
    expect(challengeOutcomeCopy('missed', 13_200, 12_750)).toBe('13,200 to beat. You were 450 short');
  });
});
