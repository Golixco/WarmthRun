# TESTING & QA REPORT — WARMTH RUN: THE LAST MILE

**Build Version:** `v1.0.0` (`Phaser 4.3.0`, TypeScript strict, Vite `8.4.4`, AWS SAM `nodejs22.x`)  
**Verification Target:** Production Vite build (`dist/`) served via `vite preview --port 4173 --strictPort --host 127.0.0.1` + compiled Lambda bundle (`backend/dist/handler.mjs`).

---

## 1. Automated Verification Summary

| Suite / Check | Command | Observed Result | Scope & Exact Outcomes |
| --- | --- | --- | --- |
| Asset Compilation | `npm run generate:assets` | Passed (exit `0`) | Rebuilt `suryanagar-tileset.png`, `player-aarav.png`, `npcs-sheet.png`, `world-props.png`, `ui-icons.png`, `light-mask.png`, `suryanagar.json`, and audio stems cleanly. |
| Frontend TypeScript | `npm run typecheck` | Passed (exit `0`) | Zero errors (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `strictNullChecks`). |
| Frontend Production Build | `npm run build` | Passed (exit `0`, `822ms`) | Transformed `52` modules into `dist/index.html` (`1.15 kB`), `dist/assets/*.css` (`1.22 kB`), `dist/assets/index-DKJ-WgGE.js` (`1,703.05 kB` / `455.66 kB` gzip). |
| Root Vitest Suite | `npm test` (`vitest run`) | **4 files passed, 13/13 tests passed** (`644ms`) | Covers authored data/map integrity (`tests/world-data.test.ts`, 3 tests), inventory/mission/score/achievements/save/cache (`tests/core-managers.test.ts`, 3 tests), Tiled collision/reduced-motion/API `201`/`409`/`503` handling (`tests/gameplay-mechanics.test.ts`, 3 tests), and backend Lambda handler (`backend/tests/handler.test.ts`, 4 tests). |
| Backend Package & Tests | `cd backend && npm run package:dist` | Passed (exit `0`), **4/4 tests passed** (`1.07s`) | Typechecks, bundles `backend/dist/handler.mjs` (`16.5 kB` ESM via `esbuild`), and verifies `/health`, CORS `403`, payload size `413`, `POST /session/start`, conditional `POST /score/submit` + duplicate `409`, absurd/too-fast score `400`, and descending Top-10 sort. |
| Playwright E2E (Desktop + Mobile) | `npm run test:e2e` | **2 passed, 0 failed** (`59.6s`; 2 filtered project-skips by design) | Desktop Chrome (`1280x720`, `42.6s`) + Mobile Chrome (`390x844` touch, `9.1s`) running against production `vite preview`. Zero console errors, zero uncaught page errors, zero 4xx/5xx asset responses. |
| Security Secret Scan | PowerShell scan across `src/`, `dist/`, `public/` | Passed (`0` matches) | Zero occurrences of `AKIA`, `AWS_SECRET`, `aws_secret_access_key`, or `secretAccessKey` in client source or production output. |

> **Honest Scope Note on AWS Cloud Validation:** Backend endpoints were verified exhaustively via `backend/tests/handler.test.ts` (mocking `WarmthStore` DynamoDB adapter) and `RemoteAwsApiClient` (`vi.fn` HTTP responses). Because live AWS CLI credentials (`NoCredentials`) and `sam` CLI are absent in this environment, live against-AWS DynamoDB round-trips were **not** executed and remain pending deployment per [`AWS_DEPLOYMENT.md`](AWS_DEPLOYMENT.md).

---

## 2. Automated E2E Coverage (`e2e/game.e2e.spec.ts`)

