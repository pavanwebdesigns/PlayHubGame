import { keepBest } from '@/lib/best';

export const SCORE_HISTORY = 10;

export type ScoreMode = 'high' | 'low';

export type ScoreEntry = {
  at: string;
  score: number;
  label: string;
};

export type ScoreBoard = {
  best: number | null;
  recent: ScoreEntry[];
};

export function emptyScores(): ScoreBoard {
  return { best: null, recent: [] };
}

export function parseScores(raw: string | null): ScoreBoard {
  if (!raw) return emptyScores();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyScores();
    const record = parsed as { best?: unknown; recent?: unknown };
    const best =
      typeof record.best === 'number' && Number.isFinite(record.best)
        ? record.best
        : null;
    if (!Array.isArray(record.recent)) return { best, recent: [] };
    const recent: ScoreEntry[] = [];
    for (const item of record.recent) {
      if (!item || typeof item !== 'object') continue;
      const row = item as { at?: unknown; score?: unknown; label?: unknown };
      if (typeof row.at !== 'string' || row.at.length === 0) continue;
      if (typeof row.score !== 'number' || !Number.isFinite(row.score)) continue;
      if (typeof row.label !== 'string' || row.label.length === 0) continue;
      recent.push({ at: row.at, score: row.score, label: row.label });
      if (recent.length === SCORE_HISTORY) break;
    }
    return { best, recent };
  } catch {
    return emptyScores();
  }
}

export function recordScore(
  board: ScoreBoard,
  next: ScoreEntry,
  mode: ScoreMode,
): ScoreBoard {
  return {
    best: keepBest(board.best, next.score, mode),
    recent: [next, ...board.recent].slice(0, SCORE_HISTORY),
  };
}

export function readScores(key: string): ScoreBoard {
  try {
    return parseScores(localStorage.getItem(key));
  } catch {
    return emptyScores();
  }
}

export function writeScores(key: string, board: ScoreBoard): void {
  try {
    localStorage.setItem(key, JSON.stringify(board));
  } catch {
    // A blocked store still shows this round's result.
  }
}
