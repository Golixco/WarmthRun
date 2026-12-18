# DEVELOPMENT TASKS — WARMTH RUN: THE LAST MILE

## Phase 1–3: Engine, Visual World, Full Campaign & Core Gameplay (Completed)
- [x] Scaffold modular Phaser `4.3.0` + TypeScript (`strict: true`) + Vite workspace with WebGL guards and Canvas fallback rules documented in [`AGENTS.md`](AGENTS.md)
- [x] Build deterministic pixel-art, audio & Tiled map compiler (`scripts/generate-assets.mjs`) generating `suryanagar-tileset.png`, `player-aarav.png`, `npcs-sheet.png`, `world-props.png`, `ui-icons.png`, `light-mask.png`, 9-layer `suryanagar.json` (`112x66`), synced D-Dorian audio stems, and compacted SFX
- [x] Author 3-mission campaign (`First Light`, `Through the Fogline`, `The Last Shelter`), 5 supplies (`Blanket`, `Khichdi`, `Chai`, `Warmer`, `Emergency Warmth Kit`), 8 NPCs, 5 Honours achievements, and The Warmth Ripple
- [x] Implement all 10 Phaser 4 scenes (`Boot`, `Preload`, `MainMenu`, `Intro`, `Hub`, `Gameplay`, `HUD`, `Pause`, `Results`, `Leaderboard`)
- [x] Add mobile responsive touch controls (`MobileControls`), v2 checkpoint `SaveManager`, Audio & Accessibility (`Calm` reduced motion mode)

---

## Phase 4: Serverless AWS Backend (Implemented & Tested Locally — Ready for Account Deployment)
- [x] Implement Lambda Function URL HTTP handler (`POST /session/start`, `POST /score/submit`, `GET /leaderboard`, `GET /health`) with CORS, `409` duplicate run protection, `413` size caps, nickname checks, and mission score bounds
- [x] Author strictly Free-Plan AWS SAM template (`backend/template.yaml`) with 1 Lambda (`nodejs22.x`, `arm64`, `128 MB`) + 1 Provisioned (`1 RCU / 1 WCU`) DynamoDB table + 7-day LogGroup retention
- [x] Integrate `RemoteAwsApiClient` + `LeaderboardService` 30s cache + offline fallback UI cleanly into frontend
- [x] Verify `backend` TypeScript build, `esbuild` artifact (`backend/dist/handler.mjs`), and Vitest handler test suite (`4/4` tests)
- [ ] Run AWS CLI account audit (`aws sts get-caller-identity`, Free Plan & DynamoDB limit check) and run `sam deploy` + public hosting deployment (**Blocked:** no AWS credentials configured and `sam` CLI not installed)

---

## Phase 5: Hackathon QA, Performance Optimization, Visual Polish & Release Documentation (Completed)
- [x] Optimize asset payload (`wind1.wav` 5,168 KB -> 529 KB seamless loop, compacted `suryanagar.json`, `light-mask.png` 43 KB -> 2.5 KB smooth RGBA glow)
- [x] Add live Preload percentage feedback, `prefers-reduced-motion` detection + UI toggle, and mobile coarse-pointer particle throttling
- [x] Fix visual defects surfaced by Playwright QA (eliminated indexed PNG square box halos, balanced WebGL/additive amber lighting clarity, hid bottom Satchel Belt & Compass behind open modals, fixed Results & Leaderboard achievement card text clipping, aligned `v1.0.0` version label)
- [x] Execute automated Vitest unit suite (`13/13` tests) and Playwright production `dist/` E2E suite on Desktop Chrome (`1280x720`) & Mobile Chrome (`390x844` touch) with zero console/page/network errors
- [x] Scan `src/`, `public/`, and `dist/` for AWS secrets (`0` findings)
- [x] Complete final documentation suite (`README.md`, `ARCHITECTURE.md`, `GAME_DESIGN_DOCUMENT.md`, `AWS_DEPLOYMENT.md`, `ASSET_LICENSES.md`, `COST_AND_FREE_TIER.md`, `TESTING_REPORT.md`, `CONTRIBUTING.md`, `VIDEO_SCRIPT.md`)
