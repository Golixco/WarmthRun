# ASSET LICENSES — WARMTH RUN: THE LAST MILE

All assets bundled in **WARMTH RUN: THE LAST MILE** are either verified **CC0 1.0 Universal (Public Domain)** third-party assets from **Kenney** and **OpenGameArt**, or **MIT / Project-Original** pixel-art and harmonic stems authored specifically for Suryanagar.

## 1. Third-Party Open-Source Assets (CC0 1.0 Universal)

| Asset / Pack | Author | Source URL | License | Usage in Game |
| --- | --- | --- | --- | --- |
| **RPG Urban Pack** (`kenney-rpg-urban-packed.png`) | Kenney | https://kenney.nl/assets/rpg-urban-pack | CC0 1.0 Universal (Public Domain) | Base `16x16` 3/4 urban sidewalks, cobbles, canal walls, stairs, doors, windows, market produce stalls, benches, fences, street signs, trees & autos (color-graded to Suryanagar night palette in `suryanagar-tileset.png`). |
| **Fantasy UI Borders** (`panel-border-*.png`, `divider-fade-000.png`) | Kenney | https://kenney.nl/assets/fantasy-ui-borders | CC0 1.0 Universal (Public Domain) | NineSlice UI frames & ornamental dividers for `PixelPanel`, `HUDScene`, `DialogueBox`, `DepotModal`, menus, and overlays. |
| **Emote Pack (Pixel Style 1)** (`emote_*.png` → `emotes.png`) | Kenney | https://kenney.nl/assets/emote-pack | CC0 1.0 Universal (Public Domain) | `16x16` NPC floating quest, cold, speech, and warmed heart speech-bubble emotes. |
| **Smoke Particles** (`whitePuff00.png` → `fog-puff.png`) | Kenney | https://kenney.nl/assets/smoke-particles | CC0 1.0 Universal (Public Domain) | Soft winter fog-bank clouds (`fog-puff.png`) across Fogline and cold lanes. |
| **Light Masks** (`Inverted/circle_b.png`) | Kenney | https://kenney.nl/assets/light-masks | CC0 1.0 Universal (Public Domain) | Evaluated during prototyping; replaced in final release with a project-generated pure transparent `128x128` RGBA smooth radial falloff texture (`light-mask.png`) to eliminate indexed-corner blending artifacts. |
| **Kenney Pixel Fonts** (`kenpixel.ttf`, `kenpixel_mini.ttf`, `kenpixel_square.ttf`) | Kenney | https://kenney.nl/assets/kenney-fonts | CC0 1.0 Universal (Public Domain) | Crisp pixel-art headings and district arrival banners loaded via Phaser 4 `load.font` (with OTS `cmap` sentinel patched for browser font decoding). |
| **Jersey 15 & Jersey 20** (`Jersey15-Regular.ttf`, `Jersey20-Regular.ttf`) | Sarah Cadigan-Fried / Google Fonts | https://github.com/google/fonts/tree/main/ofl/jersey15 | SIL Open Font License 1.1 | Crisp pixel-aligned mixed-case UI typography for HUD labels, NPC nameplates, mission checklists, dialogue, and buttons loaded locally via Phaser 4 `load.font`. |
| **RPG Audio** (`footstep00..03.ogg`, `cloth1.ogg`, `handleSmallLeather.ogg`, `metalPot1.ogg`, `doorOpen_1.ogg`, `bookFlip1.ogg`) | Kenney | https://kenney.nl/assets/rpg-audio | CC0 1.0 Universal (Public Domain) | Real foley footsteps, satchel cloth/leather packing, dialogue page turns, chai kettle, and shortcut gate opening SFX. |
| **Interface Sounds** (`click1.ogg`, `rollover2.ogg`, `switch10.ogg`) | Kenney | https://kenney.nl/assets/interface-sounds | CC0 1.0 Universal (Public Domain) | Menu clicks, button hovers, and compass target toggle SFX. |
| **Jingle Sounds** (`jingles_STEEL02.ogg`, `jingles_PIZZA10.ogg`) | Kenney | https://kenney.nl/assets/jingle-sounds | CC0 1.0 Universal (Public Domain) | Delivery confirmation and neighbourhood/mission completion chimes. |
| **Wind Sound (`wind1.wav`)** | Luke.RUSTLTD | https://opengameart.org/content/wind1 | CC0 1.0 Public Domain | Ambient winter-night wind layer that softens dynamically as Suryanagar warms. |
| **Town Theme RPG (`TownTheme.mp3`)** | cynicmusic (`cynicmusic.com`) | https://opengameart.org/content/town-theme-rpg | CC0 1.0 Public Domain | Warm acoustic harp & recorder theme played in menus, Seva Kendra Depot, and Results screens. |

