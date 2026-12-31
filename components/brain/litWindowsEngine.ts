import { LitWindowsAudio } from '@/components/brain/litWindowsAudio';
import {
  LitWindowsRenderer,
  type FloorPhase,
  type RenderSnapshot,
  type ScreenState,
} from '@/components/brain/litWindowsDraw';
import {
  LIT_WINDOWS_DROP,
  LIT_WINDOWS_FLOORS,
  LIT_WINDOWS_LOWER,
  LIT_WINDOWS_REVEAL,
  LIT_WINDOWS_SHOW,
  challengeOutcome,
  challengeOutcomeCopy,
  computeNextN,
  computeStartingN,
  getDecoyCount,
  hitCell,
  patternForFloor,
  pointerOnCanvas,
  shareText,
  type ChallengeLink,
  type FloorPattern,
  type FloorRecord,
} from '@/lib/brain/lit-windows';
import {
  readLitWindowsSave,
  recordLitWindowsRun,
  writeLitWindowsSave,
  type LitWindowsSave,
} from '@/lib/brain/lit-windows-storage';

const RESULT_PULLBACK_DURATION = 0.85;

export type LitWindowsHud = {
  screen: ScreenState;
  phase: FloorPhase | 'idle' | 'result';
  paused: boolean;
  settingsFromTitle: boolean;
  isPractice: boolean;
  floor: number;
  n: number;
  score: number;
  tapsLeft: number;
  mistakes: number;
  windowsLit: number;
  perfectFloors: number;
  mostAtOnce: number;
  bestScore: number | null;
  lastScore: number | null;
  titleBest: number | null;
  newBest: boolean;
  challengeBeat: number | null;
  challengeCopy: string | null;
  pauseNote: string;
  pill: string;
  pillKind: '' | 'pill-pink' | 'pill-warn' | 'pill-perfect';
  cols: number;
  rows: number;
  yellow: number[];
  pink: number[];
  runActive: boolean;
  landscape: boolean;
  settings: LitWindowsSave['settings'];
  shareFeedback: string;
  startN: number;
  seed: number;
  challengeActive: boolean;
};

export type EngineHooks = {
  onHud: (hud: LitWindowsHud) => void;
  enterImmersive: () => void;
  leaveToPage: () => void;
  setRunActive: (active: boolean) => void;
};

function freshSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) || 1;
}

function phoneLandscape(): boolean {
  return window.innerHeight < 500 && window.innerWidth > window.innerHeight;
}

function keyBlock(target: EventTarget | null): 'typing' | 'control' | null {
  let node: Node | null = target instanceof Node ? target : null;
  while (node) {
    if (node instanceof HTMLElement) {
      if (node.isContentEditable) return 'typing';
      const tag = node.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return 'typing';
      if (tag === 'BUTTON' || tag === 'A') return 'control';
    }
    node = node.parentNode;
  }
  return null;
}

