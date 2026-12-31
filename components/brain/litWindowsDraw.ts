import {
  computeBoardLayout,
  type BoardLayout,
  type FloorPattern,
  type FloorRecord,
} from '@/lib/brain/lit-windows';

export type ScreenState = 'title' | 'playing' | 'gameover';
export type FloorPhase = 'tip_pink' | 'lowering' | 'showing' | 'input' | 'reveal' | 'dropping';

export type RenderSnapshot = {
  screen: ScreenState;
  phase: FloorPhase | 'idle' | 'result';
  phaseProgress: number;
  dawnProgress: number;
  elapsedTime: number;
  reducedMotion: boolean;
  paused: boolean;
  hidePatternForPause: boolean;
  pattern: FloorPattern | null;
  tappedCorrect: Set<number>;
  tappedWrong: Set<number>;
  focusedCell: number;
  keyboardActive: boolean;
  completedFloors: FloorRecord[];
  resultPullback: number;
  currentFloorPerfectReveal: boolean;
};

type Rgb = [number, number, number];

type Palette = {
  skyNightTop: Rgb;
  skyDawnTop: Rgb;
  skyNightMid: Rgb;
  skyDawnMid: Rgb;
  skyNightLow: Rgb;
  skyDawnLow: Rgb;
  skyDawnHorizon: Rgb;
  dawnGlow: string;
  dawnGlowMid: string;
  star: string;
  skylineFarNight: Rgb;
  skylineFarDawn: Rgb;
  skylineMidNight: Rgb;
  skylineMidDawn: Rgb;
  skylineNearNight: Rgb;
  skylineNearDawn: Rgb;
  lights: string[];
  spark: string;
  play: string;
  ok: string;
  tower: string;
  windowDark: string;
  windowStroke: string;
  mullion: string;
  titleWindow: string;
  titleStroke: string;
  yellowHi: string;
  yellow: string;
  yellowLo: string;
  yellowEdge: string;
  yellowMullion: string;
  pinkHi: string;
  pink: string;
  pinkLo: string;
  pinkEdge: string;
  pinkBlind: string;
  wrongFill: string;
  wrongEdge: string;
  wrongX: string;
  borderMid: string;
  crane: string;
  pulley: string;
  beam: string;
  beamHi: string;
  spire: string;
  stack: string;
  stackStroke: string;
  stackEdge: string;
  stackDark: string;
  resultTower: string;
  resultDark: string;
  beacon: string;
  night: string;
};

interface Star {
  nx: number;
  ny: number;
  r: number;
  phase: number;
  alpha: number;
}

interface SkylineBuilding {
  nx: number;
  nw: number;
  nh: number;
  layer: number;
  windows: Array<{ rx: number; ry: number; color: string }>;
}

