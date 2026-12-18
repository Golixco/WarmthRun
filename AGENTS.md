# AGENTS.md — Engineering Standards & Project Rules

This document defines the permanent architectural rules, coding conventions, visual standards, and Phaser 4.3.0 technical requirements for **WARMTH RUN: THE LAST MILE**.

---

## 1. Non-Negotiable Engine Rules (Phaser 4.3.0)
- **Phaser 4.3.0 Only:** Never use removed Phaser 3 APIs (`preFX`, `postFX`, `Phaser.FX`, `setPipeline`, `PostFXPipeline`, `Light2D`, `BitmapMask`, `createBitmapMask`, `setMask` in WebGL, `setTintFill`, `Phaser.Geom.Point`, `Phaser.Math.PI2`, `Phaser.Structs.Set`, `this.tweens.timeline()`, `ParticleEmitterManager`, `createEmitter`).
- **Phaser 4 Idioms:**
  - Use `obj.enableFilters()` + `obj.filters.internal` / `obj.filters.external`, guarded by `this.renderer.type === Phaser.WEBGL`.
  - Use `this.lights.enable()` + `obj.setLighting(true)` behind a WebGL guard.
  - Use `setTint(color).setTintMode(Phaser.TintModes.FILL)` instead of `setTintFill`.
  - Use `Phaser.Math.Vector2` instead of `Phaser.Geom.Point`, and `Phaser.Math.TAU` (`2 * Math.PI`) / `Phaser.Math.PI_OVER_2`.
  - Always call `scene.add.existing(this)` inside custom `Phaser.GameObjects.Sprite` subclasses (and call `super.preUpdate(time, delta)` if overriding `preUpdate`).
  - Use Phaser event constants (`Phaser.Scenes.Events.*`, `Phaser.Input.Events.*`, `Phaser.Sound.Events.*`, `Phaser.Loader.Events.*`) instead of magic strings.
  - Clean up every listener attached to persistent emitters (`this.events`, `this.registry.events`, `this.scale`, `this.sound`, `this.game.events`, cross-scene emitters) inside `Phaser.Scenes.Events.SHUTDOWN`.
- **No Generative AI:** Never integrate LLM APIs, AI dialogue generators, or runtime AI chatbots. All narrative, dialogue, and mission progression must remain handcrafted and deterministic.

---

## 2. Software Architecture & Code Conventions
- **Strict TypeScript:** All game logic in `src/` must compile cleanly under strict TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `strictNullChecks`).
- **Modular Separation:** Keep scenes slim orchestration layers. Business rules, simulation state, persistence, audio mixing, and ripple effects belong in dedicated managers/systems under `src/game/managers/`, `src/game/systems/`, `src/game/entities/`, and `src/services/`. Never create a monolithic `game.ts`.
- **Typed Domain Models:** Share domain types via `src/game/types/` (`DistrictId`, `SupplyType`, `MissionDefinition`, `NpcDefinition`, `WarmthRippleEvent`, `SaveData`, etc.).
- **Pure Logic Testability:** Core stateful managers (`InventoryManager`, `MissionManager`, `ScoreManager`, `WarmthSystem`, `SaveManager`) must avoid hard dependencies on browser DOM globals where possible (or take clean storage adapters) so Vitest unit tests run deterministically in Node.
- **Documentation Integrity:** Preserve comments and docstrings when refactoring; document non-obvious *why* rather than trivial *what*.

---

## 3. Visual & Audio Direction
- **Perspective & Grid:** 3/4 top-down pixel art on a coherent `16x16` tile grid (`1280x720` canvas with integer `3x` world camera zoom in `GameplayScene`, `1x` crisp HUD in `HUDScene`), combining night-graded Kenney CC0 `RPG Urban Pack` tiles with custom Suryanagar `16x16` architecture and `16x20` character sprites.
- **Palette Discipline (Suryanagar Night & Amber):**
  - Cold Night Shadows: `#0b1021`, `#131b33`, `#1b2745`
  - River & Winter Mist: `#234759`, `#3b6e82`, `#8ec4db`
  - Urban Stone & Terracotta: `#4b4352`, `#78564c`, `#a34d3b`
  - Warmth & Amber Glow: `#e68a2e`, `#ffb74d`, `#ffd166`, `#fff2bd`
- **No Placeholder Primitives:** Never build world characters, architecture, tiles, or props out of flat colored rectangles or circles. All visible entities and terrain must render from pixel-art sprite sheets, tilesets, and cohesive UI frames (with particle/light overlays adding atmosphere).
- **Audio Layering:** Ambient music must respond continuously to Community Warmth via synchronized looping stems controlled by `AudioSettingsManager` and `MusicController`.

---

## 4. Verification Standards
Before marking any milestone complete:
1. Run `npm run typecheck` with zero errors.
2. Run `npm test` with all unit tests passing.
3. Run `npm run build` and verify the production bundle outputs cleanly.
4. Launch the live dev/preview server and inspect rendered scenes in a real browser, checking console logs for zero runtime errors or missing-asset warnings.
