# QA checklist — Phase 4 (`feat/seo-content` → `rebuild/next`)

Filled after the local `out/` build and the preview deploy of `0808b4b`. ✅ means it was actually checked. ➖ means it does not apply. ❌ means it was not checked, or it failed.

## Build & code
- [x] `npm test` (57 tests), `npm run lint`, and `npm run build` pass locally. The Next build's TypeScript step passed. Preview workflow `37105268720` succeeded.
- [x] Home JS gzip is 137,047 bytes. The ceiling is 138,240. The growth limit was not applied, because this went to `rebuild/next` directly.
- [x] No new runtime dependency. Cover measurement uses the image header already parsed in the repo.
- [x] No secrets, `.env`, `out/`, or `data/` are committed. Generated `public/sitemap*.xml` files are gitignored.
- [x] `sid=LC991` is still on embed URLs. `ads.txt` was not edited.

## SEO
- [x] `node scripts/audit-seo.mjs`: `audited=45 pages=2360 sitemap=7 warnings=39 errors=0`. Every real page has a canonical. Indexable self-canonical titles and descriptions are unique. Every sitemap URL is in `out/`, indexable, and not paginated. No orphan indexable pages. Next's not-found document is skipped because it is already `noindex`.
- [x] The 39 warnings are `/new/` and its page URLs. Those descriptions are shorter than 140 characters. Listing files are warnings. Game files outside 140–160 would fail the build.
- [x] Sitemap index points at `sitemap-pages.xml`, `sitemap-categories.xml`, and `sitemap-games.xml` with no trailing slash. Paginated, sort, and tag URLs are absent. Draft games are absent. `robots.txt` disallows `/search/`, `/my-games/`, and `/dev/`.
- [x] Local Lighthouse mobile SEO: home 100. `/game/prism-match-3d/` 69 and `/category/puzzle/` 69, both only on `is-crawlable`, because those pages are still draft and send `noindex`. Preview SEO will be lower on every URL because the preview host is `noindex` on purpose.
- [x] Home JSON-LD is Organization (logo `https://playhubplace.com/logo.png`, file is 512×512 in `public/logo.png`) plus WebSite, and a separate FAQPage from the visible home FAQ. WebSite has no SearchAction.
- [x] Game JSON-LD is VideoGame + SoftwareApplication and BreadcrumbList. Description is included only when the MDX summary exists. The three scaffolds have a facts-only summary, so that sentence is present. Publisher text is not used. FAQPage is omitted because those scaffolds have an empty FAQ.
- [x] Category JSON-LD is CollectionPage, ItemList (first 24), and BreadcrumbList.
- [➖] Google's Rich Results Test was not run on the preview host. Preview `robots.txt` is `Disallow: /`, so Google cannot fetch it. The graphs above were read from the local `out/` HTML.

## Content
- [x] `content/games/prism-match-3d.mdx`, `drop-planets.mdx`, and `memory-cards.mdx` are `status: draft` scaffolds. Body sections are empty. The publisher description is not in the body.
- [x] `docs/CONTENT-GUIDE.md` and `/dev/content` exist. `/dev/ui` and `/dev/content` are built only when `PH_MAIN_BUILD` is unset. Preview keeps them `noindex` and unlinked. A main build omits them.
- [x] Indexable games: 0 of 1,862. Home is still draft, so a main build fails until that copy is reviewed. Other drafts are listed as a warning only on main builds.
- [x] No ratings, play counts, quotes, or developer names were invented.

## Layout
- [x] Side-rail labels do not wrap. At 1024 px the rail is 64 px and labels are clipped to the icon. At 1280 px and 1440 px the rail is 240 px, labels are `nowrap`, and each label has one line box. Playwright screenshots: `tests/e2e/screenshots/rail-1024.png`, `rail-1280.png`, `rail-1440.png`. The same widths were checked in the browser on the local `out/` build.
- [x] A loaded cover hides the tile title (`visibility: hidden` on `.cover-fallback`). Firing the cover error hides the image and shows the title. Checked on the home spotlight in the browser.
- [➖] A full pass at 360, 390, 768, and phone landscape was not repeated in this phase. Those widths were checked in Phase 3.

## Performance
- [x] Preview Lighthouse mobile, 3 runs, median. Transferred JS is every script response, not only the home bundle.

| Page | Score | LCP | LCP element | CLS | TBT | Transferred JS |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| `/` | 89 | 3.71 s | Knife Smash cover (`w=480`) | 0 | 11 ms | 139,223 |
| `/game/prism-match-3d/` | 97 | 2.52 s | Prism Match 3D cover (`w=640`) | 0.00016 | 10 ms | 145,061 |
| `/category/puzzle/` | 94 | 2.96 s | a puzzle cover | 0 | 19 ms | 138,588 |

