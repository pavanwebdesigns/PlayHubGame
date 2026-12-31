import { rngFor } from '@/lib/brain/rng';

export const LIT_WINDOWS_SLUG = 'lit-windows';
export const LIT_WINDOWS_FLOORS = 12;
export const LIT_WINDOWS_MIN_N = 3;
export const LIT_WINDOWS_MAX_N = 16;
export const LIT_WINDOWS_BEAT_MAX = 60_000;
export const LIT_WINDOWS_LOWER = 0.5;
export const LIT_WINDOWS_SHOW = 2;
export const LIT_WINDOWS_REVEAL = 0.7;
export const LIT_WINDOWS_DROP = 0.7;

export type GridSpec = { cols: number; rows: number };

export type FloorPattern = {
  cols: number;
  rows: number;
  yellowIndices: number[];
  pinkIndices: number[];
  signature: string;
};

export type FloorRecord = {
  floorNumber: number;
  n: number;
  correctCount: number;
  mistakes: number;
  perfect: boolean;
  windowsLit: boolean[];
};

export type ChallengeLink = {
  seed: number;
  n: number;
  beat: number;
};

export type ChallengeOutcome = 'beaten' | 'tied' | 'missed';

export type Rect = { x: number; y: number; w: number; h: number };

export type BoardLayout = {
  frame: Rect;
  cells: Rect[];
  cellSize: number;
  gap: number;
  towerTopY: number;
  craneTopY: number;
  topHudH: number;
  craneClearance: number;
  bottomReserved: number;
};

export function getGridSpec(n: number): GridSpec {
  if (n <= 5) return { cols: 4, rows: 4 };
  if (n <= 7) return { cols: 4, rows: 5 };
  if (n <= 9) return { cols: 5, rows: 5 };
  if (n <= 11) return { cols: 5, rows: 6 };
  return { cols: 6, rows: 6 };
}

export function getDecoyCount(floorNumber: number, isPractice: boolean): number {
  if (isPractice || floorNumber <= 4) return 0;
  if (floorNumber <= 8) return 2;
  return 3;
}

export function computeNextN(currentN: number, mistakes: number): number {
  let next = currentN;
  if (mistakes === 0) next = currentN + 1;
  else if (mistakes >= 2) next = currentN - 1;
  return Math.max(LIT_WINDOWS_MIN_N, Math.min(LIT_WINDOWS_MAX_N, next));
}

export function computeStartingN(runsCompleted: number, lastRunFinalN: number): number {
  if (runsCompleted <= 0) return 4;
  return Math.max(4, Math.min(LIT_WINDOWS_MAX_N, lastRunFinalN - 2));
}

export function patternRound(floor: number, n: number, redeal: number): number {
  return floor * 10_000 + n * 100 + redeal;
}

export function floorScore(n: number, windowsFound: number, mistakes: number): number {
  return windowsFound * 100 + (mistakes === 0 ? 50 * n : 0);
}

function hasFullRowOrColumn(indices: number[], cols: number, rows: number): boolean {
  const rowCounts = new Array<number>(rows).fill(0);
  const colCounts = new Array<number>(cols).fill(0);
  for (const idx of indices) {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    rowCounts[r] = (rowCounts[r] ?? 0) + 1;
    colCounts[c] = (colCounts[c] ?? 0) + 1;
    if ((rowCounts[r] ?? 0) >= cols || (colCounts[c] ?? 0) >= rows) return true;
  }
  return false;
}

function shuffleInPlace(arr: number[], random: () => number): void {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = arr[i] ?? 0;
    arr[i] = arr[j] ?? 0;
    arr[j] = tmp;
  }
}