function css(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function parseHex(value: string): Rgb {
  const hex = value.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((ch) => ch + ch).join('') : hex;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function readPalette(): Palette {
  const nightTop = css('--lw-sky-night-top');
  return {
    skyNightTop: parseHex(nightTop),
    skyDawnTop: parseHex(css('--lw-sky-dawn-top')),
    skyNightMid: parseHex(css('--lw-sky-night-mid')),
    skyDawnMid: parseHex(css('--lw-sky-dawn-mid')),
    skyNightLow: parseHex(css('--lw-sky-night-low')),
    skyDawnLow: parseHex(css('--lw-sky-dawn-low')),
    skyDawnHorizon: parseHex(css('--lw-sky-dawn-horizon')),
    dawnGlow: css('--lw-dawn-glow'),
    dawnGlowMid: css('--lw-dawn-glow-mid'),
    star: css('--lw-star'),
    skylineFarNight: parseHex(css('--lw-skyline-far-night')),
    skylineFarDawn: parseHex(css('--lw-skyline-far-dawn')),
    skylineMidNight: parseHex(css('--lw-skyline-mid-night')),
    skylineMidDawn: parseHex(css('--lw-skyline-mid-dawn')),
    skylineNearNight: parseHex(css('--lw-skyline-near-night')),
    skylineNearDawn: parseHex(css('--lw-skyline-near-dawn')),
    lights: [css('--lw-light-warm'), css('--lw-light-cyan'), css('--lw-light-pink'), css('--lw-light-lilac')],
    spark: css('--lw-spark'),
    play: css('--lw-play'),
    ok: css('--lw-ok'),
    tower: css('--lw-tower'),
    windowDark: css('--lw-window-dark'),
    windowStroke: css('--lw-window-stroke'),
    mullion: css('--lw-mullion'),
    titleWindow: css('--lw-title-window'),
    titleStroke: css('--lw-title-stroke'),
    yellowHi: css('--lw-yellow-hi'),
    yellow: css('--lw-yellow'),
    yellowLo: css('--lw-yellow-lo'),
    yellowEdge: css('--lw-yellow-edge'),
    yellowMullion: css('--lw-yellow-mullion'),
    pinkHi: css('--lw-pink-hi'),
    pink: css('--lw-pink'),
    pinkLo: css('--lw-pink-lo'),
    pinkEdge: css('--lw-pink-edge'),
    pinkBlind: css('--lw-pink-blind'),
    wrongFill: css('--lw-wrong-fill'),
    wrongEdge: css('--lw-wrong-edge'),
    wrongX: css('--lw-wrong-x'),
    borderMid: css('--lw-border-mid'),
    crane: css('--lw-crane'),
    pulley: css('--lw-pulley'),
    beam: css('--lw-beam'),
    beamHi: css('--lw-beam-hi'),
    spire: css('--lw-spire'),
    stack: css('--lw-stack'),
    stackStroke: css('--lw-stack-stroke'),
    stackEdge: css('--lw-stack-edge'),
    stackDark: css('--lw-stack-dark'),
    resultTower: css('--lw-result-tower'),
    resultDark: css('--lw-result-dark'),
    beacon: css('--lw-beacon'),
    night: nightTop,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp(t, 0, 1);
  return 1 - k * k * k;
}

function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function lerpRgb(c1: Rgb, c2: Rgb, t: number): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export class LitWindowsRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 390;
  private height = 844;
  private dpr = 1;
  private palette: Palette;
  private stars: Star[] = [];
  private skyline: SkylineBuilding[] = [];
  private compactLandscape = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D canvas context');
    this.ctx = context;
    this.palette = readPalette();
    this.stars = this.createStars();
    this.skyline = this.createSkyline();
    this.resize();
  }

  public resize(): void {
    this.palette = readPalette();
    this.syncLayoutSize();
  }

  public syncLayoutSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, Math.round(rect.width || window.innerWidth));
    this.height = Math.max(1, Math.round(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.round(this.width * this.dpr);
    const nextH = Math.round(this.height * this.dpr);
    if (this.canvas.width !== nextW || this.canvas.height !== nextH) {
      this.canvas.width = nextW;
      this.canvas.height = nextH;
    }
  }

  public getViewport(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  public setCompactLandscape(value: boolean): void {
    this.compactLandscape = value;
  }

  public computeBoardLayout(cols: number, rows: number): BoardLayout {
    return computeBoardLayout(this.width, this.height, cols, rows, this.compactLandscape);
  }

  private stageElement(): HTMLElement | null {
    const parent = this.canvas.parentElement;
    return parent instanceof HTMLElement ? parent : null;
  }

  private canvasBox(): DOMRect {
    return this.canvas.getBoundingClientRect();
  }

  private createStars(): Star[] {
    const list: Star[] = [];
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 65; i += 1) {
      list.push({
        nx: rand(),
        ny: rand() * 0.52,
        r: 0.7 + rand() * 1.3,
        phase: rand() * Math.PI * 2,
        alpha: 0.25 + rand() * 0.55,
      });
    }
    return list;
  }

  private createSkyline(): SkylineBuilding[] {
    const buildings: SkylineBuilding[] = [];
    let seed = 9187;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const lightPalette = this.palette.lights;
    const layerConfigs = [
      { layer: 0, count: 16, minH: 0.18, maxH: 0.36, minW: 0.055, maxW: 0.11 },
      { layer: 1, count: 14, minH: 0.12, maxH: 0.28, minW: 0.05, maxW: 0.095 },
      { layer: 2, count: 12, minH: 0.08, maxH: 0.19, minW: 0.06, maxW: 0.11 },
    ];

    for (const cfg of layerConfigs) {
      for (let i = 0; i < cfg.count; i += 1) {
        const nw = cfg.minW + rand() * (cfg.maxW - cfg.minW);
        const nx = (i / cfg.count) * 1.04 - 0.02 + (rand() - 0.5) * 0.03;
        const nh = cfg.minH + rand() * (cfg.maxH - cfg.minH);
        const windows: Array<{ rx: number; ry: number; color: string }> = [];
        const cols = Math.max(2, Math.floor(nw * 55));
        const rows = Math.max(3, Math.floor(nh * 42));
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            if (rand() < 0.22) {
              windows.push({
                rx: (c + 0.5) / cols,
                ry: (r + 0.6) / rows,
                color: lightPalette[Math.floor(rand() * lightPalette.length)] ?? lightPalette[0]!,
              });
            }
          }
        }
        buildings.push({ nx, nw, nh, layer: cfg.layer, windows });
      }
    }
    return buildings;
  }

  public render(snap: RenderSnapshot): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    this.drawSkyAndSkyline(snap.dawnProgress, snap.elapsedTime, snap.reducedMotion);
    if (snap.screen === 'title') {
      this.drawTitleTower(snap.elapsedTime, snap.reducedMotion);
    } else if (snap.screen === 'gameover') {
      this.drawResultTower(snap.completedFloors, snap.resultPullback, snap.elapsedTime, snap.reducedMotion);
    } else if (snap.pattern) {
      this.drawGameplayScene(snap);
    }
    ctx.restore();
  }

  private drawSkyAndSkyline(dawnProgress: number, elapsed: number, reducedMotion: boolean): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const d = clamp(dawnProgress, 0, 1);
    const p = this.palette;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, lerpRgb(p.skyNightTop, p.skyDawnTop, d));
    skyGrad.addColorStop(0.52, lerpRgb(p.skyNightMid, p.skyDawnMid, d));
    skyGrad.addColorStop(0.84, lerpRgb(p.skyNightLow, p.skyDawnLow, d));
    skyGrad.addColorStop(1, lerpRgb(p.skyNightLow, p.skyDawnHorizon, d));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    if (d > 0.05) {
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.72, 10, w * 0.5, h * 0.72, Math.max(w, h) * 0.65);
      glow.addColorStop(0, rgba(p.dawnGlow, 0.14 * d));
      glow.addColorStop(0.5, rgba(p.dawnGlowMid, 0.07 * d));
      glow.addColorStop(1, rgba(p.night, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    const starVis = lerp(1, 0.35, d);
    for (const s of this.stars) {
      const twinkle = reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(elapsed * 1.4 + s.phase);
      ctx.fillStyle = rgba(p.star, s.alpha * twinkle * starVis);
      ctx.beginPath();
      ctx.arc(s.nx * w, s.ny * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const layerFills = [
      lerpRgb(p.skylineFarNight, p.skylineFarDawn, d),
      lerpRgb(p.skylineMidNight, p.skylineMidDawn, d),
      lerpRgb(p.skylineNearNight, p.skylineNearDawn, d),
    ];

    for (let layer = 0; layer < 3; layer += 1) {
      for (const b of this.skyline) {
        if (b.layer !== layer) continue;
        const bx = b.nx * w;
        const bw = b.nw * w;
        const bh = b.nh * h;
        const by = h - bh;
        ctx.fillStyle = layerFills[layer] ?? layerFills[0]!;
        ctx.fillRect(bx, by, bw, bh);

        const winW = Math.max(2, bw * 0.09);
        const winH = Math.max(2.5, bh * 0.025);
        for (const win of b.windows) {
          ctx.fillStyle = win.color;
          ctx.globalAlpha = layer === 0 ? 0.25 : layer === 1 ? 0.38 : 0.55;
          ctx.fillRect(bx + win.rx * bw - winW * 0.5, by + win.ry * bh, winW, winH);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  private drawTitleTower(elapsed: number, reducedMotion: boolean): void {
    const ctx = this.ctx;
    const w = this.width;
    const p = this.palette;
    const stage = this.stageElement();
    const hero = stage?.querySelector('.lw-title-hero');
    const actions = stage?.querySelector('.lw-title-actions');
    if (!(hero instanceof HTMLElement) || !(actions instanceof HTMLElement)) return;
    const canvasBox = this.canvasBox();
    const gapTop = hero.getBoundingClientRect().bottom - canvasBox.top;
    const gapBottom = canvasBox.bottom - actions.getBoundingClientRect().top;
    const gapH = canvasBox.height - gapTop - gapBottom;
    if (gapH < 120) return;
    const pad = 8;
    const spire = 32;
    const innerH = gapH - pad * 2;
    const towerH = Math.min(300, innerH - spire);
    if (towerH < 48) return;
    const towerW = Math.min(196, w * 0.44, towerH * 0.62);
    const centerX = Math.round(w * 0.5);
    const tx = Math.round(centerX - towerW * 0.5);
    const ty = Math.round(gapTop + pad + spire + (innerH - spire - towerH) * 0.5);

    const aura = ctx.createRadialGradient(centerX, ty + towerH * 0.5, 20, centerX, ty + towerH * 0.5, towerW * 1.15);
    aura.addColorStop(0, rgba(p.yellow, 0.14));
    aura.addColorStop(0.5, rgba(p.pink, 0.08));
    aura.addColorStop(1, rgba(p.night, 0));
    ctx.fillStyle = aura;
    ctx.fillRect(tx - towerW, ty - 60, towerW * 3, towerH + 120);

    const cx = centerX;
    ctx.strokeStyle = rgba(p.spire, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, ty - 28);
    ctx.lineTo(cx, ty);
    ctx.stroke();

    ctx.fillStyle = p.spark;
    ctx.beginPath();
    ctx.arc(cx, ty - 28, 3.5, 0, Math.PI * 2);
    ctx.fill();

    drawRoundedRect(ctx, tx, ty, towerW, towerH, 10);
    ctx.fillStyle = rgba(p.tower, 0.94);
    ctx.fill();

    const borderGrad = ctx.createLinearGradient(tx, ty, tx + towerW, ty + towerH);
    borderGrad.addColorStop(0, p.spark);
    borderGrad.addColorStop(1, p.play);
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const cols = 4;
    const rows = 7;
    const padX = 16;
    const padY = 16;
    const gap = 8;
    const cellW = (towerW - padX * 2 - gap * (cols - 1)) / cols;
    const cellH = (towerH - padY * 2 - gap * (rows - 1)) / rows;
    const litSet = new Set([1, 4, 6, 9, 10, 15, 17, 20, 22, 25]);

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        const x = tx + padX + c * (cellW + gap);
        const y = ty + padY + r * (cellH + gap);
        const isLit = litSet.has(idx);
        drawRoundedRect(ctx, x, y, cellW, cellH, 4);
        if (isLit) {
          const pulse = reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(elapsed * 1.6 + idx * 0.9);
          ctx.fillStyle = rgba(p.yellow, 0.85 * pulse);
          ctx.fill();
        } else {
          ctx.fillStyle = rgba(p.titleWindow, 0.95);
          ctx.fill();
          ctx.strokeStyle = rgba(p.titleStroke, 0.45);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  }

  private drawGameplayScene(snap: RenderSnapshot): void {
    const pattern = snap.pattern;
    if (!pattern) return;
    const layout = this.computeBoardLayout(pattern.cols, pattern.rows);
    this.drawStackedTowerBelow(layout, snap.completedFloors);

    let offsetY = 0;
    let craneDetached = false;
    let frameAlpha = 1;

    if (!snap.reducedMotion) {
      if (snap.phase === 'lowering') {
        const p = easeOutCubic(snap.phaseProgress);
        offsetY = lerp(-44, 0, p);
      } else if (snap.phase === 'dropping') {
        const p = easeInOutQuad(snap.phaseProgress);
        const dropDist = Math.min(34, Math.max(14, layout.towerTopY - (layout.frame.y + layout.frame.h) + 18));
        offsetY = lerp(0, dropDist, p);
        craneDetached = p > 0.25;
        if (p > 0.72) frameAlpha = lerp(1, 0.2, (p - 0.72) / 0.28);
      }
    }

    const ctx = this.ctx;
    const pal = this.palette;
    ctx.save();
    ctx.globalAlpha = frameAlpha;

    if (!craneDetached) this.drawCrane(layout.frame, offsetY, layout.craneTopY);

    const fx = layout.frame.x;
    const fy = layout.frame.y + offsetY;
    const fw = layout.frame.w;
    const fh = layout.frame.h;

    drawRoundedRect(ctx, fx, fy, fw, fh, 14);
    ctx.fillStyle = rgba(pal.tower, 0.94);
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, fx, fy, fw, fh, 14);
    if (snap.currentFloorPerfectReveal) {
      ctx.strokeStyle = pal.ok;
      ctx.shadowColor = rgba(pal.ok, 0.75);
      ctx.shadowBlur = 18;
    } else {
      const grad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
      grad.addColorStop(0, pal.spark);
      grad.addColorStop(0.55, pal.borderMid);
      grad.addColorStop(1, pal.play);
      ctx.strokeStyle = grad;
      ctx.shadowColor = rgba(pal.play, 0.45);
      ctx.shadowBlur = 16;
    }
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    const yellowSet = new Set(pattern.yellowIndices);
    const pinkSet = new Set(pattern.pinkIndices);
    const showPattern = snap.phase === 'showing' && !(snap.paused && snap.hidePatternForPause);
    const showReveal = snap.phase === 'reveal' || snap.phase === 'dropping';

    for (let i = 0; i < layout.cells.length; i += 1) {
      const cell = layout.cells[i];
      if (!cell) continue;
      const cx = cell.x;
      const cy = cell.y + offsetY;
      const cw = cell.w;
      const ch = cell.h;
      const isYellow = yellowSet.has(i);
      const isPink = pinkSet.has(i);
      const isCorrect = snap.tappedCorrect.has(i);
      const isWrong = snap.tappedWrong.has(i);
      const isMissed = showReveal && isYellow && !isCorrect;

      if (showPattern && isYellow) this.drawYellowWindow(cx, cy, cw, ch);
      else if (showPattern && isPink) this.drawPinkDecoyWindow(cx, cy, cw, ch);
      else if (isCorrect) this.drawYellowWindow(cx, cy, cw, ch);
      else if (isWrong) this.drawWrongWindow(cx, cy, cw, ch);
      else if (isMissed) this.drawMissedWindow(cx, cy, cw, ch);
      else this.drawDarkWindow(cx, cy, cw, ch);

      if (snap.keyboardActive && snap.phase === 'input' && snap.focusedCell === i) {
        ctx.save();
        drawRoundedRect(ctx, cx - 2.5, cy - 2.5, cw + 5, ch + 5, 9);
        ctx.strokeStyle = pal.play;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = rgba(pal.play, 0.8);
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawCrane(frame: BoardLayout['frame'], offsetY: number, craneTopY: number): void {
    const ctx = this.ctx;
    const pal = this.palette;
    const beamY = frame.y + offsetY - 9;
    const beamX = frame.x - 4;
    const beamW = frame.w + 8;
    const midX = frame.x + frame.w * 0.5;
    const pulleyY = Math.max(craneTopY, beamY - 22);

    ctx.save();
    ctx.strokeStyle = rgba(pal.crane, 0.65);
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(midX, Math.max(0, craneTopY - 24));
    ctx.lineTo(midX, pulleyY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(midX, pulleyY);
    ctx.lineTo(beamX + beamW * 0.14, beamY);
    ctx.moveTo(midX, pulleyY);
    ctx.lineTo(beamX + beamW * 0.86, beamY);
    ctx.stroke();

    ctx.fillStyle = pal.pulley;
    ctx.beginPath();
    ctx.arc(midX, pulleyY, 4, 0, Math.PI * 2);
    ctx.fill();

    const beamGrad = ctx.createLinearGradient(beamX, beamY, beamX + beamW, beamY);
    beamGrad.addColorStop(0, pal.beam);
    beamGrad.addColorStop(0.5, pal.beamHi);
    beamGrad.addColorStop(1, pal.beam);
    drawRoundedRect(ctx, beamX, beamY - 3, beamW, 6, 3);
    ctx.fillStyle = beamGrad;
    ctx.fill();
    ctx.restore();
  }

  private drawDarkWindow(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    const pal = this.palette;
    drawRoundedRect(ctx, x, y, w, h, 7);
    ctx.fillStyle = pal.windowDark;
    ctx.fill();
    ctx.strokeStyle = rgba(pal.windowStroke, 0.55);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = rgba(pal.mullion, 0.42);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y + 4);
    ctx.lineTo(x + w * 0.5, y + h - 4);
    ctx.moveTo(x + 4, y + h * 0.5);
    ctx.lineTo(x + w - 4, y + h * 0.5);
    ctx.stroke();
  }

  private drawYellowWindow(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    const pal = this.palette;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 7);
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, pal.yellowHi);
    grad.addColorStop(0.55, pal.yellow);
    grad.addColorStop(1, pal.yellowLo);
    ctx.fillStyle = grad;
    ctx.shadowColor = rgba(pal.yellow, 0.58);
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = pal.yellowEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = rgba(pal.yellowMullion, 0.42);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y + 4);
    ctx.lineTo(x + w * 0.5, y + h - 4);
    ctx.moveTo(x + 4, y + h * 0.5);
    ctx.lineTo(x + w - 4, y + h * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  private drawPinkDecoyWindow(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    const pal = this.palette;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 7);
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, pal.pinkHi);
    grad.addColorStop(0.6, pal.pink);
    grad.addColorStop(1, pal.pinkLo);
    ctx.fillStyle = grad;
    ctx.shadowColor = rgba(pal.pink, 0.58);
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = pal.pinkEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const slats = 4;
    ctx.strokeStyle = rgba(pal.pinkBlind, 0.65);
    ctx.lineWidth = Math.max(2, h * 0.055);
    ctx.lineCap = 'round';
    for (let s = 1; s <= slats; s += 1) {
      const sy = y + (h * s) / (slats + 1);
      ctx.beginPath();
      ctx.moveTo(x + 6, sy);
      ctx.lineTo(x + w - 6, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawWrongWindow(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    const pal = this.palette;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 7);
    ctx.fillStyle = rgba(pal.wrongFill, 0.94);
    ctx.fill();
    ctx.strokeStyle = pal.wrongEdge;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = rgba(pal.wrongEdge, 0.55);
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
    const pad = Math.max(10, w * 0.27);
    ctx.strokeStyle = pal.wrongX;
    ctx.lineWidth = Math.max(3, w * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + pad, y + pad);
    ctx.lineTo(x + w - pad, y + h - pad);
    ctx.moveTo(x + w - pad, y + pad);
    ctx.lineTo(x + pad, y + h - pad);
    ctx.stroke();
    ctx.restore();
  }

  private drawMissedWindow(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    const pal = this.palette;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 7);
    ctx.fillStyle = rgba(pal.yellow, 0.14);
    ctx.fill();
    ctx.strokeStyle = pal.yellow;
    ctx.lineWidth = 3;
    ctx.shadowColor = rgba(pal.yellow, 0.72);
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  }

  private drawStackedTowerBelow(layout: BoardLayout, completedFloors: FloorRecord[]): void {
    if (completedFloors.length === 0) return;
    const ctx = this.ctx;
    const pal = this.palette;
    const availH = this.height - layout.towerTopY;
    if (availH < 24) return;

    const tierW = layout.frame.w - 10;
    const tierX = layout.frame.x + 5;
    const tierH = Math.min(36, Math.max(24, Math.floor(availH / 4.2)));
    const tierGap = 4;
    const maxVisible = Math.ceil(availH / (tierH + tierGap)) + 1;
    const recent = completedFloors.slice(-maxVisible).reverse();

    recent.forEach((floor, idx) => {
      const y = layout.towerTopY + idx * (tierH + tierGap);
      if (y > this.height) return;
      const depthFade = clamp(1 - idx * 0.18, 0.22, 1);
      ctx.save();
      ctx.globalAlpha = depthFade;
      drawRoundedRect(ctx, tierX, y, tierW, tierH, 5);
      ctx.fillStyle = rgba(pal.stack, 0.94);
      ctx.fill();
      ctx.strokeStyle = rgba(pal.stackStroke, 0.42);
      ctx.lineWidth = 1;
      ctx.stroke();

      if (floor.perfect) {
        ctx.fillStyle = pal.ok;
        ctx.shadowColor = rgba(pal.ok, 0.7);
        ctx.shadowBlur = 8;
        ctx.fillRect(tierX - 3, y + 3, 3.5, tierH - 6);
        ctx.fillRect(tierX + tierW - 0.5, y + 3, 3.5, tierH - 6);
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = rgba(pal.stackEdge, 0.45);
        ctx.fillRect(tierX - 2, y + 4, 2, tierH - 8);
        ctx.fillRect(tierX + tierW, y + 4, 2, tierH - 8);
      }

      const count = floor.windowsLit.length;
      const padX = 12;
      const winGap = count > 10 ? 4 : 6;
      const winW = Math.min(24, (tierW - padX * 2 - winGap * (count - 1)) / Math.max(1, count));
      const winH = Math.max(10, tierH - 12);
      const totalRowW = count * winW + (count - 1) * winGap;
      const startX = tierX + (tierW - totalRowW) * 0.5;
      const winY = y + (tierH - winH) * 0.5;

      for (let i = 0; i < count; i += 1) {
        const wx = startX + i * (winW + winGap);
        drawRoundedRect(ctx, wx, winY, winW, winH, 3);
        if (floor.windowsLit[i]) {
          ctx.fillStyle = pal.yellow;
          ctx.fill();
        } else {
          ctx.fillStyle = pal.windowDark;
          ctx.fill();
          ctx.strokeStyle = rgba(pal.stackDark, 0.5);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  private drawResultTower(
    floors: FloorRecord[],
    pullback: number,
    elapsed: number,
    reducedMotion: boolean,
  ): void {
    const ctx = this.ctx;
    const pal = this.palette;
    const w = this.width;
    const h = this.height;
    const isCompactLandscape = this.compactLandscape;
    const p = reducedMotion ? 1 : easeOutCubic(pullback);
    const scale = lerp(1.18, 1.0, p);

    let topSpace: number;
    let bottomSpace: number;
    let centerX: number;
    let maxW: number;

    if (isCompactLandscape) {
      topSpace = 28;
      bottomSpace = 18;
      centerX = w * 0.45;
      maxW = Math.min(220, w * 0.3);
    } else {
      const stage = this.stageElement();
      const header = stage?.querySelector('.lw-result-header');
      const footer = stage?.querySelector('.lw-result-footer');
      const canvasBox = this.canvasBox();
      if (header instanceof HTMLElement && footer instanceof HTMLElement) {
        topSpace = Math.max(0, header.getBoundingClientRect().bottom - canvasBox.top) + 28;
        bottomSpace = Math.max(0, canvasBox.bottom - footer.getBoundingClientRect().top) + 8;
      } else {
        topSpace = 136;
        bottomSpace = 258;
      }
      centerX = w * 0.5;
      maxW = Math.min(256, w * 0.64);
    }

    const availH = Math.max(0, h - topSpace - bottomSpace);
    if (availH < 48) return;
    const floorCount = Math.max(1, floors.length);
    const towerH = Math.min(availH, floorCount * 28 + 16);
    const towerW = Math.min(maxW, towerH * 0.72);

    ctx.save();
    const anchorY = topSpace + availH * 0.5;
    ctx.translate(centerX, anchorY);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -anchorY);

    const tx = Math.round(centerX - towerW * 0.5);
    const ty = Math.round(topSpace + (availH - towerH) * 0.5);

    ctx.strokeStyle = rgba(pal.spire, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, ty - 24);
    ctx.lineTo(centerX, ty);
    ctx.stroke();

    const beaconPulse = reducedMotion ? 1 : 0.75 + 0.25 * Math.sin(elapsed * 2.2);
    ctx.fillStyle = rgba(pal.spark, 0.26 * beaconPulse);
    ctx.beginPath();
    ctx.arc(centerX, ty - 24, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.beacon;
    ctx.beginPath();
    ctx.arc(centerX, ty - 24, 3.5, 0, Math.PI * 2);
    ctx.fill();

    drawRoundedRect(ctx, tx, ty, towerW, towerH, 8);
    ctx.fillStyle = rgba(pal.resultTower, 0.96);
    ctx.fill();

    const railGrad = ctx.createLinearGradient(tx, ty, tx + towerW, ty + towerH);
    railGrad.addColorStop(0, pal.spark);
    railGrad.addColorStop(0.5, pal.borderMid);
    railGrad.addColorStop(1, pal.play);
    ctx.strokeStyle = railGrad;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const innerPadY = 8;
    const innerPadX = 10;
    const rowH = (towerH - innerPadY * 2) / floorCount;

    for (let i = 0; i < floors.length; i += 1) {
      const floor = floors[floors.length - 1 - i];
      if (!floor) continue;
      const ry = ty + innerPadY + i * rowH;
      if (i > 0) {
        ctx.strokeStyle = rgba(pal.stackDark, 0.35);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx + 4, ry);
        ctx.lineTo(tx + towerW - 4, ry);
        ctx.stroke();
      }
      if (floor.perfect) {
        ctx.fillStyle = pal.ok;
        ctx.shadowColor = rgba(pal.ok, 0.75);
        ctx.shadowBlur = 7;
        ctx.fillRect(tx - 2.5, ry + 2.5, 3, Math.max(4, rowH - 5));
        ctx.fillRect(tx + towerW - 0.5, ry + 2.5, 3, Math.max(4, rowH - 5));
        ctx.shadowBlur = 0;
      }

      const count = floor.windowsLit.length;
      const winGap = count > 10 ? 3 : 4.5;
      const maxWinW = (towerW - innerPadX * 2 - winGap * (count - 1)) / Math.max(1, count);
      const winW = Math.min(18, Math.max(4.5, maxWinW));
      const winH = Math.min(14, Math.max(6, rowH - 6));
      const rowTotalW = count * winW + (count - 1) * winGap;
      const startX = tx + (towerW - rowTotalW) * 0.5;
      const winY = ry + (rowH - winH) * 0.5;

      for (let c = 0; c < count; c += 1) {
        const wx = startX + c * (winW + winGap);
        drawRoundedRect(ctx, wx, winY, winW, winH, 2.5);
        if (floor.windowsLit[c]) {
          ctx.fillStyle = pal.yellow;
          ctx.fill();
        } else {
          ctx.fillStyle = pal.resultDark;
          ctx.fill();
          ctx.strokeStyle = rgba(pal.stackDark, 0.5);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }
}
