export const LIT_WINDOWS_STORAGE_KEY = 'ph:brain:lit-windows:v1';

export type LitWindowsSettings = {
  sound: boolean;
  music: boolean;
  vibration: boolean;
};

export type LitWindowsSave = {
  practiceDone: boolean;
  lastRunFinalN: number;
  bestScore: number;
  runsCompleted: number;
  lastTen: number[];
  settings: LitWindowsSettings;
};

export const DEFAULT_LIT_WINDOWS_SAVE: LitWindowsSave = {
  practiceDone: false,
  lastRunFinalN: 4,
  bestScore: 0,
  runsCompleted: 0,
  lastTen: [],
  settings: {
    sound: true,
    music: true,
    vibration: true,
  },
};

function cloneDefault(): LitWindowsSave {
  return {
    ...DEFAULT_LIT_WINDOWS_SAVE,
    lastTen: [],
    settings: { ...DEFAULT_LIT_WINDOWS_SAVE.settings },
  };
}

function asInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function parseLitWindowsSave(raw: unknown): LitWindowsSave {
  if (!raw || typeof raw !== 'object') return cloneDefault();
  const data = raw as Partial<LitWindowsSave>;
  const settings: Partial<LitWindowsSettings> =
    data.settings && typeof data.settings === 'object' ? data.settings : {};
  const lastTen = Array.isArray(data.lastTen)
    ? data.lastTen
        .filter((score): score is number => typeof score === 'number' && Number.isFinite(score))
        .map((score) => Math.max(0, Math.round(score)))
        .slice(-10)
    : [];
  return {
    practiceDone: Boolean(data.practiceDone),
    lastRunFinalN: asInt(data.lastRunFinalN, 4, 3, 16),
    bestScore: asInt(data.bestScore, 0, 0, 60_000),
    runsCompleted: asInt(data.runsCompleted, 0, 0, 1_000_000),
    lastTen,
    settings: {
      sound: typeof settings.sound === 'boolean' ? settings.sound : true,
      music: typeof settings.music === 'boolean' ? settings.music : true,
      vibration: typeof settings.vibration === 'boolean' ? settings.vibration : true,
    },
  };
}

export function readLitWindowsSave(): LitWindowsSave {
  try {
    const raw = localStorage.getItem(LIT_WINDOWS_STORAGE_KEY);
    if (!raw) return cloneDefault();
    return parseLitWindowsSave(JSON.parse(raw) as unknown);
  } catch {
    return cloneDefault();
  }
}

export function writeLitWindowsSave(save: LitWindowsSave): void {
  try {
    localStorage.setItem(LIT_WINDOWS_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Scores stay in memory for this visit if storage is blocked.
  }
}

export function recordLitWindowsRun(
  save: LitWindowsSave,
  input: {
    score: number;
    finalN: number;
    challenge: boolean;
  },
): LitWindowsSave {
  const lastTen = [...save.lastTen, input.score].slice(-10);
  return {
    ...save,
    runsCompleted: save.runsCompleted + 1,
    bestScore: Math.max(save.bestScore, input.score),
    lastRunFinalN: input.challenge ? save.lastRunFinalN : input.finalN,
    lastTen,
    practiceDone: true,
  };
}
