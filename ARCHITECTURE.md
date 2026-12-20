# ARCHITECTURE — WARMTH RUN: THE LAST MILE

## 1. Technology Stack & Core Constraints

- **Engine:** Phaser `4.3.0` (`Phaser.AUTO` WebGL with explicit `this.renderer.type === Phaser.WEBGL` guards around lights, `PointLight`, and filters; strict ban on Phaser 3 APIs like `preFX/postFX`, `setTintFill`, and `createEmitter`).
- **Frontend:** TypeScript `7.1.x` (`strict: true`), Vite `8.4.x`, responsive CSS viewport wrapper (`100dvh`, safe-area insets, `touch-action: none` on `#game-container canvas`).
- **Serverless Backend:** Node.js `22.x` (`arm64`) TypeScript AWS Lambda Function URL + Provisioned `1 RCU / 1 WCU` Amazon DynamoDB Standard table defined via AWS SAM ([`backend/template.yaml`](backend/template.yaml)).
- **Deterministic Authoring:** Zero runtime generative AI or LLM calls; all dialogue, missions, routes, and achievements live as strongly typed static definitions in `src/game/data/`.

---

## 2. Repository Structure

```text
WARMTH RUN/
├── .github/workflows/
│   └── deploy-gh-pages.yml         # Static Vite build fallback for GitHub Pages
├── public/
│   ├── assets/
│   │   ├── audio/                  # D-Dorian looping stems, SFX & Kenney/OGA CC0 audio
│   │   ├── fonts/                  # Kenney Pixel TrueType fonts loaded via Phaser 4 load.font
│   │   ├── maps/suryanagar.json    # Compacted 112x66 9-layer Tiled JSON map
│   │   ├── sprites/                # Player, 8 NPCs, world props, emotes, particles, fog, UI icons
│   │   ├── tilesets/               # Unified night-graded Kenney + Suryanagar 16x16 tileset
│   │   └── ui/                     # Fantasy UI NineSlice borders, dividers, smooth radial light-mask.png
│   ├── branding/ & favicon/        # SVG emblem and icons
├── scripts/
│   └── generate-assets.mjs         # Asset pipeline compiling spritesheets, tileset, map & audio
├── src/
│   ├── main.ts                     # Phaser game entrypoint
│   ├── styles/main.css             # Responsive viewport, safe-area & reduced-motion media rules
│   ├── utils/
│   │   ├── constants.ts            # Dimensions (1280x720, 3x zoom), speeds, events, palette tokens
│   │   ├── math.ts                 # Deterministic clamping & time formatting
│   │   └── telemetry.ts            # Read-only window.__WARMTH_TELEMETRY__ state publisher for QA
│   ├── services/
│   │   ├── api/                    # ApiClient contract, RemoteAwsApiClient (Lambda URL), AwsSyncService
│   │   └── leaderboard/            # LeaderboardService with 30s cache & localStorage fallback
│   └── game/
│       ├── config/gameConfig.ts    # Phaser 4 config (pixelArt, roundPixels, Arcade, CSS viewport sizing, maxLights: 32)
│       ├── types/index.ts          # Domain interfaces across missions, saves, warmth ripple & API
│       ├── data/                   # supplies.ts, districts.ts, npcs.ts, missions.ts, achievements.ts
│       ├── entities/               # Player.ts, NpcEntity.ts, WorldProp.ts (Lantern, Window, Bonfire, Pickup, Beacon)
│       ├── managers/               # Inventory, Mission, Score, Achievement, Audio, Save, SceneTransition, AssetManifest, ServiceLocator
│       ├── physics/                # CollisionSetup.ts (layer colliders & Harish shortcut unblocking)
│       ├── effects/                # RippleEffects.ts (amber rings, ember sparkles, floating texts)
│       ├── systems/                # WorldMapBuilder.ts, WarmthRippleSystem.ts, WeatherLightingSystem.ts, InteractionSystem.ts
│       ├── ui/                     # PixelPanel.ts, DialogueBox.ts, DepotModal.ts, CompassIndicator.ts, MobileControls.ts
│       └── scenes/                 # Boot, Preload, MainMenu, Intro, Hub, Gameplay, HUD, Pause, Results, Leaderboard
├── backend/
│   ├── src/                        # handler.ts, store.ts (DynamoDB DocumentClient), validation.ts, types.ts
│   ├── tests/handler.test.ts       # Automated Lambda HTTP handler & DynamoDB flow tests
│   └── template.yaml               # Free-Plan SAM template (1 Lambda URL + 1 DDB table + 7-day Logs)
├── tests/                          # Vitest unit tests (world data, managers, map collision, SaveManager, API client)
├── e2e/game.e2e.spec.ts            # Playwright E2E test suite running against production `dist/`
└── docs/screenshots/               # Automated Desktop & Mobile Playwright QA captures
```

---

## 3. Scene Lifecycle & UI Architecture

