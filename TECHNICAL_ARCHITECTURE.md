# TECHNICAL ARCHITECTURE — WARMTH RUN: THE LAST MILE

## 1. Stack Overview
- **Game Engine:** Phaser `4.3.0` (`Phaser.AUTO` with WebGL primary + graceful Canvas fallback guards)
- **Language:** TypeScript `7.1.x` (`strict: true`)
- **Bundler / Dev Server:** Vite `8.4.x`
- **Test Runner:** Vitest `5.1.x`
- **DOM/CSS Overlay:** Lightweight responsive wrapper (`index.html` + `src/styles/main.css`) hosting `#game-container` and optional accessible status/controls framing.

---

## 2. Directory Structure

```text
WARMTH RUN/
├── public/
│   ├── assets/
│   │   ├── audio/          # Synchronized music stems + SFX (.wav)
│   │   ├── maps/           # Tiled JSON map (suryanagar.json)
│   │   ├── sprites/        # Character sheets, props, UI frames, particles (.png)
│   │   └── tilesets/       # Coherent 32x32 Suryanagar pixel tileset (.png)
│   ├── branding/           # Game emblem / banner SVG
│   └── favicon/            # Favicon SVG
├── scripts/
│   └── generate-assets.mjs # Deterministic pixel-art + DSP audio + Tiled map compiler
├── src/
│   ├── main.ts             # Entrypoint creating Phaser.Game + HMR cleanup
│   ├── styles/
│   │   └── main.css        # Full-viewport midnight backdrop & crisp pixel canvas CSS
│   ├── utils/
│   │   ├── constants.ts    # Palette constants, scene keys, storage keys, balance config
│   │   └── math.ts         # Deterministic distance, clamping, formatting helpers
│   ├── services/
│   │   ├── api/
│   │   │   ├── ApiClient.ts          # Abstract backend interface + HTTP/stub impl for Phase 2 AWS
│   │   │   └── AwsSyncService.ts     # Cloud save / telemetry contract (Phase 2 stub)
│   │   └── leaderboard/
│   │       └── LeaderboardService.ts # Local/AWS-ready shift ranking service
│   └── game/
│       ├── config/
│       │   └── gameConfig.ts         # Phaser.Types.Core.GameConfig (1280x720, pixelArt, Arcade, maxLights)
│       ├── types/
│       │   └── index.ts              # Strongly typed interfaces for Missions, Supplies, Warmth, SaveData
│       ├── data/
│       │   ├── supplies.ts           # Authored supply items (weights, warmth bonus, descriptions)
│       │   ├── districts.ts          # Suryanagar neighbourhood metadata (Old Bazaar, Fogline, Last Shelter)
│       │   ├── npcs.ts               # Authored NPC profiles, coordinates, dialogue & post-delivery lines
│       │   └── missions.ts           # Authored 6-delivery progression & shortcut unlocks
│       ├── managers/
│       │   ├── SceneTransitionManager.ts # Smooth camera fades & scene lifecycle helpers
│       │   ├── AssetManifest.ts          # Centralized key/path definitions for PreloadScene
│       │   ├── InventoryManager.ts       # Satchel capacity, pack/consume/restock logic
│       │   ├── MissionManager.ts         # Mission tracking, delivery validation, shortcut triggers
│       │   ├── ScoreManager.ts           # Delivery points, streak combo, speed bonus, rank calculation
│       │   ├── AudioManager.ts           # Volume settings + 4-stem adaptive Warmth Ripple music crossfader
│       │   └── SaveManager.ts            # LocalStorage persistence with schema versioning
│       ├── entities/
│       │   ├── Player.ts                 # Arcade Sprite with 4-dir animation, lantern glow & brisk walk
│       │   ├── NpcEntity.ts              # Depth-sorted NPC with state visuals (cold vs warmed) & emote bob
│       │   └── WorldProp.ts              # Lanterns, windows, bonfires, chai steam, & movable obstacles
│       ├── systems/
│       │   ├── WarmthRippleSystem.ts     # Coordinates the 6-part Warmth Ripple response across world & audio
│       │   ├── WeatherLightingSystem.ts  # Dynamic WebGL lights, ambient tint, PointLights, fog & frost particles
│       │   ├── InteractionSystem.ts      # Proximity detection, Depot restock, Chai refill, & dialogue triggers
│       │   └── WorldMapBuilder.ts        # Parses Tiled JSON layers, sets collisions & spawns typed objects
│       ├── physics/
│       │   └── CollisionSetup.ts         # Arcade Physics colliders, layer rules, and obstacle unblocking
│       ├── effects/
│       │   └── RippleEffects.ts          # Expanding amber shockwave rings, ember bursts & floating toasts
│       ├── ui/
│       │   ├── DialogueBox.ts            # Authored bottom dialogue & delivery confirmation widget
│       │   ├── PixelPanel.ts             # NineSlice / pixel-framed panel & button factories
│       │   └── CompassIndicator.ts       # Subtle edge/HUD pointer toward active mission recipient
│       └── scenes/
│           ├── BootScene.ts
│           ├── PreloadScene.ts
│           ├── MainMenuScene.ts
│           ├── IntroScene.ts
│           ├── HubScene.ts
│           ├── GameplayScene.ts
│           ├── HUDScene.ts
│           ├── PauseScene.ts
│           └── ResultsScene.ts
└── tests/
    └── ...                   # Vitest unit tests for core managers & systems
```

