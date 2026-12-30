import { describe, expect, it } from 'vitest';
import {
  NIGHT_LANE,
  nextWarnMs,
  replaceFlashingWarning,
  shareLine,
  simulateRun,
  startNightLane,
  tickNightLane,
} from '@/lib/brain/night-lane';

describe('night lane bots', () => {
  it('lets a perfect bot finish 1,000 seeds with zero hits', () => {
    let hits = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      hits += simulateRun(seed, 'perfect').hits;
    }
    expect(hits).toBe(0);
  }, 60_000);

  it('scores a stand-still bot far below the perfect bot', () => {
    let stand = 0;
    let perfect = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      stand += simulateRun(seed, 'stand').avgKmh;
      perfect += simulateRun(seed, 'perfect').avgKmh;
    }
    expect(stand / 40).toBeLessThan((perfect / 40) * 0.7);
  }, 20_000);
});

describe('warning-time staircase', () => {
  it('shortens after an avoid and lengthens after a hit, inside 120–700 ms', () => {
    expect(nextWarnMs(450, true)).toBeCloseTo(450 * 0.93);
    expect(nextWarnMs(450, false)).toBeCloseTo(450 * 1.25);
    expect(nextWarnMs(120, true)).toBe(NIGHT_LANE.warnMinMs);
    expect(nextWarnMs(700, false)).toBe(NIGHT_LANE.warnMaxMs);
  });

  it('replaces a flashing warning on Continue', () => {
    let state = startNightLane(9);
    while (!state.warning) state = tickNightLane(state);
    expect(state.warning).not.toBeNull();
    const before = state.warning?.blocked;
    const next = replaceFlashingWarning(state);
    expect(next.warning).not.toBeNull();
    expect(next.warning?.index).toBe(state.warning?.index);
    expect(next.flashUntil).toBeGreaterThan(state.timeMs);
    void before;
  });
});

describe('share line', () => {
  it('uses average km/h and sign speed', () => {
    expect(shareLine(142.2, 210.4)).toBe('142 km/h, reading signs at 210 ms. Beat me?');
  });
});
