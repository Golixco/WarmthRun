# WARMTH RUN: THE LAST MILE

> *"Every delivery brings the city a little closer to warmth."*

**WeMakeDevs Winter Hacks Submission** | **Play Live:** [https://warmthrun.golixco.com](https://warmthrun.golixco.com) | **Repository:** [Golixco/WarmthRun](https://github.com/Golixco/WarmthRun)

**Warmth Run: The Last Mile** is a handcrafted 3/4 top-down pixel-art indie game built with **Phaser 4.3.0**, **TypeScript**, **Vite**, and a serverless **AWS Lambda + Amazon DynamoDB + S3 + CloudFront** stack engineered within strict cost and Free-Tier guardrails.

Set on a biting winter night in **Suryanagar**, an interconnected Indian riverine city, you play as community volunteer **Aarav**, packing blankets, hot khichdi dabbas, ginger chai, charcoal handwarmers, and emergency kits at Seva Kendra Depot to deliver warmth across the city before midnight.

---

## Screenshots

| Title Screen & Animated Street | Active NPC Delivery Dialogue |
| --- | --- |
| ![Main Menu](docs/screenshots/01-main-menu.png) | ![NPC Dialogue](docs/screenshots/02b-dialogue-clean.png) |

| The Warmth Ripple in Old Bazaar | Through the Fogline (Surya Canal) |
| --- | --- |
| ![Warmth Ripple](docs/screenshots/03-gameplay-warmth-ripple.png) | ![Fogline Canal Mist](docs/screenshots/04b-fogline-gameplay.png) |

| Mission Complete Breakdown | Ledger & Mobile Touch Controls |
| --- | --- |
| ![Mission Results](docs/screenshots/04-mission-complete.png) | ![Mobile Touch HUD](docs/screenshots/07-mobile-gameplay-touch.png) |

---

## Concept & Narrative

On the coldest night of the season, riverside fog rolls over Suryanagar's cobbled lanes and shutters the last market fires. Rather than combat or AI chatbots, every line of dialogue, item weight trade-off, and route shortcut is handcrafted around mutual aid across three contiguous districts:

1. **Old Bazaar (West)** — Sandstone market lanes, Seva Kendra Depot, Raju's steaming ginger chai stall, Dadi Kamla's flower bench, and Imran Bhai's clock-arch watchpost.
2. **Fogline (Central Canal)** — Thick blue river mist rolling over the Surya Canal, blocked main bridge timbers forcing a detour south across the wooden plank footbridge, stranded commuters Meera & Kabir, and rickshaw puller Harish.
3. **Last Shelter (East)** — Terrace tenements, Masterji Dev's freezing reading steps, Sister Asha's **Nayi Roshni Courtyard**, and the **Grand Community Bonfire** waiting to be lit.

---

## Key Gameplay Features

- **Player names and scores.** Confirm a public nickname before entering the city. Use **Switch player** to change profiles. Each name has a separate checkpoint on this device. Names ignore case and repeated spaces, so choose a distinct nickname. Guest names have no password or ownership check.
- **Top 10.** Each player keeps one spot for their highest mission score. Ties favour higher Community Warmth, then the earlier submission. Set `VITE_API_BASE_URL` to the [Lambda backend](backend/README.md) to share scores and player statistics through DynamoDB. With no URL, the game uses the local leaderboard.
- **Route guidance.** Select an objective or press `Q` to follow an amber trail around buildings and closed crossings. On tall touch screens, the current objective and movement controls sit above and below the map.
- **3-Mission Authored Campaign (`v1.0.0`):**
  1. *Mission 1: First Light* — Learn weighted satchel logistics (6 capacity units), comfort Dadi Kamla & Imran Bhai, and explore optional bazaar pickups/braziers.
  2. *Mission 2: Through the Fogline* — Navigate heavy river mist around a barricaded bridge, recover the stranded Emergency Kit, comfort Meera & Kabir, and aid Harish to haul clear the North Gate shortcut.
  3. *Mission 3: The Last Shelter* — Push through cold headwinds (using Ginger Chai pace boosts), assist Masterji Dev, collect the shelter cache once satchel space clears, and ignite Nayi Roshni Courtyard's hearth bonfire.
- **Signature Mechanic — The Warmth Ripple:** Every completed delivery radiates amber shockwaves, turns cold dark shop windows gold, rekindles iron streetlamps, pushes back dense local fog clouds, shifts NPCs into smiling warmed animations with rising heart emotes, adds warmer harmonic musical stems in real time, and fills Suryanagar's Community Warmth Meter.
- **Weighted Satchel & Refill Strategy:** Balance heavy `2`-unit Thermal Blankets against `1`-unit Hot Khichdi, Ginger Chai, Charcoal Handwarmers, and Emergency Warmth Kits across Seva Kendra Depot and Raju's Chai Stall.
- **Full Desktop & Mobile Controls:** Keyboard (`WASD` / `Arrow Keys`, `Shift` Sprint, `E`/`Space` Interact, `I` Bag, `O` Objectives, `Q`/`Tab` Compass target cycle, `Esc`/`P` Pause) and responsive virtual thumbstick + touch action buttons (`Pad` toggle).
- **Accessibility & Persistence:** Dedicated **Calm / Reduced Motion** mode (honors `prefers-reduced-motion: reduce` automatically and toggles inside Audio & Pause menus), **3-slider Audio & Mute mixer**, and versioned v2 `localStorage` checkpoints with graceful corruption recovery.
- **Crisp Next-Gen Pixel Presentation & Performance:** Integer pixel scaling, OTS-patched Kenney pixel fonts paired with bundled `Jersey 15` / `Jersey 20` typography, 1:1 inverse-scaled world NPC badges, baked 9-slice ornate HUD frames, dual-stop radial light pools, and zero-FBO winter vignette framing designed to stay smooth on ordinary laptops.
- **No Generative AI:** Zero runtime LLM APIs or generated NPC dialogue—every conversation and objective is authored deterministically.

---

## Technology Stack

- **Game Engine:** Phaser `4.3.0` (`Phaser.AUTO` WebGL with explicit WebGL guards & Canvas fallback)
- **Language:** TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `strictNullChecks`)
- **Frontend Build:** Vite `8.4.4`, HTML5 + CSS3 responsive layout (`100dvh`, `touch-action: none`, safe-area padding)
- **Testing & QA:** Vitest `5.1.2` (unit + backend handler tests) and Playwright `1.66.1` (production `vite preview` Desktop `1280x720` & Mobile `390x844` touch E2E tests)
- **Serverless Backend (`backend/`):** Node.js `22.x` (`arm64`), TypeScript, AWS SDK v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`), `esbuild`, AWS SAM (`template.yaml`), single AWS Lambda Function URL + single Provisioned (`1 RCU / 1 WCU`) Amazon DynamoDB Standard table
- **Assets & Map Tooling:** Deterministic custom compiler (`scripts/generate-assets.mjs`) packing night-graded Kenney CC0 (`RPG Urban Pack`, `Fantasy UI Borders`, `Emote Pack`, `Smoke Particles`, `RPG/Interface/Jingle Audio`, `Kenney Fonts`), OpenGameArt CC0 (`wind1.wav`, `TownTheme.mp3`), custom `16x16` Suryanagar tiles, `16x20` animated spritesheets, synced D-Dorian audio stems, and a 9-layer `112x66` Tiled JSON world map.

---

## Local Setup & Commands

### Prerequisites
- Node.js `22.x` and npm `10+`
- Google Chrome installed (for Playwright E2E desktop/mobile runs)

### Frontend Setup
```powershell
npm install
npm run generate:assets   # Compiles tileset, sprites, 9-layer Tiled map & audio into public/assets/
npm run dev               # Starts local Vite dev server (http://localhost:5173)
```

### Verification & Production Build
```powershell
npm run typecheck         # Strict TypeScript check
npm test                  # Vitest unit tests (frontend + backend handler = 13 tests)
npm run build             # Builds production bundle into dist/
npm run test:e2e          # Runs Playwright against `vite preview --port 4173` on Desktop & Mobile Chrome
```

### Backend Package & Tests (`backend/`)
```powershell
cd backend
npm install
npm run package:dist      # Typechecks, bundles dist/handler.mjs via esbuild, runs backend handler tests
```

---

## Architecture & AWS Serverless Design

- **Modular Separation:** Scenes (`Boot`, `Preload`, `MainMenu`, `Intro`, `Hub`, `Gameplay`, `HUD`, `Pause`, `Results`, `Leaderboard`) act as slim UI/lifecycle coordinators delegating state to pure managers (`InventoryManager`, `MissionManager`, `ScoreManager`, `AchievementManager`, `SaveManager`, `AudioManager`), world systems (`WorldMapBuilder`, `WeatherLightingSystem`, `WarmthRippleSystem`, `InteractionSystem`), and API services (`LeaderboardService`, `RemoteAwsApiClient`). Full diagram in [`ARCHITECTURE.md`](ARCHITECTURE.md).
- **Zero-Cost Guardrails (`backend/template.yaml`):** Uses **1 Lambda Function (`nodejs22.x`, `arm64`, `128 MB`)** with a buffered **Lambda Function URL** (`AuthType: NONE`, restricted `AllowOrigins` CORS) and **1 Provisioned DynamoDB Standard table (`1 RCU / 1 WCU`, 24h TTL on `RUN#<runId>`)** with **7-day CloudWatch Log retention**—omitting API Gateway, NAT Gateways, EC2, RDS, PITR, autoscaling, Streams, and GSIs.
- **Offline Resilience:** When `VITE_API_BASE_URL` is unset or offline, the game operates seamlessly in local ledger mode without failing or crashing.

