'use client';

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useGameShell } from '@/components/brain/GameShell';
import { LitWindowsEngine, type LitWindowsHud } from '@/components/brain/litWindowsEngine';
import type { ChallengeLink } from '@/lib/brain/lit-windows';
import { shareOrCopy } from '@/lib/share';

const EMPTY_HUD: LitWindowsHud = {
  screen: 'title',
  phase: 'idle',
  paused: false,
  settingsFromTitle: false,
  isPractice: false,
  floor: 0,
  n: 4,
  score: 0,
  tapsLeft: 0,
  mistakes: 0,
  windowsLit: 0,
  perfectFloors: 0,
  mostAtOnce: 0,
  bestScore: null,
  lastScore: null,
  titleBest: null,
  newBest: false,
  challengeBeat: null,
  challengeCopy: null,
  pauseNote: '',
  pill: '',
  pillKind: '',
  cols: 4,
  rows: 4,
  yellow: [],
  pink: [],
  runActive: false,
  landscape: false,
  settings: { sound: true, music: true, vibration: true },
  shareFeedback: '',
  startN: 4,
  seed: 0,
  challengeActive: false,
};

export function LitWindowsGame({ challenge }: { challenge: ChallengeLink | null }) {
  const { enterImmersive, leaveToPage, setRunActive, register, immersive } = useGameShell();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const engineRef = useRef<LitWindowsEngine | null>(null);
  const [hud, setHud] = useState<LitWindowsHud>(EMPTY_HUD);
  const [link, setLink] = useState(challenge);
  const coarse = useSyncExternalStore(
    (onStoreChange) => {
      const media = window.matchMedia('(pointer: coarse)');
      media.addEventListener('change', onStoreChange);
      return () => media.removeEventListener('change', onStoreChange);
    },
    () => window.matchMedia('(pointer: coarse)').matches,
    () => false,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new LitWindowsEngine(
      canvas,
      {
        onHud: setHud,
        enterImmersive,
        leaveToPage,
        setRunActive,
      },
      challenge,
    );
    engineRef.current = engine;
    register({
      pause: () => engine.pause(),
      resume: () => engine.resume(),
      interruptShow: () => {},
      promptKind: () => (engine.hud().phase === 'showing' ? 'show' : 'input'),
    });
    setRunActive(false);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [challenge, enterImmersive, leaveToPage, register, setRunActive]);

  useEffect(() => {
    function onFullscreen() {
      if (!document.fullscreenElement) engineRef.current?.handleFullscreenExit();
    }
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  useEffect(() => {
    engineRef.current?.setImmersive(immersive);
    if (!immersive) engineRef.current?.showTitleIfFinished();
  }, [immersive]);

  useEffect(() => {
    if (hud.phase === 'tip_pink') continueRef.current?.focus();
  }, [hud.phase]);

  useLayoutEffect(() => {
    if (hud.screen === 'playing' && !hud.paused && hud.phase !== 'tip_pink') {
      canvasRef.current?.focus({ preventScroll: true });
    }
  }, [hud.screen, hud.paused, hud.phase]);

  const live =
    hud.screen === 'gameover'
      ? `Run finished. Score ${hud.score}. ${hud.windowsLit} windows lit.`
      : hud.screen === 'playing'
        ? `${hud.isPractice ? 'Practice' : `Floor ${hud.floor}`}. ${hud.tapsLeft} taps left.`
        : '';

  return (
    <div
      className="lw-stage"
      data-lw-board=""
      data-lw-screen={hud.screen}
      data-lw-phase={hud.phase}
      data-lw-floor={hud.floor}
      data-lw-n={hud.n}
      data-lw-cols={hud.cols}
      data-lw-yellow={hud.yellow.join(',')}
      data-lw-paused={hud.paused ? 'true' : 'false'}
      data-lw-seed={hud.seed}
      data-lw-start-n={hud.startN}
    >
      <canvas
        ref={canvasRef}
        className="lw-canvas"
        tabIndex={0}
        aria-label="Lit Windows game board"
      />
      <div className="sr-only" aria-live="polite">
        {live}
      </div>

      {hud.screen === 'playing' ? (
        <header className="lw-hud" aria-label="Game status">
          <div className="lw-hud-inner">
            <button
              type="button"
              className="lw-icon-btn"
              aria-label="Pause game"
              onClick={() => engineRef.current?.pause()}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
                <rect x="3" y="2.5" width="4" height="13" rx="1.5" />
                <rect x="11" y="2.5" width="4" height="13" rx="1.5" />
              </svg>
            </button>
            <div className="lw-hud-stats">
              <div className="lw-hud-stat">
                <span className="lw-hud-label">Floor</span>
                <span className="lw-hud-value">{hud.isPractice ? 'Practice' : `${hud.floor}/12`}</span>
              </div>
              <div className="lw-hud-stat">
                <span className="lw-hud-label">Windows</span>
                <span className="lw-hud-value">{hud.n}</span>
              </div>
              <div className="lw-hud-stat">
                <span className="lw-hud-label">Score</span>
                <span className="lw-hud-value">{hud.score.toLocaleString('en-US')}</span>
              </div>
            </div>
          </div>
        </header>
      ) : null}

      {hud.pill ? (
        <div className="lw-pill-wrap">
          <div className={`lw-pill ${hud.pillKind === 'pill-pink' ? 'lw-pill-pink' : ''} ${hud.pillKind === 'pill-warn' ? 'lw-pill-warn' : ''} ${hud.pillKind === 'pill-perfect' ? 'lw-pill-perfect' : ''}`}>
            {hud.pill}
          </div>
        </div>
      ) : null}

      {hud.screen === 'title' ? (
        <section className="lw-overlay lw-title" aria-label="Lit Windows title screen">
          <div className="lw-title-top">
            <button
              type="button"
              className="lw-icon-btn"
              aria-label="Audio and vibration settings"
              onClick={() => engineRef.current?.openSettingsFromTitle()}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            </button>
          </div>
          <div className="lw-title-hero">
            <h2 className="lw-title-heading">Lit Windows</h2>
            <p className="lw-title-sub">12 floors. Watch the pattern, then light them back.</p>
            {hud.lastScore != null && hud.titleBest != null ? (
              <>
                <p className="lw-title-sub">Last score: {hud.lastScore.toLocaleString('en-US')}</p>
                <p className="lw-title-sub">Best score: {hud.titleBest.toLocaleString('en-US')}</p>
              </>
            ) : null}
            {link ? <p className="lw-title-sub">Score to beat: {link.beat.toLocaleString('en-US')}</p> : null}
          </div>
          <div className="lw-title-actions">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => engineRef.current?.startFromTitle()}>
              Start
            </button>
            <div className="lw-hint">{coarse ? 'Tap the lit windows' : 'Click or use Arrow keys + Enter'}</div>
          </div>
        </section>
      ) : null}

      {hud.screen === 'playing' && hud.phase === 'tip_pink' ? (
        <section className="lw-overlay lw-modal" role="dialog" aria-modal="true" aria-labelledby="lw-tip-title">
          <div className="lw-modal-card">
            <h2 id="lw-tip-title" className="lw-modal-title">
              Pink is a trick. Ignore it.
            </h2>
            <p className="lw-modal-body">
              Starting on floor 5, pink windows with blinds appear alongside yellow ones. Only tap the yellow positions.
            </p>
            <div className="lw-tip-legend" aria-hidden="true">
              <div className="lw-swatch-item">
                <div className="lw-swatch lw-swatch-yellow" />
                <span>Tap yellow</span>
              </div>
              <div className="lw-swatch-item">
                <div className="lw-swatch lw-swatch-pink" />
                <span>Ignore pink</span>
              </div>
            </div>
            <button
              ref={continueRef}
              type="button"
              className="lw-btn lw-btn-primary"
              onClick={() => engineRef.current?.dismissPinkTip()}
            >
              Continue
            </button>
          </div>
        </section>
      ) : null}

      {hud.paused ? (
        <section className="lw-overlay lw-modal" role="dialog" aria-modal="true" aria-labelledby="lw-pause-title">
          <div className="lw-modal-card">
            <h2 id="lw-pause-title" className="lw-modal-title">
              {hud.settingsFromTitle ? 'Settings' : 'Paused'}
            </h2>
            {hud.pauseNote ? <p className="lw-modal-body">{hud.pauseNote}</p> : null}
            <div className="lw-settings">
              {(['sound', 'music', 'vibration'] as const).map((key) => (
                <div className="lw-setting-row" key={key}>
                  <span>{key === 'sound' ? 'Sound' : key === 'music' ? 'Music' : 'Vibration'}</span>
                  <button
                    type="button"
                    className="lw-toggle"
                    aria-pressed={hud.settings[key]}
                    onClick={() => engineRef.current?.toggleSetting(key)}
                  >
                    {hud.settings[key] ? 'On' : 'Off'}
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => engineRef.current?.resume()}>
              {hud.settingsFromTitle ? 'Done' : 'Resume'}
            </button>
            {!hud.settingsFromTitle && !hud.challengeActive ? (
              <button type="button" className="lw-btn lw-btn-secondary" onClick={() => engineRef.current?.restartRun()}>
                Restart run
              </button>
            ) : null}
            {!hud.settingsFromTitle ? (
              <button type="button" className="lw-btn lw-btn-secondary" onClick={() => engineRef.current?.leaveRun()}>
                Leave
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {hud.screen === 'gameover' ? (
        <section className="lw-overlay lw-result" aria-label="Run results">
          <div className="lw-result-header">
            <div className="lw-result-kicker">Your tower tonight</div>
            <div className="lw-result-score">{hud.score.toLocaleString('en-US')}</div>
            <div className="lw-result-sub">{hud.windowsLit} windows lit</div>
            {hud.challengeCopy ? <div className="lw-result-sub">{hud.challengeCopy}</div> : null}
            {hud.newBest ? <div className="lw-result-sub">New best</div> : null}
          </div>
          <div className="lw-result-footer">
            <div className="lw-stat-grid">
              <div className="lw-stat-card">
                <span className="lw-stat-num">{hud.mostAtOnce}</span>
                <span className="lw-stat-label">most at once</span>
              </div>
              <div className="lw-stat-card">
                <span className="lw-stat-num">{hud.perfectFloors} of 12</span>
                <span className="lw-stat-label">perfect floors</span>
              </div>
              <div className="lw-stat-card">
                <span className="lw-stat-num">
                  {(hud.bestScore ?? hud.score).toLocaleString('en-US')}
                </span>
                <span className="lw-stat-label">best score</span>
              </div>
            </div>
            <button
              type="button"
              className="lw-btn lw-btn-primary"
              onClick={() => {
                setLink(null);
                engineRef.current?.playAgain();
              }}
            >
              Play again
            </button>
            <button
              type="button"
              className="lw-btn lw-btn-secondary"
              onClick={() =>
                void engineRef.current?.shareChallenge((input) => shareOrCopy(input))
              }
            >
              Challenge a friend
            </button>
            <div className="lw-share-feedback" role="status">
              {hud.shareFeedback}
            </div>
          </div>
        </section>
      ) : null}

      {hud.landscape && hud.screen === 'playing' ? (
        <div className="lw-rotate">Turn your phone upright</div>
      ) : null}
    </div>
  );
}
