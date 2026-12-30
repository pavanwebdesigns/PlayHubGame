# Night Lane — final rules

This file replaces every earlier Night Lane rule given in chat.

- Slug `night-lane`, content `status: draft`, branch `feat/brain-originals`.
- `night-lane-concept.png` is the quality target. `night-lane-concept.html` holds its SVG art, which may be reused.
- Keep these three files in `docs/design/night-lane/`. Don't ship them in `public/` or the build.

## Core loop
Two overlapping jobs: remember a flashed warning while dodging traffic you can see.

- 60 s, 3 lanes, car seen from behind, road with gentle curves and hills. Countdown, then accelerate from 0.
- About one event per second at full speed; 1.4 s apart at the start.
- **Warning:** a neon panel flashes in the sky at a varying position. It shows 3 lanes and marks ONE blocked lane, then vanishes. The hazard becomes visible about 500 ms later, too late for most players to rely on.
- **Traffic:** between a warning and its hazard, a visible car often needs dodging.
- **Hazards:** barrier (crash); wet patch (slows); drone crossing from the side into the marked lane (crash; its icon shows the side it enters from). Barrier from the start, wet patch at 15 s, drone at 30 s.
- About 60% of warnings mark the player's current lane, so standing still loses.
- Every sequence must be survivable.

## Speed is the health bar
- Show km/h, climbing slowly with clean driving.
- Crash: drop to ~10 km/h, short shake and sparks, back to ~85% within 2 s. Wet patch: lose ~30%. Never game over.
- Clean streaks of 10: small speed boost and a cyan pulse.

## Adaptive warning time (our signature)
- Starts at 450 ms. Only warnings that marked the player's lane count: avoided ×0.93, hit ×1.25. Clamp 120–700 ms. Use real frame timestamps.
- "Sign speed" = median of the last 8 counted warnings.

## Result (concept layout, with these numbers)
- Big number: average km/h. Stats: sign speed (ms), hazards avoided, longest streak.
- Last-10 chart (higher is better), new-best badge, Play again.
- Share: "142 km/h, reading signs at 210 ms. Beat me?"

The concept picture shows ms as the big number and an older overhead-gantry sign. Follow this file where they differ; keep the picture's style.

## Feel
- Input reacts on the next frame. Lane move ~140 ms. Inputs during a move are queued (max 1). Buttons, swipe, arrow keys, A/D.
- Car leans into turns, brake lights on hits, streaks grow with speed. Sound off by default.
- First-time practice: 5 slow events with short hints, skippable.

## Full screen
- Tapping Play enters full screen at once, with no site header, footer, menus or ads visible. Leaving returns to the same page and scroll position.
- Use the Fullscreen API on the game container where it exists. On iPhone Safari, use a fixed overlay at `100dvh` with safe-area insets. Reuse the immersive logic from the existing game player instead of writing a second one.
- Browser Back, Esc and the on-screen exit button all leave full screen. During a run, pause first and ask "Leave this run?".
- Desktop: the scene fills the whole window at any aspect ratio. Show more city at the sides; never stretch or letterbox. HUD and controls stay within a centered 1100 px area.
- Phones: portrait first, landscape supported. Rotating pauses the run, re-lays out and continues.
- Keep the screen awake during a run (Wake Lock where supported). Block pull-to-refresh, double-tap zoom and text selection inside the game only.
- Intro, countdown, play and result are all one full-screen flow, so Play again never drops back to the page.
- Build this in GameShell so every later game gets it.

## Build
- Canvas 2D, no game engine. Pure seeded logic in `lib/brain/night-lane.ts`, separate from rendering. Fixed timestep, DPR ≤ 2.
- 60 fps on a mid-range Android. Game JS ≤ 30 KB gzip, loaded on this page only.
- HUD and buttons are real HTML.
- Reduced motion: no shake, streaks or hills. Meaning is never carried by color alone.
- Pause on a hidden tab. If a warning was flashing, replace it on Continue.
- All tuning numbers live in one config object.
- Original name, art, symbols, text and sounds only. No brain, memory or health claims.

## Tests
- Perfect bot: zero hits over 1,000 seeds.
- Stand-still bot scores far below the perfect bot.
- Warning-time staircase, pause, axe.

## Stage 1
Playable with final art at 390 and 1440. Deploy to preview, send screenshots, a 30 s recording and fps. Then stop for review.
