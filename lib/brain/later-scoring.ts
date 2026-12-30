/**
 * Scoring locks for games that are not built yet.
 * Keep these functions as the source of truth when those PRs start.
 */

/** two-back: 30 trials, first two unscoreable, 28 scorable. */
export function twoBackScore(trials: readonly { match: boolean; response: 'match' | 'different' | null }[]): number {
  const scorable = trials.slice(2);
  if (scorable.length === 0) return 0;
  let matches = 0;
  let hits = 0;
  let nonMatches = 0;
  let falseAlarms = 0;
  for (const trial of scorable) {
    const response = trial.response ?? 'different';
    if (trial.match) {
      matches += 1;
      if (response === 'match') hits += 1;
    } else {
      nonMatches += 1;
      if (response === 'match') falseAlarms += 1;
    }
  }
  const hitRate = matches === 0 ? 0 : hits / matches;
  const falseAlarmRate = nonMatches === 0 ? 0 : falseAlarms / nonMatches;
  return Math.max(0, hitRate - falseAlarmRate) * 100;
}

/** arrow-focus and color-word-test. */
export function signedAccuracy(correct: number, wrong: number): number {
  return Math.max(0, correct - wrong);
}

/**
 * grid-memory growth (not built yet):
 * start 3×3 with n = 3; after a clear at n = 5 on 3×3, grow to 4×4.
 * Cap n at 12 on 5×5 (less than half the board).
 */
export const GRID_MEMORY_MAX_N_5X5 = 12;