export class LitWindowsEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: LitWindowsRenderer;
  private readonly audio: LitWindowsAudio;
  private saveData: LitWindowsSave;
  private readonly hooks: EngineHooks;
  private challenge: ChallengeLink | null;

  private screen: ScreenState = 'title';
  private phase: FloorPhase | 'idle' | 'result' = 'idle';
  private phaseTimer = 0;
  private phaseDuration = 0;
  private elapsedTime = 0;
  private resultPullback = 0;

  private floorNumber = 0;
  private isPractice = false;
  private currentN = 4;
  private startN = 4;
  private seed = 1;
  private redeal = 0;
  private score = 0;
  private windowsLitTotal = 0;
  private perfectFloors = 0;
  private mostOnPerfectFloor = 0;
  private lastBestBeforeRun: number | null = null;
  private shownPinkTip = false;
  private challengeActive = false;
  private immersive = false;

  private pattern: FloorPattern | null = null;
  private usedSignatures = new Set<string>();
  private tappedCorrect = new Set<number>();
  private tappedWrong = new Set<number>();
  private floorStreak = 0;
  private mistakesOnFloor = 0;
  private tapsUsedOnFloor = 0;
  private currentFloorPerfectReveal = false;
  private completedFloors: FloorRecord[] = [];

  private paused = false;
  private pausedFromShowing = false;
  private settingsModalFromTitle = false;
  private focusedCell = 0;
  private keyboardActive = false;
  private reducedMotion = false;
  private shareFeedback = '';
  private landscape = false;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, hooks: EngineHooks, challenge: ChallengeLink | null) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.challenge = challenge;
    this.saveData = readLitWindowsSave();
    this.renderer = new LitWindowsRenderer(canvas);
    this.audio = new LitWindowsAudio(this.saveData.settings);
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.landscape = phoneLandscape();
    this.bind();
    this.emit();
    this.renderFrame();
    this.startLoop();
  }

  public hud(): LitWindowsHud {
    const tapsLeft = Math.max(0, this.currentN - this.tapsUsedOnFloor);
    const { pill, pillKind } = this.pillCopy(tapsLeft);
    const beat = this.challenge?.beat ?? null;
    return {
      screen: this.screen,
      phase: this.phase,
      paused: this.paused,
      settingsFromTitle: this.settingsModalFromTitle,
      isPractice: this.isPractice,
      floor: this.floorNumber,
      n: this.currentN,
      score: this.score,
      tapsLeft,
      mistakes: this.mistakesOnFloor,
      windowsLit: this.windowsLitTotal,
      perfectFloors: this.perfectFloors,
      mostAtOnce: this.mostOnPerfectFloor,
      bestScore: this.screen === 'gameover' ? this.saveData.bestScore : this.lastBestBeforeRun,
      lastScore:
        this.saveData.runsCompleted > 0
          ? (this.saveData.lastTen[this.saveData.lastTen.length - 1] ?? this.saveData.bestScore)
          : null,
      titleBest: this.saveData.runsCompleted > 0 ? this.saveData.bestScore : null,
      newBest:
        this.lastBestBeforeRun != null && this.score > this.lastBestBeforeRun && this.screen === 'gameover',
      challengeBeat: beat,
      challengeCopy:
        this.screen === 'gameover' && beat != null
          ? challengeOutcomeCopy(challengeOutcome(this.score, beat), beat, this.score)
          : null,
      pauseNote: this.pausedFromShowing
        ? 'Pattern hidden. A fresh pattern will appear when you resume.'
        : '',
      pill,
      pillKind,
      cols: this.pattern?.cols ?? 4,
      rows: this.pattern?.rows ?? 4,
      yellow: this.pattern ? [...this.pattern.yellowIndices] : [],
      pink: this.pattern ? [...this.pattern.pinkIndices] : [],
      runActive: this.screen === 'playing',
      landscape: this.landscape,
      settings: { ...this.saveData.settings },
      shareFeedback: this.shareFeedback,
      startN: this.startN,
      seed: this.seed,
      challengeActive: this.challengeActive,
    };
  }

  public startFromTitle(): void {
    this.audio.unlock();
    this.beginRun(false);
  }

  public playAgain(): void {
    this.audio.unlock();
    this.beginRun(true);
  }

  public restartRun(): void {
    if (this.challengeActive) return;
    this.audio.unlock();
    this.paused = false;
    this.settingsModalFromTitle = false;
    this.beginRun(true);
  }

  public pause(): void {
    if (this.screen !== 'playing' || this.paused || this.phase === 'tip_pink') return;
    this.paused = true;
    this.settingsModalFromTitle = false;
    this.pausedFromShowing = this.phase === 'showing';
    this.audio.setPaused(true);
    this.emit();
    this.renderFrame();
  }

  public resume(): void {
    if (!this.paused) return;
    this.audio.unlock();
    this.paused = false;
    this.audio.setPaused(false);
    if (this.settingsModalFromTitle) {
      this.settingsModalFromTitle = false;
      this.emit();
      this.renderFrame();
      return;
    }
    this.hooks.enterImmersive();
    if (this.pausedFromShowing) {
      this.pausedFromShowing = false;
      this.redeal += 1;
      this.prepareFloorPattern();
      this.enterPhase('showing', LIT_WINDOWS_SHOW);
    }
    this.emit();
    this.renderFrame();
  }

  public leaveRun(): void {
    this.showTitle();
    this.hooks.leaveToPage();
  }

  public showTitleIfFinished(): void {
    if (this.screen !== 'gameover') return;
    this.showTitle();
  }

  public setImmersive(value: boolean): void {
    this.immersive = value;
    this.syncCompactLandscape();
    this.renderFrame();
  }

  public openSettingsFromTitle(): void {
    this.audio.unlock();
    this.settingsModalFromTitle = true;
    this.paused = true;
    this.pausedFromShowing = false;
    this.emit();
  }

  public dismissPinkTip(): void {
    if (this.phase !== 'tip_pink') return;
    this.audio.unlock();
    this.enterPhase('lowering', LIT_WINDOWS_LOWER);
    this.emit();
  }

  public toggleSetting(key: 'sound' | 'music' | 'vibration'): void {
    this.audio.unlock();
    this.saveData = {
      ...this.saveData,
      settings: { ...this.saveData.settings, [key]: !this.saveData.settings[key] },
    };
    this.audio.applySettings(this.saveData.settings);
    writeLitWindowsSave(this.saveData);
    this.emit();
  }

  public async shareChallenge(share: (input: { title: string; url: string; text: string }) => Promise<string>): Promise<void> {
    this.audio.unlock();
    const url = `${window.location.origin}/originals/lit-windows/?seed=${this.seed}&n=${this.startN}&beat=${this.score}`;
    const text = shareText({
      score: this.score,
      windowsLitTotal: this.windowsLitTotal,
      perfectFloors: this.perfectFloors,
      mostOnPerfectFloor: this.mostOnPerfectFloor,
      floors: this.completedFloors,
    });
    const outcome = await share({ title: 'Lit Windows', url, text });
    this.shareFeedback =
      outcome === 'copied' ? 'Link copied' : outcome === 'shared' ? 'Challenge sent' : outcome === 'cancelled' ? '' : 'Could not copy the link. Try again.';
    this.emit();
  }

  public onPointer(ev: PointerEvent): void {
    this.audio.unlock();
    this.keyboardActive = false;
    if (this.screen !== 'playing' || this.paused || this.phase !== 'input' || !this.pattern) return;
    this.renderer.syncLayoutSize();
    const rect = this.canvas.getBoundingClientRect();
    const view = this.renderer.getViewport();
    const point = pointerOnCanvas(ev.clientX, ev.clientY, rect, view.width, view.height);
    const layout = this.renderer.computeBoardLayout(this.pattern.cols, this.pattern.rows);
    const index = hitCell(layout, point.x, point.y);
    if (index >= 0) this.tapCell(index);
  }

  public onKey(ev: KeyboardEvent): void {
    const key = ev.key;
    const blocked = keyBlock(ev.target);
    const pauseKey = key === 'p' || key === 'P' || key === 'Escape';
    if (blocked === 'typing') return;
    if (blocked === 'control' && !pauseKey) return;

    if (pauseKey) {
      if (this.screen === 'playing' && this.phase !== 'tip_pink') {
        ev.preventDefault();
        if (!this.paused) this.pause();
        return;
      }
      if (this.paused && this.settingsModalFromTitle) {
        ev.preventDefault();
        this.resume();
        return;
      }
    }

    if (this.screen !== 'playing' || this.paused || this.phase !== 'input' || !this.pattern) return;

    const { cols, rows } = this.pattern;
    const r = Math.floor(this.focusedCell / cols);
    const c = this.focusedCell % cols;

    if (key === 'ArrowRight') {
      ev.preventDefault();
      this.keyboardActive = true;
      this.focusedCell = r * cols + ((c + 1) % cols);
      this.renderFrame();
    } else if (key === 'ArrowLeft') {
      ev.preventDefault();
      this.keyboardActive = true;
      this.focusedCell = r * cols + ((c - 1 + cols) % cols);
      this.renderFrame();
    } else if (key === 'ArrowDown') {
      ev.preventDefault();
      this.keyboardActive = true;
      this.focusedCell = ((r + 1) % rows) * cols + c;
      this.renderFrame();
    } else if (key === 'ArrowUp') {
      ev.preventDefault();
      this.keyboardActive = true;
      this.focusedCell = ((r - 1 + rows) % rows) * cols + c;
      this.renderFrame();
    } else if (key === 'Enter' || key === ' ') {
      ev.preventDefault();
      this.audio.unlock();
      this.keyboardActive = true;
      this.tapCell(this.focusedCell);
    }
  }

  public handleResize(): void {
    const nextLandscape = phoneLandscape();
    this.renderer.resize();
    this.syncCompactLandscape();
    if (nextLandscape && !this.landscape && this.screen === 'playing') {
      this.landscape = true;
      this.pause();
    } else if (!nextLandscape && this.landscape) {
      this.landscape = false;
      this.emit();
    }
    this.renderFrame();
  }

  public handleHidden(): void {
    if (document.hidden && this.screen === 'playing') this.pause();
  }

  public handleBlur(): void {
    if (this.screen === 'playing') this.pause();
  }

  public handleFullscreenExit(): void {
    if (this.screen === 'playing' && !this.paused) this.pause();
  }

  public dispose(): void {
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.rafId = null;
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyBound);
    window.removeEventListener('blur', this.handleBlurBound);
    document.removeEventListener('visibilitychange', this.handleHiddenBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.audio.dispose();
  }

  private handleResizeBound = (): void => this.handleResize();
  private handleKeyBound = (ev: KeyboardEvent): void => this.onKey(ev);
  private handleBlurBound = (): void => this.handleBlur();
  private handleHiddenBound = (): void => this.handleHidden();
  private handlePointerBound = (ev: PointerEvent): void => this.onPointer(ev);

  private bind(): void {
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyBound);
    window.addEventListener('blur', this.handleBlurBound);
    document.addEventListener('visibilitychange', this.handleHiddenBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerBound);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas);
    }
  }

  private beginRun(forceNormal: boolean): void {
    if (forceNormal) {
      this.challenge = null;
      this.challengeActive = false;
      if (window.location.search) {
        window.history.replaceState(null, '', '/originals/lit-windows/');
      }
      this.seed = freshSeed();
    } else if (this.challenge) {
      this.challengeActive = true;
      this.seed = this.challenge.seed;
    } else {
      this.challengeActive = false;
      this.seed = freshSeed();
    }

    this.screen = 'playing';
    this.paused = false;
    this.pausedFromShowing = false;
    this.settingsModalFromTitle = false;
    this.audio.setPaused(false);
    this.score = 0;
    this.windowsLitTotal = 0;
    this.perfectFloors = 0;
    this.mostOnPerfectFloor = 0;
    this.completedFloors = [];
    this.usedSignatures.clear();
    this.shownPinkTip = false;
    this.resultPullback = 0;
    this.shareFeedback = '';
    this.lastBestBeforeRun = this.saveData.runsCompleted > 0 ? this.saveData.bestScore : null;
    this.hooks.enterImmersive();
    this.immersive = true;
    this.syncCompactLandscape();
    this.hooks.setRunActive(true);

    if (!this.saveData.practiceDone) {
      this.isPractice = true;
      this.floorNumber = 0;
      this.currentN = 3;
      this.startN = this.challengeActive && this.challenge ? this.challenge.n : 4;
      this.redeal = 0;
      this.beginFloor();
    } else {
      this.isPractice = false;
      this.floorNumber = 1;
      this.startN =
        this.challengeActive && this.challenge
          ? this.challenge.n
          : computeStartingN(this.saveData.runsCompleted, this.saveData.lastRunFinalN);
      this.currentN = this.startN;
      this.redeal = 0;
      this.beginFloor();
    }
    if (phoneLandscape()) {
      this.landscape = true;
      this.pause();
    }
    this.emit();
  }

  private beginFloor(): void {
    this.redeal = 0;
    if (!this.isPractice && this.floorNumber === 5 && !this.shownPinkTip) {
      this.shownPinkTip = true;
      this.phase = 'tip_pink';
      this.phaseTimer = 0;
      this.phaseDuration = 0;
      this.prepareFloorPattern();
      this.emit();
      return;
    }
    this.prepareFloorPattern();
    this.enterPhase('lowering', LIT_WINDOWS_LOWER);
    this.emit();
  }

  private prepareFloorPattern(): void {
    const decoyCount = getDecoyCount(this.floorNumber, this.isPractice);
    this.pattern = patternForFloor({
      seed: this.seed,
      floor: this.isPractice ? 0 : this.floorNumber,
      n: this.currentN,
      redeal: this.redeal,
      decoyCount,
      usedSignatures: this.usedSignatures,
    });
    this.tappedCorrect.clear();
    this.tappedWrong.clear();
    this.floorStreak = 0;
    this.mistakesOnFloor = 0;
    this.tapsUsedOnFloor = 0;
    this.currentFloorPerfectReveal = false;
    this.focusedCell = 0;
  }

  private enterPhase(next: FloorPhase, duration: number): void {
    this.phase = next;
    this.phaseTimer = 0;
    this.phaseDuration = duration;
  }

  private tapCell(index: number): boolean {
    if (this.screen !== 'playing' || this.paused || this.phase !== 'input' || !this.pattern) return false;
    const totalCells = this.pattern.cols * this.pattern.rows;
    if (index < 0 || index >= totalCells) return false;
    if (this.tappedCorrect.has(index) || this.tappedWrong.has(index)) return false;

    this.tapsUsedOnFloor += 1;
    const isYellow = this.pattern.yellowIndices.includes(index);
    if (isYellow) {
      this.tappedCorrect.add(index);
      this.floorStreak += 1;
      if (!this.isPractice) {
        this.score += 100;
        this.windowsLitTotal += 1;
      }
      this.audio.playCorrectClick(this.floorStreak);
    } else {
      this.tappedWrong.add(index);
      this.mistakesOnFloor += 1;
      this.floorStreak = 0;
      this.audio.playWrongBuzz();
      this.audio.vibrate(28);
    }

    if (this.tapsUsedOnFloor >= this.currentN) this.finishFloorInput();
    this.emit();
    this.renderFrame();
    return true;
  }

  private finishFloorInput(): void {
    const perfect = this.mistakesOnFloor === 0;
    this.currentFloorPerfectReveal = perfect;
    if (!this.isPractice && perfect) {
      this.score += 50 * this.currentN;
      this.perfectFloors += 1;
      this.mostOnPerfectFloor = Math.max(this.mostOnPerfectFloor, this.currentN);
      this.audio.playPerfectChime();
    }
    this.enterPhase('reveal', LIT_WINDOWS_REVEAL);
  }

  private commitCompletedFloor(): void {
    if (!this.pattern) return;
    if (this.isPractice) {
      this.saveData = { ...this.saveData, practiceDone: true };
      writeLitWindowsSave(this.saveData);
      return;
    }
    const windowsLit = this.pattern.yellowIndices.map((idx) => this.tappedCorrect.has(idx));
    this.completedFloors.push({
      floorNumber: this.floorNumber,
      n: this.currentN,
      correctCount: this.tappedCorrect.size,
      mistakes: this.mistakesOnFloor,
      perfect: this.mistakesOnFloor === 0,
      windowsLit,
    });
  }

  private advanceAfterDrop(): void {
    this.commitCompletedFloor();
    if (this.isPractice) {
      this.isPractice = false;
      this.floorNumber = 1;
      this.currentN = this.startN;
      this.beginFloor();
      return;
    }
    if (this.floorNumber >= LIT_WINDOWS_FLOORS) {
      this.finishRun();
      return;
    }
    this.currentN = computeNextN(this.currentN, this.mistakesOnFloor);
    this.floorNumber += 1;
    this.beginFloor();
  }

  private finishRun(): void {
    this.screen = 'gameover';
    this.phase = 'result';
    this.resultPullback = this.reducedMotion ? 1 : 0;
    const finalN = computeNextN(this.currentN, this.mistakesOnFloor);
    this.saveData = recordLitWindowsRun(this.saveData, {
      score: this.score,
      finalN,
      challenge: this.challengeActive,
    });
    writeLitWindowsSave(this.saveData);
    this.hooks.setRunActive(false);
    this.emit();
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (this.lastFrameMs === 0) this.lastFrameMs = nowMs;
      const dt = Math.min(0.1, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;
      this.step(dt);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private step(dtSeconds: number): void {
    const dt = Math.max(0, Math.min(dtSeconds, 0.25));
    this.elapsedTime += dt;

    if (this.screen === 'gameover') {
      if (this.resultPullback < 1) {
        this.resultPullback = Math.min(1, this.resultPullback + dt / RESULT_PULLBACK_DURATION);
      }
      this.renderFrame();
      return;
    }

    if (this.screen !== 'playing' || this.paused) {
      this.renderFrame();
      return;
    }

    if (this.phaseDuration > 0) {
      this.phaseTimer += dt;
      if (this.phaseTimer >= this.phaseDuration) {
        if (this.phase === 'lowering') this.enterPhase('showing', LIT_WINDOWS_SHOW);
        else if (this.phase === 'showing') this.enterPhase('input', 0);
        else if (this.phase === 'reveal') {
          this.audio.playFloorLand();
          this.audio.vibrate(18);
          this.enterPhase('dropping', LIT_WINDOWS_DROP);
        } else if (this.phase === 'dropping') this.advanceAfterDrop();
        this.emit();
      }
    }
    this.renderFrame();
  }

  private pillCopy(tapsLeft: number): { pill: string; pillKind: LitWindowsHud['pillKind'] } {
    if (this.screen !== 'playing' || this.phase === 'tip_pink') return { pill: '', pillKind: '' };
    if (this.isPractice) {
      if (this.phase === 'lowering' || this.phase === 'showing') {
        return { pill: 'Practice floor — watch the 3 yellow windows', pillKind: '' };
      }
      if (this.phase === 'input') {
        if (this.mistakesOnFloor > 0) {
          return {
            pill: `Keep going, ${tapsLeft} ${tapsLeft === 1 ? 'tap' : 'taps'} left`,
            pillKind: 'pill-warn',
          };
        }
        return { pill: `Practice — tap the ${this.currentN} lit windows`, pillKind: '' };
      }
      if (this.phase === 'reveal' || this.phase === 'dropping') {
        return { pill: 'Nice — floor 1 is up next', pillKind: 'pill-perfect' };
      }
    } else if (this.phase === 'input' && this.mistakesOnFloor > 0) {
      return {
        pill: `Keep going, ${tapsLeft} ${tapsLeft === 1 ? 'tap' : 'taps'} left`,
        pillKind: 'pill-warn',
      };
    } else if (this.phase === 'reveal' && this.currentFloorPerfectReveal) {
      return { pill: `Perfect floor  +${(50 * this.currentN).toLocaleString('en-US')}`, pillKind: 'pill-perfect' };
    } else if (this.floorNumber >= 5) {
      return { pill: 'Remember yellow only', pillKind: 'pill-pink' };
    }
    return { pill: '', pillKind: '' };
  }

  private computeDawnProgress(): number {
    if (this.screen === 'title') return 0;
    if (this.screen === 'gameover') return 1;
    if (this.isPractice) return 0;
    return Math.max(0, Math.min(1, (this.floorNumber - 1) / (LIT_WINDOWS_FLOORS - 1)));
  }

  private showTitle(): void {
    this.paused = false;
    this.pausedFromShowing = false;
    this.settingsModalFromTitle = false;
    this.screen = 'title';
    this.phase = 'idle';
    this.pattern = null;
    this.immersive = false;
    this.audio.setPaused(false);
    this.syncCompactLandscape();
    this.hooks.setRunActive(false);
    this.emit();
    this.renderFrame();
  }

  private syncCompactLandscape(): void {
    this.renderer.setCompactLandscape(this.immersive && phoneLandscape());
  }

  private renderFrame(): void {
    const phaseProgress =
      this.phaseDuration > 0 ? Math.max(0, Math.min(1, this.phaseTimer / this.phaseDuration)) : 0;
    const snap: RenderSnapshot = {
      screen: this.screen,
      phase: this.phase,
      phaseProgress,
      dawnProgress: this.computeDawnProgress(),
      elapsedTime: this.elapsedTime,
      reducedMotion: this.reducedMotion,
      paused: this.paused,
      hidePatternForPause: this.pausedFromShowing,
      pattern: this.pattern,
      tappedCorrect: this.tappedCorrect,
      tappedWrong: this.tappedWrong,
      focusedCell: this.focusedCell,
      keyboardActive: this.keyboardActive,
      completedFloors: this.completedFloors,
      resultPullback: this.resultPullback,
      currentFloorPerfectReveal: this.currentFloorPerfectReveal,
    };
    this.renderer.render(snap);
  }

  private emit(): void {
    this.hooks.onHud(this.hud());
  }
}