1. **`BootScene`** registers app singletons in `ServiceLocator` (`SaveManager`, `AudioManager`, `RemoteAwsApiClient` or `LocalStubApiClient`, `LeaderboardService`) and enters `PreloadScene`.
2. **`PreloadScene`** preloads all textures, Tiled map JSON, fonts, music stems, and SFX with real numeric percentage progress, tracks non-fatal audio warnings, shows actionable errors on critical asset failures, registers global animations, and cleans listeners on `SHUTDOWN`.
3. **`MainMenuScene`** displays the Old Bazaar street diorama and requires a nickname on each page load. `PlayerNameDialog` selects a local save through `SaveManager` before showing Continue, New Campaign, Switch player, Field Guide, Audio & Accessibility and About.
4. **`IntroScene`** plays 3 handcrafted story panels introducing Suryanagar's winter freeze (`Space` / click / Skip; obeys reduced-motion fades).
5. **`HubScene`** renders Seva Kendra Depot Mission Select (unlocking Missions 1 -> 2 -> 3 sequentially) alongside an interactive 6-weight Satchel Prep bench.
6. **`GameplayScene` + Parallel `HUDScene`**:
   - World renders at `3x` integer camera zoom (`pixelArt: true`, `roundPixels: true`) over the `112x66` (`1792x1056 px`) 9-layer Tiled world map.
   - `HUDScene` runs cleanly at `1x` zoom for legible typography (`Community Warmth` bar, 3 district pips, `PACE` & `Weather`, top-left objective checklist, top-right timer/score/drawer buttons, bottom satchel belt + directional `CompassIndicator`, `DialogueBox`, `DepotModal`, `Inventory` & `Objectives` drawers, and responsive `MobileControls`).
   - Opening any modal (`DialogueBox`, `DepotModal`, `InventoryDrawer`, `ObjectivesDrawer`) synchronizes `gameplay.setModalOpen(true)`, hides `MobileControls`, hides `CompassIndicator`, and hides bottom satchel belt elements so controls never collide.
   - `MissionManager` stores relay deadlines in elapsed mission seconds. Checkpoints retain the deadline and award state. `ScoreManager` includes the reward in optional points.
   - `Minimap` draws a north-up HUD overlay from the Tiled street layers, winter paving and scenery sprites. It caches the terrain once per mission and reuses the route tiles from `RouteGuide`. The overlay follows the HUD pause, resume, modal and shutdown lifecycle.
   - `RouteGuide` builds a reverse breadth-first distance field for the tracked objective. The guide shares obstacle footprints with Arcade Physics and recalculates when a barrier opens. `TouchHud` overlays landscape controls and converts joystick movement to landscape axes when CSS rotates the canvas. Phaser handles rotated canvas taps through its own transform.
7. **`PauseScene`** pauses gameplay/HUD cleanly, offers real-time volume, Mute, and `Motion: Std/Calm` controls, shows per-district warmth bars, and restores gameplay state & telemetry on resume.
8. **`ResultsScene` & `LeaderboardScene`** present score efficiency breakdowns, earned honours, guest run score submission (when `VITE_API_BASE_URL` is configured) or seamless local saving, callsign customization, and Global Top 10 / Local Ledger views.

---

## 4. Serverless AWS Data Flow & Security Model

```text
Phaser Client (`RemoteAwsApiClient` -> `VITE_API_BASE_URL`)
   ├── POST /session/start  ──► Store named RUN#<uuid> and update PLAYER#<name> / PROFILE
   ├── POST /score/submit   ──► Validate name, mission, score and run age
   │                            Atomically consume run, append score and update profile statistics
   ├── GET  /leaderboard    ──► Query LEADERBOARD#GLOBAL by descending score for 10 distinct players
   └── GET  /health         ──► Static `{ status: "ok", mode: "serverless-free-tier" }`
```

- **Zero Secrets in Client:** The frontend holds only `VITE_API_BASE_URL` (public HTTPS Function URL) and never touches AWS IAM credentials.
- **Duplicate Score Prevention:** Conditional DynamoDB `UpdateItem` enforces `attribute_exists(PK) AND submitted = :false`, returning HTTP `409 Conflict` if a `runId` is re-submitted.
- **CORS & Input Bounds:** CORS enforces `ALLOWED_ORIGINS` (`403` on mismatch); body size caps at `4096` bytes (`413`), nicknames allow `[A-Za-z0-9 _.-]` (`2..18` chars), and scores must fit per-mission ceilings (`4500`, `5800`, `7200`) with elapsed run time `>= MIN_RUN_DURATION_MS`.

---

## 5. Performance & Accessibility Engineering

- **Payload Efficiency:** `wind1.wav` was resampled into a seamless `529,244`-byte (`~517 KiB`) `22050 Hz` mono loop (~90% smaller than the `5,168 KB` raw wave), `suryanagar.json` is compacted (`121,547` bytes), and `light-mask.png` is a `128x128` pure RGBA radial glow (`2,538` bytes vs `43,148` bytes).
- **Reduced Motion Support:** System `prefers-reduced-motion: reduce` auto-enables Calm Mode in `SaveManager`, disabling camera shakes/flashes, toning scene fades, slowing particle frequency, and suppressing heavy ambient snow/frost bursts.
- **Mobile Throttling:** Coarse-pointer / touch viewports automatically scale particle emitter intervals (`1.45x` delay) to preserve smooth frame rates on student laptops and phones.