export function generatePattern(
  n: number,
  decoyCount: number,
  usedSignatures: Set<string>,
  random: () => number,
): FloorPattern {
  const { cols, rows } = getGridSpec(n);
  const totalCells = cols * rows;
  const clampedN = Math.max(1, Math.min(n, totalCells - decoyCount));
  const pool = Array.from({ length: totalCells }, (_, i) => i);

  let chosenYellow: number[] = [];
  let signature = '';

  for (let attempt = 0; attempt < 1_000; attempt += 1) {
    shuffleInPlace(pool, random);
    const candidate = pool.slice(0, clampedN).sort((a, b) => a - b);
    if (hasFullRowOrColumn(candidate, cols, rows)) continue;
    const sig = `${cols}x${rows}:${candidate.join(',')}`;
    if (usedSignatures.has(sig)) continue;
    chosenYellow = candidate;
    signature = sig;
    break;
  }

  if (chosenYellow.length === 0) {
    shuffleInPlace(pool, random);
    chosenYellow = pool.slice(0, clampedN).sort((a, b) => a - b);
    signature = `${cols}x${rows}:${chosenYellow.join(',')}:${usedSignatures.size}`;
  }

  usedSignatures.add(signature);

  const yellowSet = new Set(chosenYellow);
  const remaining = pool.filter((idx) => !yellowSet.has(idx));
  shuffleInPlace(remaining, random);
  const pinkIndices = remaining.slice(0, Math.min(decoyCount, remaining.length)).sort((a, b) => a - b);

  return {
    cols,
    rows,
    yellowIndices: chosenYellow,
    pinkIndices,
    signature,
  };
}

export function patternForFloor(input: {
  seed: number;
  floor: number;
  n: number;
  redeal: number;
  decoyCount: number;
  usedSignatures: Set<string>;
}): FloorPattern {
  const random = rngFor(LIT_WINDOWS_SLUG, input.seed, patternRound(input.floor, input.n, input.redeal));
  return generatePattern(input.n, input.decoyCount, input.usedSignatures, random);
}

export function patternBreaksRule(pattern: FloorPattern): boolean {
  if (hasFullRowOrColumn(pattern.yellowIndices, pattern.cols, pattern.rows)) return true;
  return false;
}

function wholeNumber(raw: string | null): number | null {
  if (raw == null || raw === '') return null;
  if (!/^-?\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) return null;
  return value;
}

export function parseChallenge(search: string): ChallengeLink | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const seed = wholeNumber(params.get('seed'));
  const n = wholeNumber(params.get('n'));
  const beat = wholeNumber(params.get('beat'));
  if (seed == null || n == null || beat == null) return null;
  if (seed < 0 || seed > 0xffffffff) return null;
  if (n < LIT_WINDOWS_MIN_N || n > LIT_WINDOWS_MAX_N) return null;
  if (beat < 0 || beat > LIT_WINDOWS_BEAT_MAX) return null;
  return { seed, n, beat };
}

export function challengeOutcome(score: number, beat: number): ChallengeOutcome {
  if (score > beat) return 'beaten';
  if (score === beat) return 'tied';
  return 'missed';
}

export function challengeOutcomeCopy(
  outcome: ChallengeOutcome,
  beat: number,
  score: number,
): string {
  const target = beat.toLocaleString('en-US');
  if (outcome === 'beaten') return `You beat ${target}`;
  if (outcome === 'tied') return `You tied ${target}`;
  const short = Math.max(0, beat - score).toLocaleString('en-US');
  return `${target} to beat. You were ${short} short`;
}

export function challengeUrl(origin: string, link: ChallengeLink): string {
  const url = new URL('/originals/lit-windows/', origin);
  url.searchParams.set('seed', String(link.seed));
  url.searchParams.set('n', String(link.n));
  url.searchParams.set('beat', String(link.beat));
  return url.toString();
}

export function emojiTower(floors: FloorRecord[]): string {
  return floors
    .slice()
    .reverse()
    .map((floor) => {
      const edge = floor.perfect ? '🟩' : '▪️';
      const cells = floor.windowsLit.map((lit) => (lit ? '🟨' : '⬛')).join('');
      return `${edge}${cells}${edge}`;
    })
    .join('\n');
}

