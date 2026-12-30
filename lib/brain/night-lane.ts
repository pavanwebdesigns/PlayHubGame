import { randomInt, rngFor } from '@/lib/brain/rng';

export const NIGHT_LANE_SLUG = 'night-lane';

/** All Night Lane tuning lives here. */
export const NIGHT_LANE = {
  durationMs: 60_000,
  lanes: 3,
  startLane: 1,
  eventGapStartMs: 1400,
  eventGapFullMs: 1000,
  fullSpeedKmh: 140,
  warnStartMs: 450,
  warnMinMs: 120,
  warnMaxMs: 700,
  warnAvoid: 0.93,
  warnHit: 1.25,
  hazardDelayMs: 500,
  markCurrentChance: 0.6,
  trafficChance: 0.7,
  wetFromMs: 15_000,
  droneFromMs: 30_000,
  laneMoveMs: 140,
  crashKmh: 10,
  crashRecover: 0.85,
  crashRecoverMs: 2000,
  wetKeep: 0.7,
  streakEvery: 10,
  streakBoostKmh: 8,
  accelKmhPerSec: 18,
  cleanClimbKmhPerSec: 4,
  practiceEvents: 5,
  signWindow: 8,
  dtMs: 1000 / 60,
} as const;

export type Lane = 0 | 1 | 2;
export type HazardKind = 'barrier' | 'wet' | 'drone';
export type BotPolicy = 'perfect' | 'stand';

export type NightEvent = {
  index: number;
  warnAt: number;
  warnMs: number;
  vanishAt: number;
  hazardAt: number;
  laneAtWarn: Lane;
  blocked: Lane;
  hazard: HazardKind;
  droneFrom: 'left' | 'right' | null;
  trafficLane: Lane | null;
  trafficAt: number | null;
};

