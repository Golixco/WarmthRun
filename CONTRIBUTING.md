# CONTRIBUTING TO WARMTH RUN: THE LAST MILE

Thank you for helping improve **WARMTH RUN: THE LAST MILE**! Before writing code or editing assets, read [`AGENTS.md`](AGENTS.md) in full—it contains binding Phaser `4.3.0` engine rules and project standards.

---

## 1. Non-Negotiable Engineering Rules

- **Phaser `4.3.0` Idioms Only:**
  - Never call removed Phaser 3 APIs (`preFX`, `postFX`, `Phaser.FX`, `setPipeline`, `setTintFill`, `Phaser.Geom.Point`, `Phaser.Math.PI2`, `createEmitter`, `this.tweens.timeline`).
  - Guard all `this.lights`, `PointLight`, and `.enableFilters()` calls behind `this.renderer.type === Phaser.WEBGL`.
  - Clean up every persistent scene/event listener inside `Phaser.Scenes.Events.SHUTDOWN`.
- **No Generative AI:** Never integrate runtime LLM APIs or generated NPC dialogue. Story beats, items, and dialogue live exclusively in `src/game/data/`.
- **Strict TypeScript & Separation of Concerns:** Keep scenes lightweight orchestration shells; put domain rules in `src/game/managers/` and `src/game/systems/`.

---

## 2. Development Setup

```powershell
npm install
npm run generate:assets   # Recompiles spritesheets, tileset, 9-layer Tiled map & audio
npm run dev               # Vite dev server at http://localhost:5173
```

### Modifying Pixel Art or World Map
Visual spritesheets (`player-aarav.png`, `npcs-sheet.png`, `world-props.png`, `ui-icons.png`), UI masks (`light-mask.png`), compacted map JSON (`public/assets/maps/suryanagar.json`), and synthesized harmonic loops are deterministically generated from [`scripts/generate-assets.mjs`](scripts/generate-assets.mjs) plus licensed source assets in `assets_source/`.
Whenever changing `scripts/generate-assets.mjs` or adding third-party files:
1. Run `npm run generate:assets` and inspect results in-browser.
2. Record exact author, source URL, and CC0 / MIT license inside [`ASSET_LICENSES.md`](ASSET_LICENSES.md).

---

## 3. Verification Checklist (Required Before PR / Release)

Every change must pass all checks cleanly:

```powershell
# 1. Frontend strict types, unit tests & production build
npm run typecheck
npm test
npm run build

# 2. Serverless backend types, esbuild bundle & handler tests
cd backend
npm run package:dist
cd ..

# 3. Real-browser Playwright Desktop (1280x720) & Mobile (390x844 touch) QA on dist/
npm run test:e2e
```

Also ensure:
- Zero AWS credentials or `.env` files are committed (`.gitignore` excludes `.env`, `backend/dist/` SAM artifacts, and test outputs).
- UI layouts remain legible across Desktop (`1280x720`) and Mobile touch (`390x844`) with working Reduced Motion behavior.