- [x] Home's median score is 89. One of the three runs was 90. The LCP element is the spotlight cover from the GamePix CDN.
- [x] Cover widths were read from the original file, with no `w` parameter. GamePix upscales when `w` is larger than the file. Curated covers: 1,862 measured, 0 failed, 0 under 480 px. Minimum 766, median 1,360, maximum 2,720. Knife Smash's original file is 1,400×861. A request with `w=480` returns 480×295. A request with `w=4096` is upscaled to 4,096 and is not used.

## Play & privacy
- [➖] Click-to-play, favorites, and the 150 px ad gap were not changed in this phase.
- [➖] No new analytics or ad script. Consent behavior is unchanged.

# QA checklist — Phase 5 (`feat/quality` → `rebuild/next`)

Filled from the local `out/` build on 3 Oct 2026. ✅ means it was actually checked.

## Build & code
- [x] `npm run build` passes, including the service worker step (19 precache URLs, no `/game/` page). Vitest covers the pick merge, the legacy favorites key, analytics consent, and the install prompt. Playwright covers cover sizes (5 layouts), tile save, prefetch, smoke, and the offline CPS test.
- [x] Home JS gzip is 137,192 bytes. The checker ceiling is that same number. React DOM is 71,628, the Next runtime chunks are 48,513 and 5,864, and Turbopack is 3,836. The analytics boot is not a home script tag. It loads with a dynamic import only after consent.
- [x] New runtime dependency: `web-vitals` 6.2.2, loaded only after analytics consent. No secrets, `out/`, or `data/` committed. `sid=LC991` was not edited.

## Performance
- [x] Default mobile Lighthouse (Moto G Power, simulated throttling), 3 runs, median, on preview after the HTML shrink. Home 88 / LCP 3.61 s / CLS 0. Game prism-match-3d 93 / 3.23 s / CLS 0. Category puzzle 89 / 3.72 s / CLS 0. Accessibility 100. "Properly size images" waste is 0 bytes.
- [x] After self-hosting today's Spotlight cover, the same home run is 88 / LCP 3.60 s / CLS 0. The LCP element is `/spotlight/nova-hop-800.avif` (about 30 KB, `image/avif`). Render delay is still about 71% of LCP. The 2.5 s budget is not met.
- [x] Today's picks: phone still shows the same 23 one-thumb games, desktop the same 21, in the same order. CLS 0 at 390 and 1440. Screenshots in `tests/e2e/screenshots/picks-before-*.png` and `picks-after-*.png`.
- [x] Tile hearts are real buttons. Saving and removing uses `playhub_favorites`. A blocked `localStorage` shows "Saving is not available in this browser."
- [x] Offline: after the worker activates, airplane mode still opens the CPS test and shows Start. Precache is 19 URLs and includes no `/game/` page.

## Not checked here
- [x] axe in Playwright on every public page type: 16 pages, mobile and desktop, 0 violations.
- [ ] VoiceOver or TalkBack. Those stay on the phone checklist.
- [x] `@next/bundle-analyzer` does not apply. `next build` is Turbopack, and that package is the Webpack plugin. The home script table is the gzip of the script tags the checker counts.

# QA checklist — Launch (`rebuild/next` → `main`)

Filled on 3 Oct 2026 before the pull request. Live checks wait until this merges and Publish runs.

## Build & code
- [x] `npm run lint`, `npm run typecheck`, and `npm test` (72 tests) pass after `legacy/` was removed. `npm run build` completed: 2,362 pages, home JS gzip 137,157 (ceiling 137,192).
- [x] `GITHUB_REF=refs/heads/main` `check-todos` exits 0. `PH_MAIN_BUILD=1` `report-index` exits 0. Home is published. Other drafts stay noindex. Indexable games: 0 of 1,862.
- [x] No new dependency. The Next `package.json` had no package that only the Vite app used.
- [x] `sid=LC991` was not edited. `out/ads.txt` still contains `#gpx-property-LC991`. HTML cache stays `no-cache`.

## Content
- [x] `content/pages/home.mdx` is the approved About and FAQ, `status: published`. The meta description is unchanged. The built home page has the same four questions in the visible headings and in the FAQPage JSON-LD.
- [x] `CONTACT_EMAIL` is `info@playhubplace.com` on Contact, Privacy, and Report a problem.

## Not checked here
- [ ] Playwright and Lighthouse on this commit. CI runs both on the pull request.
- [ ] The live smoke test, response headers, service worker, and favorites migration. Those run after Publish.

# QA checklist — Navigation revalidation (`develop` → `main`)

Filled on 3 Oct 2026.