export type NightLaneState = {
  seed: number;
  practice: boolean;
  timeMs: number;
  lane: Lane;
  targetLane: Lane;
  moveUntil: number;
  queued: -1 | 0 | 1;
  speed: number;
  recoverUntil: number;
  recoverTo: number;
  warnMs: number;
  events: NightEvent[];
  nextEvent: number;
  warning: NightEvent | null;
  active: NightEvent | null;
  trafficHit: boolean;
  hazardDone: boolean;
  hits: number;
  avoided: number;
  streak: number;
  longestStreak: number;
  speedSum: number;
  speedSamples: number;
  countedWarnMs: number[];
  ended: boolean;
  flashUntil: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function asLane(value: number): Lane {
  return clamp(Math.round(value), 0, 2) as Lane;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  const left = sorted[mid - 1];
  const right = sorted[mid];
  if (left == null || right == null) return null;
  return (left + right) / 2;
}

export function signSpeedMs(counted: readonly number[]): number | null {
  return median(counted.slice(-NIGHT_LANE.signWindow));
}

export function nextWarnMs(current: number, avoided: boolean): number {
  const next = avoided ? current * NIGHT_LANE.warnAvoid : current * NIGHT_LANE.warnHit;
  return clamp(next, NIGHT_LANE.warnMinMs, NIGHT_LANE.warnMaxMs);
}

function hazardFor(timeMs: number, random: () => number): HazardKind {
  const kinds: HazardKind[] = ['barrier'];
  if (timeMs >= NIGHT_LANE.wetFromMs) kinds.push('wet');
  if (timeMs >= NIGHT_LANE.droneFromMs) kinds.push('drone');
  return kinds[randomInt(random, 0, kinds.length - 1)] ?? 'barrier';
}

function gapMs(speed: number): number {
  const t = clamp(speed / NIGHT_LANE.fullSpeedKmh, 0, 1);
  return (
    NIGHT_LANE.eventGapStartMs +
    (NIGHT_LANE.eventGapFullMs - NIGHT_LANE.eventGapStartMs) * t
  );
}

export function pickBlocked(lane: Lane, random: () => number): Lane {
  if (random() < NIGHT_LANE.markCurrentChance) return lane;
  const others = ([0, 1, 2] as const).filter((item) => item !== lane);
  return others[randomInt(random, 0, others.length - 1)] ?? lane;
}

export function buildEvent(
  seed: number,
  index: number,
  warnAt: number,
  warnMs: number,
  lane: Lane,
  practice: boolean,
): NightEvent {
  const random = rngFor(NIGHT_LANE_SLUG, seed, index + 1);
  const blocked = pickBlocked(lane, random);
  const hazard = practice ? 'barrier' : hazardFor(warnAt, random);
  const droneFrom = hazard === 'drone' ? (random() < 0.5 ? 'left' : 'right') : null;
  let trafficLane: Lane | null = null;
  if (!practice && random() < NIGHT_LANE.trafficChance) {
    const open = ([0, 1, 2] as const).filter((item) => item !== blocked);
    trafficLane = open[randomInt(random, 0, open.length - 1)] ?? null;
  }
  const vanishAt = warnAt + warnMs;
  return {
    index,
    warnAt,
    warnMs,
    vanishAt,
    hazardAt: vanishAt + NIGHT_LANE.hazardDelayMs,
    laneAtWarn: lane,
    blocked,
    hazard,
    droneFrom,
    trafficLane,
    trafficAt: trafficLane == null ? null : vanishAt + Math.round(NIGHT_LANE.hazardDelayMs * 0.45),
  };
}

export function startNightLane(seed: number, practice = false): NightLaneState {
  return {
    seed,
    practice,
    timeMs: 0,
    lane: NIGHT_LANE.startLane,
    targetLane: NIGHT_LANE.startLane,
    moveUntil: 0,
    queued: 0,
    speed: 0,
    recoverUntil: 0,
    recoverTo: 0,
    warnMs: NIGHT_LANE.warnStartMs,
    events: [],
    nextEvent: 0,
    warning: null,
    active: null,
    trafficHit: false,
    hazardDone: false,
    hits: 0,
    avoided: 0,
    streak: 0,
    longestStreak: 0,
    speedSum: 0,
    speedSamples: 0,
    countedWarnMs: [],
    ended: false,
    flashUntil: 0,
  };
}

function spawnIfDue(state: NightLaneState): NightLaneState {
  if (state.ended) return state;
  if (state.practice && state.nextEvent >= NIGHT_LANE.practiceEvents) return state;
  const last = state.events[state.events.length - 1];
  const warnAt = last ? last.hazardAt + gapMs(state.speed) : 400;
  if (state.timeMs < warnAt) return state;
  const event = buildEvent(
    state.seed,
    state.nextEvent,
    state.timeMs,
    state.practice ? 900 : state.warnMs,
    state.lane,
    state.practice,
  );
  return {
    ...state,
    events: [...state.events, event],
    nextEvent: state.nextEvent + 1,
    warning: event,
    active: event,
    trafficHit: false,
    hazardDone: false,
    flashUntil: event.vanishAt,
  };
}

function applyCrash(state: NightLaneState): NightLaneState {
  const recoverTo = Math.max(NIGHT_LANE.crashKmh, state.speed * NIGHT_LANE.crashRecover);
  return {
    ...state,
    hits: state.hits + 1,
    streak: 0,
    speed: NIGHT_LANE.crashKmh,
    recoverUntil: state.timeMs + NIGHT_LANE.crashRecoverMs,
    recoverTo,
  };
}

function noteAvoid(state: NightLaneState): NightLaneState {
  const streak = state.streak + 1;
  const boost =
    streak % NIGHT_LANE.streakEvery === 0 ? NIGHT_LANE.streakBoostKmh : 0;
  return {
    ...state,
    avoided: state.avoided + 1,
    streak,
    longestStreak: Math.max(state.longestStreak, streak),
    speed: state.speed + boost,
  };
}

function occupies(state: NightLaneState, lane: Lane): boolean {
  if (state.timeMs < state.moveUntil) return state.targetLane === lane;
  return state.lane === lane;
}

export function queueLane(state: NightLaneState, dir: -1 | 1): NightLaneState {
  if (state.ended) return state;
  if (state.timeMs < state.moveUntil) return { ...state, queued: dir };
  return beginMove(state, dir);
}

function beginMove(state: NightLaneState, dir: -1 | 1): NightLaneState {
  const target = asLane(state.targetLane + dir);
  if (target === state.targetLane) return { ...state, queued: 0 };
  return {
    ...state,
    targetLane: target,
    moveUntil: state.timeMs + NIGHT_LANE.laneMoveMs,
    queued: 0,
  };
}

function escapeDir(state: NightLaneState, avoid: Lane, alsoAvoid: Lane | null): -1 | 1 | 0 {
  const options = ([-1, 1] as const).filter((dir) => {
    const next = state.targetLane + dir;
    if (next < 0 || next > 2) return false;
    if (next === avoid) return false;
    if (alsoAvoid != null && next === alsoAvoid) return false;
    return true;
  });
  if (options[0] != null) return options[0];
  const fallback = ([-1, 1] as const).find((dir) => {
    const next = state.targetLane + dir;
    return next >= 0 && next <= 2 && next !== avoid;
  });
  return fallback ?? 0;
}

export function perfectAct(state: NightLaneState): NightLaneState {
  const event = state.active;
  if (!event) return state;
  if (occupies(state, event.blocked)) {
    const dir = escapeDir(state, event.blocked, event.trafficLane);
    if (dir !== 0) return queueLane(state, dir);
  }
  if (
    event.trafficLane != null &&
    occupies(state, event.trafficLane) &&
    state.timeMs >= (event.trafficAt ?? event.vanishAt) &&
    state.timeMs < event.hazardAt
  ) {
    const dir = escapeDir(state, event.trafficLane, event.blocked);
    if (dir !== 0) return queueLane(state, dir);
  }
  return state;
}

export function advanceNightLane(
  state: NightLaneState,
  dtMs: number = NIGHT_LANE.dtMs,
): NightLaneState {
  if (state.ended) return state;
  let next: NightLaneState = { ...state, timeMs: state.timeMs + dtMs };

  if (next.timeMs >= next.moveUntil) {
    next = { ...next, lane: next.targetLane };
    if (next.queued !== 0) next = beginMove(next, next.queued);
  }

  if (next.recoverUntil > 0 && next.timeMs >= next.recoverUntil) {
    next = { ...next, speed: Math.max(next.speed, next.recoverTo), recoverUntil: 0 };
  } else if (next.recoverUntil === 0) {
    const climb =
      ((NIGHT_LANE.accelKmhPerSec + NIGHT_LANE.cleanClimbKmhPerSec) * dtMs) / 1000;
    next = {
      ...next,
      speed: Math.min(NIGHT_LANE.fullSpeedKmh + 40, next.speed + climb),
    };
  }

  next = spawnIfDue(next);
  const current = next.active;
  if (current && next.warning && next.timeMs >= current.vanishAt) {
    next = { ...next, warning: null };
  }
  return next;
}

export function resolveNightLane(state: NightLaneState): NightLaneState {
  if (state.ended) return state;
  let next = state;
  const current = next.active;
  if (current) {
    if (
      !next.trafficHit &&
      current.trafficLane != null &&
      current.trafficAt != null &&
      next.timeMs >= current.trafficAt &&
      next.timeMs < current.hazardAt &&
      occupies(next, current.trafficLane)
    ) {
      next = { ...applyCrash(next), trafficHit: true };
    }
    if (!next.hazardDone && next.timeMs >= current.hazardAt) {
      const hit = occupies(next, current.blocked);
      if (current.hazard === 'wet') {
        next = hit
          ? { ...next, speed: next.speed * NIGHT_LANE.wetKeep, streak: 0 }
          : noteAvoid(next);
      } else if (hit) {
        next = applyCrash(next);
      } else {
        next = noteAvoid(next);
      }
      if (current.blocked === current.laneAtWarn) {
        next = {
          ...next,
          countedWarnMs: [...next.countedWarnMs, current.warnMs],
          warnMs: nextWarnMs(next.warnMs, !hit),
        };
      }
      next = { ...next, hazardDone: true, active: null, warning: null };
    }
  }

  next = {
    ...next,
    speedSum: next.speedSum + next.speed,
    speedSamples: next.speedSamples + 1,
  };

  if (!next.practice && next.timeMs >= NIGHT_LANE.durationMs) {
    next = { ...next, ended: true };
  }
  if (next.practice) {
    const last = next.events[NIGHT_LANE.practiceEvents - 1];
    if (last && next.hazardDone && next.timeMs >= last.hazardAt + 300) {
      next = { ...next, ended: true };
    }
  }
  return next;
}

export function tickNightLane(
  state: NightLaneState,
  dtMs: number = NIGHT_LANE.dtMs,
): NightLaneState {
  return resolveNightLane(advanceNightLane(state, dtMs));
}

export function simulateRun(
  seed: number,
  policy: BotPolicy,
): { hits: number; avoided: number; avgKmh: number; counted: number[] } {
  let state = startNightLane(seed, false);
  const steps = Math.ceil(NIGHT_LANE.durationMs / NIGHT_LANE.dtMs) + 8;
  for (let i = 0; i < steps && !state.ended; i += 1) {
    state = advanceNightLane(state);
    if (policy === 'perfect') state = perfectAct(state);
    state = resolveNightLane(state);
  }
  return {
    hits: state.hits,
    avoided: state.avoided,
    avgKmh: averageKmh(state),
    counted: state.countedWarnMs,
  };
}

export function averageKmh(state: NightLaneState): number {
  if (state.speedSamples === 0) return 0;
  return state.speedSum / state.speedSamples;
}

export function replaceFlashingWarning(state: NightLaneState): NightLaneState {
  if (!state.warning || !state.active) return state;
  const current = state.active;
  const rebuilt = buildEvent(
    state.seed + 17,
    current.index + 250,
    state.timeMs,
    current.warnMs,
    state.lane,
    state.practice,
  );
  const warning: NightEvent = {
    ...rebuilt,
    index: current.index,
    warnAt: state.timeMs,
    vanishAt: state.timeMs + current.warnMs,
    hazardAt: state.timeMs + current.warnMs + NIGHT_LANE.hazardDelayMs,
  };
  return {
    ...state,
    warning,
    active: warning,
    flashUntil: warning.vanishAt,
    events: state.events.map((item) => (item.index === current.index ? warning : item)),
    trafficHit: false,
    hazardDone: false,
  };
}

export function shareLine(avgKmh: number, signMs: number | null): string {
  const speed = Math.round(avgKmh);
  const sign = signMs == null ? '—' : String(Math.round(signMs));
  return `${speed} km/h, reading signs at ${sign} ms. Beat me?`;
}

export function hintFor(event: NightEvent | null): string {
  if (!event) return 'Watch the sign, then change lane.';
  if (event.hazard === 'drone') {
    return event.droneFrom === 'left'
      ? 'A drone will enter the marked lane from the left.'
      : 'A drone will enter the marked lane from the right.';
  }
  if (event.hazard === 'wet') return 'The marked lane will be wet. Slow is safer than a slide.';
  return 'The marked lane will be blocked. Move before the barrier shows.';
}