## 2. Project-Original Authored Assets (MIT / Project Original)

| Asset | Location | Authoring Method | License |
| --- | --- | --- | --- |
| Suryanagar Custom Tileset Rows (`18..19` merged into `suryanagar-tileset.png`) | `public/assets/tilesets/suryanagar-tileset.png` | Custom `16x16` pixel art (Seva Kendra sign, Raju's chai counter, marigold garlands, saffron-teal awning, rangoli, tulsi planter, clock-arch, wooden footbridge, seamless cobbles/slate/ghat steps, solid sandstone & terracotta walls/doors/shutters, shelter brickwork) matched to Kenney `RPG Urban Pack` proportions | MIT / Project Original |
| Volunteer Aarav Spritesheet (`16x20`, 4 dirs × 8 frames) | `public/assets/sprites/player-aarav.png` | Custom pixel-art spritesheet featuring winter jacket, delivery backpack, saffron scarf, hand lantern, walk, idle, interact, and deliver animations | MIT / Project Original |
| Winter city scenery and effects | `public/assets/tilesets/winter-streets.png`, `winter-scenery.png`, `canal.png`, `winter-fx.png` | Original pixel art for street paving, rangoli, market stalls, rooflines, trees, lanterns, river animation and player effects. Rebuild from `scripts/winter-art.mjs` using `node scripts/generate-assets.mjs --winter`. | MIT / Project Original |
| Suryanagar NPCs Spritesheet (`16x20`, 8 NPCs × 8 frames) | `public/assets/sprites/npcs-sheet.png` | Custom pixel-art NPC sheets (Dadi Kamla, Imran Bhai, Meera & Kabir, Harish, Masterji Dev, Sister Asha, Raju, Kavita) with cold shiver, idle shift, talk, and warmed states | MIT / Project Original |
| World Reactive Props, Glow Masks & Supply Icons / Portraits | `public/assets/sprites/world-props.png`, `ui-icons.png`, `particles.png`, `public/assets/ui/light-mask.png` | Custom `16x24` lamps/windows/bonfire/carts/samovar, `128x128` smooth RGBA radial light falloff (`light-mask.png`), & `32x32` supply icons/portraits | MIT / Project Original |
| Suryanagar 9-Layer Tiled Map (`112x66`) | `public/assets/maps/suryanagar.json` | Hand-designed layered Tiled JSON map (`Ground`, `Roads`, `BuildingBase`, `Decorations`, `Foreground`, `Collision`, `Lighting`, `Interactive`, `Navigation`) | MIT / Project Original |
| Adaptive D-Dorian Harmonic Stems & Ripple Chime | `public/assets/audio/music_layer*.wav`, `sfx_ripple.wav` | Synchronized 16-second harmonic stems controlled by `AudioManager` | MIT / Project Original |
| Branding & Favicon SVGs | `public/branding/`, `public/favicon/` | Original vector emblem authored for the project | MIT / Project Original |

## 3. Runtime Code Libraries
- **Phaser 4.3.0** — MIT License (Phaser Studio Inc., `node_modules/phaser/LICENSE.md`).
- **Vite 8.x & TypeScript 7.x** — Build and type-checking tooling only.
- **Note on `phaser-pixui` evaluation:** `phaser-pixui@0.3.1` (MIT, peer `phaser@^4.0.0`) was installed and evaluated during development. Because its `Text` node relies on `BitmapText` (which omits Unicode punctuation used in our authored Indian narrative dialogue such as `—` and `’`), we chose Phaser 4's native `NineSlice` paired with Kenney CC0 `Fantasy UI Borders` and `kenpixel_mini.ttf` via `this.load.font`, and removed `phaser-pixui` from dependencies.