- [x] Playwright mobile: a page cached for a year is not shown on the next online navigation. The same test still shows that page when the worker uses `fetch(event.request)`.
- [x] Playwright mobile: the CPS test still opens with the network off, and a page that is not cached shows "You're offline".
- [x] Playwright mobile: home HTML delayed by 6 seconds while online shows the real page, not "You're offline".
- [ ] The rest of CI, including desktop. The pull request runs it.

# QA checklist — Originals Step 2 (`feat/brain-originals`)

Filled from the local `out/` build on 31 Dec 2026. Preview URL is `https://preview.playhubplace.com` after the Preview workflow for this commit. ✅ means it was actually checked.

## Build & code
- [x] `npx tsc --noEmit`, eslint on the new brain/originals files, `npx vitest run tests/brain.test.ts` (9 tests), and `npx next build` plus the home JS checker pass. Home JS gzip is 137,335 (ceiling raised by 143 for shared Next chunks; number-memory is not on the home document). Home HTML decoded 787,730 / gzip 63,972.
- [x] Number-memory extra JS vs home is 2,375 gzip (`0-_h0qthsetgc.js` 1,860 + `3-4sejml22sxg.js` 515). Page JS gzip total 138,731.
- [x] No new runtime dependency. No secrets, `.env`, `out/`, or `data/` committed. `sid=LC991` and `ads.txt` were not edited.
- [x] `next/dynamic` with `ssr:false` is only in the client wrapper `OriginalGameSlot`. The Play button and MDX are in the static HTML. The board keeps `min-h-[28rem]`.
- [x] RNG hashes `(slug, seed, round)` into mulberry32. Adjacent seeds do not collide. Shell accepts an optional seed.

## Content & listing
- [x] `/originals/` exists. Home originals row is published-only. Preview builds list drafts with a "Draft" label. Number memory MDX is `status: draft` and uses US spelling.
- [x] Number memory is absent from the sitemap while draft. `/originals/` is in the sitemap index.

## Play
- [x] Show time is `0.5 + 0.5 × length` with no cap (`NUMBER_MEMORY_SHOW_SECONDS`).
- [x] Recall uses the on-page keypad only (no `input`). Miss copy includes the correct number. Screen-reader digits are announced only in the show phase.
- [x] Pause hides the board. Hidden-tab during show discards that prompt.
- [x] Screenshots at 390 and 1440: intro, countdown, show, recall, result in `tests/e2e/screenshots/number-memory-*.png`.
- [x] Later-game scoring locks (two-back, signed accuracy, grid cap, sequence gap) are tests/comments only. Those games were not built.

## Not checked here
- [ ] Full Playwright suite and Lighthouse on this commit. Those run on the pull request / Preview.
- [ ] VoiceOver or TalkBack on a real phone.

# QA checklist — Number memory fixes (`feat/brain-originals` → `develop`)

Filled from the local `out/` build on 31 Dec 2026. ✅ means it was actually checked.

## Play
- [x] Pause keeps the game mounted, hidden, and inert. Playwright: hide during the 5-digit show, Continue, still 5 digits and a new number. Hide during recall, Continue, the typed digits stay.
- [x] Keypad uses click. Tab+Space, a click with no pointer event, and Enter on Delete are covered. Submit stays disabled until every digit is entered.
- [x] Result keeps `The number was X. You typed Y.` Best and history always include the digit unit.
- [x] A 16-digit number at 390 px does not overflow. Title, card, and keypad fit in 390×844.
- [x] With nothing published, `/originals/` is `noindex` and omitted from the sitemap. The home row is omitted rather than shown empty.

## Tests
- [x] `npm test` 87 passed. `npm run lint` and `tsc --noEmit` pass. Playwright `--workers=1`: 85 passed, 7 skipped. Default parallel workers flaked on the local Python server.
- [x] Home JS gzip 137,335. Number-memory page JS gzip 138,732 (extra 2,376).
- [x] Screenshots at 390 and 1440: intro, countdown, show, recall, correct, pause, result.
- [x] Keypad keys are at least 56 px and use deck + edge on the raised card. A correct answer flashes ok and says Correct.

## Not checked here
- [x] CI Build on the first push of this pull request passed, including Playwright and Lighthouse.
- [ ] VoiceOver or TalkBack.

# QA checklist — Night Lane Stage 1 (`feat/brain-originals`)

Filled from the local `out/` build on 31 Dec 2026. ✅ means it was actually checked.

## Build & code
- [x] `npm run lint`, `tsc --noEmit`, `npm test` (92 tests), and `npm run build` pass. Home JS gzip is 137,333 (budget 137,335).
- [x] Night Lane extra JS vs home is 25,554 gzip, under the 30 KB game budget. The design files stay in `docs/design/night-lane/` and are not in `out/` or `public/`.
- [x] Night Lane MDX is `status: draft`. `/originals/night-lane/` is omitted from the sitemap.
- [x] No new runtime dependency. No secrets committed. `sid=LC991` and `ads.txt` were not edited.