### Desktop (`1280x720`, Chrome)
- Loads `MainMenuScene` (`PreloadScene` passes cleanly) -> opens Audio & Accessibility modal + About & Cloud modal.
- Starts New Campaign -> reads & advances all 3 beats of `IntroScene` -> enters `HubScene` (`Seva Kendra Depot`).
- Launches **Mission 1: First Light** (`mission_1_first_light`), asserts starter satchel weight (`5/6`).
- Verifies solid **building wall collision** (holding `W` against Seva Kendra north wall stops `playerY >= 392`).
- Walks to **Dadi Kamla**, verifies proximity prompt, opens clean `DialogueBox` (`02b-dialogue-clean.png`), completes delivery with `[E]` -> triggers **The Warmth Ripple** (`warmthPercent >= 45%`, unlocks `First Delivery`, `03-gameplay-warmth-ripple.png`).
- Opens & closes Inventory (`[I]`) and Objectives (`[O]`) drawers cleanly.
- Walks to **Imran Bhai**, completes final Mission 1 delivery, verifies transition to `ResultsScene` (`outcome: 'mission_complete'`, `score > 800`, `04-mission-complete.png`).
- Advances to **Mission 2: Through the Fogline**, walks east to Surya Canal bridge barriers (`04b-fogline-gameplay.png`).
- Opens & resumes `PauseScene` (`Esc`, `05-pause-screen.png`).
- Reloads browser (`page.reload()`), opens `LeaderboardScene` (`06-leaderboard.png`), returns to Main Menu, clicks **Continue Active Run**, and verifies checkpoint resumes **Mission 2** cleanly.

### Mobile (`390x844`, Chrome Touch Emulation)
- Verifies responsive `FIT` scaling without horizontal/vertical viewport overflow (`scrollWidth <= innerWidth`, canvas bounds inside `390x844`).
- Taps **Mission Select -> Launch Mission 1** using touch pointer coordinates, renders active virtual thumbstick & touch buttons (`07-mobile-gameplay-touch.png`), and confirms zero console/page errors.

---

## 3. Visual & Gameplay Defects Resolved During QA

1. **Modal State Desync on `[E]` Delivery (`HUDScene.ts`):** `closeDrawers()` ran before `dialogueBox.open(payload)` inside `onDialogueOpen` (and similarly in `onDepotOpen`), resetting `gameplay.uiModalOpen` back to `false` so pressing `[E]` a second time re-opened Dadi Kamla's dialogue instead of delivering. Fixed by opening the modal first and invoking `refreshDrawerState()` afterward.
2. **Indexed-Corner Square White Halos (`light-mask.png`):** Kenney `Inverted/circle_b.png` was an opaque indexed palette image whose non-zero corner pixels rendered faint boxes under additive blending. Replaced with a project-generated `128x128` smooth RGBA radial mask fading strictly to `alpha = 0` inside the bounds (`2,538` bytes), and balanced lamp/bonfire `PointLight` intensities so Aarav and NPCs stay sharp next to lit streetlamps.
3. **Dialogue vs Bottom HUD Overlap (`HUDScene.ts` & `CompassIndicator.ts`):** Bottom Satchel Belt widgets and `CompassIndicator` peeked around open dialogues (`updateBearing` forced `setVisible(true)` during state sync). Grouped bottom HUD elements under modal visibility control and guarded `CompassIndicator` visibility on `isAnyModalOpen()`.
4. **Card Padding & Footer Contrast (`ResultsScene.ts`, `LeaderboardScene.ts`, `MainMenuScene.ts`):** Increased achievement card heights/spacing in Results and Leaderboard so multi-line honour descriptions stay comfortably inside borders, increased Top-Left HUD panel height for `"Weather"` clearance, added dark stroke contrast on the bottom-right footer label, and synced user-facing version tag (`v1.0.0`) with [`package.json`](package.json).
5. **Initial Payload & Responsiveness:** Resampled `wind1.wav` into a `529,244`-byte mono loop (down from `5,168 KB`), compacted `suryanagar.json` (`121,547` bytes), added load-progress % + non-fatal warning capture in `PreloadScene`, added OS `prefers-reduced-motion` + manual **Calm** toggle, and added `1.45x` particle frequency throttling on touch viewports.

---

## 4. Visual Evidence (`docs/screenshots/`)

- [`01-main-menu.png`](docs/screenshots/01-main-menu.png)
- [`02-mission-select-hub.png`](docs/screenshots/02-mission-select-hub.png)
- [`02b-dialogue-clean.png`](docs/screenshots/02b-dialogue-clean.png)
- [`03-gameplay-warmth-ripple.png`](docs/screenshots/03-gameplay-warmth-ripple.png)
- [`04-mission-complete.png`](docs/screenshots/04-mission-complete.png)
- [`04b-fogline-gameplay.png`](docs/screenshots/04b-fogline-gameplay.png)
- [`05-pause-screen.png`](docs/screenshots/05-pause-screen.png)
- [`06-leaderboard.png`](docs/screenshots/06-leaderboard.png)
- [`07-mobile-gameplay-touch.png`](docs/screenshots/07-mobile-gameplay-touch.png)