export function shareText(input: {
  score: number;
  windowsLitTotal: number;
  perfectFloors: number;
  mostOnPerfectFloor: number;
  floors: FloorRecord[];
}): string {
  return [
    `Lit Windows — ${input.score.toLocaleString('en-US')} pts`,
    `${input.windowsLitTotal} windows lit · ${input.perfectFloors}/${LIT_WINDOWS_FLOORS} perfect floors · Best perfect: ${input.mostOnPerfectFloor}`,
    emojiTower(input.floors),
  ].join('\n');
}

export function computeBoardLayout(
  width: number,
  height: number,
  cols: number,
  rows: number,
  compactLandscape = false,
): BoardLayout {
  const w = width;
  const h = height;
  const portrait = h >= w;
  const phonePortrait = portrait && w >= 360;
  const isCompactLandscape = compactLandscape;

  const innerPad = cols >= 6 ? 10 : 12;
  const gap = cols >= 6 ? 6 : 8;
  const topHudH = isCompactLandscape ? 54 : 80;
  const craneClearance = isCompactLandscape ? 20 : 42;
  let bottomReserved = isCompactLandscape ? 50 : Math.max(150, Math.round(h * 0.24));

  if (phonePortrait) {
    const minFrameH = innerPad * 2 + rows * 44 + (rows - 1) * gap;
    const top = topHudH + craneClearance;
    const room = h - top - minFrameH;
    if (h - topHudH - craneClearance - bottomReserved < minFrameH) {
      bottomReserved = Math.max(0, room);
    }
    if (h <= 640 && topHudH + craneClearance + bottomReserved > 225) {
      bottomReserved = Math.max(0, 225 - topHudH - craneClearance);
    }
  }

  const sideMargin = isCompactLandscape
    ? 20
    : Math.max(12, Math.round((w - Math.min(w - 24, 430)) * 0.5));
  const maxFrameW = Math.min(w - sideMargin * 2, isCompactLandscape ? 380 : 430);
  const maxFrameH = Math.max(180, h - topHudH - craneClearance - bottomReserved);

  const cellW = (maxFrameW - innerPad * 2 - gap * (cols - 1)) / cols;
  const cellH = (maxFrameH - innerPad * 2 - gap * (rows - 1)) / rows;
  let cellSize = Math.floor(Math.min(cellW, cellH, 76));
  if (phonePortrait) cellSize = Math.max(44, cellSize);
  else cellSize = Math.max(32, cellSize);

  const frameW = innerPad * 2 + cols * cellSize + (cols - 1) * gap;
  const frameH = innerPad * 2 + rows * cellSize + (rows - 1) * gap;
  const frameX = Math.round((w - frameW) * 0.5);
  const frameY = Math.round(topHudH + craneClearance);

  const cells: Rect[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      cells.push({
        x: frameX + innerPad + c * (cellSize + gap),
        y: frameY + innerPad + r * (cellSize + gap),
        w: cellSize,
        h: cellSize,
      });
    }
  }

  return {
    frame: { x: frameX, y: frameY, w: frameW, h: frameH },
    cells,
    cellSize,
    gap,
    towerTopY: frameY + frameH + 12,
    craneTopY: topHudH + 6,
    topHudH,
    craneClearance,
    bottomReserved,
  };
}

export function pointerOnCanvas(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  layoutWidth: number,
  layoutHeight: number,
): { x: number; y: number } {
  const width = rect.width || 1;
  const height = rect.height || 1;
  return {
    x: ((clientX - rect.left) / width) * layoutWidth,
    y: ((clientY - rect.top) / height) * layoutHeight,
  };
}

export function hitCell(layout: BoardLayout, x: number, y: number): number {
  for (let i = 0; i < layout.cells.length; i += 1) {
    const cell = layout.cells[i];
    if (!cell) continue;
    if (x >= cell.x && x <= cell.x + cell.w && y >= cell.y && y <= cell.y + cell.h) {
      return i;
    }
  }
  return -1;
}