## Play
- [x] Play enters the immersive overlay. Leave, Esc, and Back are wired. A run asks “Leave this run?”. Hidden-tab pause and Continue are covered by Playwright.
- [x] Perfect bot: 0 hits over 1,000 seeds. Stand-still average km/h is below 70% of the perfect bot. Warning-time staircase and flashing-warning replace are unit-tested.
- [x] Screenshots at 390 and 1440: intro and play. Desktop play shows more city at the sides. A 30 s recording and a 60.7 fps sample were taken on the local `out/` build at 390×844.
- [x] Playwright `--workers=1`: 91 passed, 7 skipped.

## Not checked here
- [ ] Lighthouse on this commit. That runs on the pull request.
- [ ] VoiceOver or TalkBack on a real phone.
- [ ] Mid-range Android device fps. Local Chromium at 390 px reported 60.7 fps.

# QA checklist — Nightly Publish hotfix (`hotfix/nightly-publish` → `main`)

Filled from the local `out/` build on 31 Dec 2026. ✅ means it was actually checked.

## Cause (from Publish logs after 5 Oct 2026)
- [x] 6 Oct run `37400475251`: `Home HTML is 60781 bytes gzip and 738463 bytes decoded. Limits are 61440 gzip and 734186 decoded.`
- [x] 7 Oct–18 Oct: `CatalogError: Unmapped categories: vibe-coded. Add them in config/taxonomy.ts.`
- [x] 30 Dec run `52657516304`: `CatalogError: Unmapped categories: bmx, gymnastics, tiger, vibe-coded, visual-novel. Add them in config/taxonomy.ts.`

## Build & code
- [x] `npm run lint`, `tsc --noEmit`, and `npm test` (77 tests) pass. Catalog test covers unmapped → casual with the raw tag kept.
- [x] `PH_MAIN_BUILD=1` `npm run build` passes. Catalog: valid=28338 curated=1919. CPS and reaction stay `status: draft`.
- [x] Home HTML measured 64,177 gzip and 789,564 decoded. Ceilings add 5% headroom: 67,386 gzip and 829,043 decoded. Home JS budget stays 137,192. Pull requests fail over HTML and JS budgets. Push, schedule, and workflow_dispatch only warn.
- [x] Unmapped categories warn in the job summary and open or update one GitHub issue. `Report unmapped categories` uses `continue-on-error: true` so a failed `gh` call cannot block the deploy. A failed scheduled Publish opens or updates one GitHub issue.
- [x] No new dependency. `sid=LC991` and `ads.txt` were not edited. `data/` is not committed.

## Not checked here
- [ ] CI Playwright and Lighthouse on the pull request.
- [ ] After merge: a new commit on `deploy`. That waits for Pavan to merge.

# QA checklist — Lit Windows (`feat/lit-windows`)

Filled from the local `out/` build on 31 Dec 2026. Preview only. The page stays draft. ✅ means it was actually checked.

## Build & code
- [x] `npm run lint`, `npm run typecheck`, `npm test` (102 tests), and `npm run build` pass. Home JS gzip is 137,333 (budget 137,335).
- [x] Lit Windows extra JS vs home is 22,227 gzip. Home JS did not grow. The prototype in `docs/design/lit-windows/source/` is gitignored and is not in `out/`.
- [x] Lit Windows MDX is `status: draft`. `/originals/lit-windows/` is omitted from the sitemap. Canonical has no query.
- [x] No new runtime dependency. No secrets committed. `sid=LC991` and `ads.txt` were not edited. Duplicate `gymnastics` key in `config/taxonomy.ts` was removed so typecheck could pass.

## Play
- [x] Title sits in the page card. Start enters full screen. Leave returns to the page. Escape, P, and an unexpected full-screen exit open the game pause screen with Resume, Restart, and Leave. A challenge run hides Restart.
- [x] Keyboard full run, pause-and-redeal, challenge link, bad challenge link, and taps after full screen and after resize are covered by Playwright.
- [x] At 375×553 the 5×6 layout is 44 px cells, frame height 328, and header + crane + bottom reserve 225. The 6×6 layout is 46 px cells.
- [x] Screenshots at 360×640, 375×553, 390×844, and 1440×900: title, floor 6 pattern, floor 12 pattern, result. Play drawing matches the prototype crane, frame, windows, and city. Site chrome and the Leave control are the port additions.
- [x] Playwright `--workers=1`: Lit Windows 12 passed. Full suite 103 passed, 7 skipped.

## Not checked here
- [ ] Lighthouse on this commit. Preview only; no pull request.
- [ ] VoiceOver or TalkBack on a real phone.
- [ ] A real short phone. Playwright measured 375×553 in Chromium.

