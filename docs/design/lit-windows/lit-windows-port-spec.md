# Lit Windows: port spec

A working prototype is in `docs/design/lit-windows/source/`. Port it, do not redesign it.
Look, timing, sounds and rules stay as they are, except for the changes below.
`lit-windows-concept.png` is background only. Where it differs, the source wins.

## Keep exactly
- 12 floors. Pattern visible 2.0 s. Missed windows outlined 0.7 s. Then 1.2 s to the next pattern.
- N rule: 0 mistakes +1, 1 mistake same, 2 or more -1. Min 3, max 16.
- Grids, decoys (2 on floors 5-8, 3 on floors 9-12), score 100 per window plus 50 x N for a perfect floor.
- Drawing code, sky from night to dawn, tower, sound design.

## Change

1. **Location.** Logic in `lib/brain/lit-windows.ts`, pure, no DOM. Drawing in `components/brain/litWindowsDraw.ts`.
   Component `components/brain/LitWindowsGame.tsx`, lazy loaded through a slot like the other originals.
   Home page JS must not grow.
2. **Remove `@pillowfort/web-kit`.** `audio.ts`: replace `createAudio` with a small Web Audio wrapper
   (one AudioContext, an sfx gain, a music gain). `storage.ts`: use `localStorage` in try/catch.
   Do not copy `dist/`, and add no game engine.
3. **Seeds.** Replace `Math.random` in pattern generation with `rngFor('lit-windows', seed, round)`.
   The pattern must depend only on seed, floor, N and how many times that floor was re-dealt after a pause.
4. **Screens.** The game keeps its own title, pause, tip and result screens. Add an `ownScreens` option to
   `GameShell`: with it on, the shell provides only full screen, back button, leave question and wake lock.
   No shell intro, countdown or second pause screen. Night Lane will use the same option later.
5. **Challenge link.** "Challenge a friend" uses `shareOrCopy` with
   `/originals/lit-windows/?seed=<seed>&n=<start N>&beat=<score>`.
   Opening it plays the same seed and start N, and shows "Score to beat: X" on the title and result screens.
   A challenge player who has not done practice still gets it first. Validate all three values: whole numbers,
   n 3-16, beat 0-60000. Ignore the link if any is wrong. The canonical URL has no query.
   Keep the emoji tower in the shared text.
6. **Auto pause** when the tab or app is hidden, the window loses focus, or the phone rotates during a floor.
   If the pattern was visible, resume deals a new pattern with the same N. Music stops while paused.
7. **Tap size.** Windows are at least 44 px on phones in portrait from 360x640 up. Today a 375x553 view gives
   36 px on the 5x6 grid. Reduce the space reserved for the tower below first.
   In phone landscape show "Turn your phone upright" and pause.
8. **Result labels.** "your last best" becomes "best score", because it shows a score. Show "New best" only when
   an earlier completed run exists and was beaten.
9. **Next start.** Apply the N rule to floor 12 before saving the final N. Next run starts at that N minus 2, min 4.
   A challenge run may set a new best score but does not change the next start N.
10. **Font.** Use the site's Anek fonts. Do not ship Chakra Petch.
11. **Storage key** `ph:brain:lit-windows:v1`: practice done, final N, best score, runs, last 10 scores,
    and the three sound switches.
12. **Accessibility.** Arrow keys plus Enter still work, and P pauses. Announce floor, taps left and result in a
    polite live region. Respect reduced motion.
13. **Page.** Register in `config/originals.ts`. Add `content/originals/lit-windows.mdx` with `status: draft`.
    Say "memory practice". Never claim it improves the brain, memory or health.

## Tests
- Unit: 0, 1 and 2+ mistakes; min and max N; grids; decoy counts; same seed gives the same patterns;
  no repeated pattern in a run; no full row or column.
- Known run: start N 4, one mistake on floor 3, two on floor 7, the rest perfect.
  Expect score 13,200, 92 windows lit, 10 perfect floors, 12 most at once.
- E2E: full run by keyboard, pause while the pattern is visible, challenge link, bad challenge link.
- Screenshots at 360x640, 375x553, 390x844 and 1440x900: title, floor 6 pattern, floor 12 pattern, result.

## Do not
- Do not commit `docs/design/lit-windows/source/`. It is reference only.
- Do not touch Night Lane or Number Memory. Do not publish the page. Do not merge to main.