---

## Deployment & Repository Status

- **Live Playable Game:** [https://warmthrun.golixco.com](https://warmthrun.golixco.com) — Hosted via private **Amazon S3** + **CloudFront OAC** + DNS-validated **ACM HTTPS** (`warmthrun.golixco.com`).
- **Live Backend API:** **AWS Lambda Function URL (`nodejs22.x`, `arm64`, `128 MB`)** backed by **Amazon DynamoDB (`1 RCU / 1 WCU` Standard)** with 7-day CloudWatch log retention and CORS locked to `https://warmthrun.golixco.com` (see [`AWS_LIVE_DEPLOYMENT.md`](AWS_LIVE_DEPLOYMENT.md) and [`scripts/teardown-aws.sh`](scripts/teardown-aws.sh)).
- **GitHub Repository:** [https://github.com/Golixco/WarmthRun](https://github.com/Golixco/WarmthRun)

---

## Documentation Index

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — Engine, scene lifecycle, Phaser 4 rendering rules, and AWS backend data flow.
- [`GAME_DESIGN_DOCUMENT.md`](GAME_DESIGN_DOCUMENT.md) — Campaign structure, districts, supply balance, Warmth Ripple, and achievements.
- [`AWS_LIVE_DEPLOYMENT.md`](AWS_LIVE_DEPLOYMENT.md) — Live CloudFront/S3/ACM/Lambda resource inventory, cost estimates, and teardown instructions.
- [`AWS_DEPLOYMENT.md`](AWS_DEPLOYMENT.md) — SAM template deployment guide, environment variables, and security bounds.
- [`COST_AND_FREE_TIER.md`](COST_AND_FREE_TIER.md) — $0 AWS Free Plan resource analysis and excluded paid services
- [`TESTING_REPORT.md`](TESTING_REPORT.md) — Vitest unit tests, Playwright E2E desktop/mobile runs, visual QA, and secret scan results
- [`ASSET_LICENSES.md`](ASSET_LICENSES.md) — Complete CC0 & MIT asset attribution table and font credits
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — Coding standards (`AGENTS.md`), asset workflow, and verification requirements
- [`VIDEO_SCRIPT.md`](VIDEO_SCRIPT.md) — 3-minute Winter Hacks demo narration and capture shot list