---

## 3. Scene Lifecycle & Data Flow
1. `BootScene` initializes `SaveManager` and `AudioManager` preferences into `this.registry`, then launches `PreloadScene`.
2. `PreloadScene` loads `AssetManifest` assets (tileset, character/prop/UI spritesheets, Tiled map JSON, 4 adaptive music stems, and SFX) with an atmospheric lantern loading bar, registers global sprite animations, and starts `MainMenuScene`.
3. `MainMenuScene` displays the animated Suryanagar night skyline. Clicking **Begin Night Shift** enters `IntroScene` (new shift) or `HubScene` (returning).
4. `IntroScene` presents 3 authored narrative beats introducing the cold snap in Suryanagar, then transitions to `HubScene`.
5. `HubScene` (Seva Kendra Depot) lets the volunteer pack their satchel (up to 6 capacity units) and review neighbourhood assignments before transitioning to `GameplayScene`.
6. `GameplayScene` builds the `suryanagar` tilemap, sets up `WeatherLightingSystem`, `WarmthRippleSystem`, `InteractionSystem`, and player physics, and runs `HUDScene` in parallel (`this.scene.launch('HUDScene')`).
7. `HUDScene` subscribes to `GameplayScene` events (and cleans up all listeners on `Phaser.Scenes.Events.SHUTDOWN`) to render the Community Warmth Meter, Satchel Strip, Mission Card, Timer, and Score.
8. Pressing `Esc` or `P` pauses `GameplayScene` & `HUDScene` and launches `PauseScene` with resume, district overview, and audio sliders.
9. Completing all 6 deliveries (or shift expiration) stops `HUDScene` and transitions to `ResultsScene`, persisting stats via `SaveManager` and recording a shift entry in `LeaderboardService`.

---

## 4. Phaser 4 Rendering & WebGL Safety
- Game config enables `pixelArt: true` and `render: { maxLights: 24 }`.
- `GameplayScene` uses integer `setZoom(3)` on a `1280x720` viewport over a cohesive `16x16` world grid (`112x66` tiles = `1792x1056` px), while `HUDScene` renders crisp UI at `zoom = 1` using Kenney `Fantasy UI Borders` NineSlice frames and `KenneyMini` / `KenneyPixel` fonts loaded via `this.load.font`.
- The Tiled map (`suryanagar.json`) separates `Ground`, `Roads`, `BuildingBase`, `Decorations`, `Foreground` (depth `2200` for roof eaves & arches above characters), `Collision`, `Lighting`, `Interactive`, and `Navigation` layers.
- All `this.lights` calls, `PointLight` additions, and `enableFilters()` calls are explicitly guarded with `this.renderer.type === Phaser.WEBGL`, ensuring safe degradation under Canvas fallback.
- `phaser-pixui` (`0.3.1`, peer `phaser@^4.0.0`) was evaluated for HUD layout; because its `Text` component requires `BitmapText` (missing extended Unicode glyphs used in authored dialogue), native Phaser 4 `NineSlice` + Kenney CC0 `Fantasy UI Borders` + `this.load.font` TrueType pixel fonts are used instead.

---

## 5. Future AWS Backend Integration (Phase 2)
`src/services/api/ApiClient.ts` and `src/services/leaderboard/LeaderboardService.ts` define clean async contracts (`submitShiftResult`, `fetchGlobalLeaderboard`, `syncVolunteerProfile`) backed by local persistence in Phase 1. Phase 2 swaps in Amazon API Gateway + AWS Lambda + DynamoDB endpoints via environment variables (`VITE_API_BASE_URL`) without changing any Phaser scene code.
