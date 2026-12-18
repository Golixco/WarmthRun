# PROJECT BRIEF — WARMTH RUN: THE LAST MILE

## Vision & Identity
- **Title:** WARMTH RUN: THE LAST MILE
- **Tagline:** *"Every delivery brings the city a little closer to warmth."*
- **Genre:** Top-Down 2D Narrative Exploration, Light Strategy & Time-Management Indie Game
- **Platform:** Desktop & Modern Web Browsers (HTML5 / WebGL with Canvas Fallback)
- **Engine:** Phaser 4.3.0 ("Giedi") + TypeScript + Vite

## Setting: Suryanagar
On an unusually bitter, fog-bound winter night in the fictional Indian riverine town of **Suryanagar**, cold mist rolls off the canal and blankets three interconnected districts:
1. **Old Bazaar** — Narrow stone lanes, closed wooden shutters, decorative marigold fairy lights, Raju's steaming chai stall, and the **Seva Kendra Supply Depot**.
2. **Fogline** — The cold riverside ghat and stone bridges wrapped in dense mist, blocked shortcuts, and dim frost-rimmed streetlamps.
3. **Last Shelter** — The **Nayi Roshni Community Shelter** courtyard, surrounding tenements, and an unlit central bonfire hearth where the final and most critical deliveries take place.

The player steps into the shoes of **Aarav**, a community volunteer carrying a hand lantern and a finite-capacity satchel stocked with thermal blankets, hot khichdi dabbas, ginger chai flasks, and charcoal handwarmers.

## Core Pillar: Authored Humanity (Zero Generative AI)
*Warmth Run: The Last Mile* is a strictly authored indie game. Every NPC story, dialogue beat, neighbourhood detail, delivery puzzle, and audio/visual cue is intentionally crafted by human design — **no LLMs, AI chatbots, or generated NPC text** are used anywhere in the game.

## Signature Mechanic: The Warmth Ripple
Every completed delivery physically and emotionally transforms Suryanagar:
- Dark windows in surrounding buildings illuminate with warm amber light.
- Streetlights and hanging lanterns shift from icy cyan-slate to rich marigold gold.
- Nearby NPCs visibly react with gratitude animations, emotes, and new authored dialogue.
- Local winter fog thins and lifts around warmed blocks.
- Synchronized ambient music layers blossom from sparse cold wind into warm strings and hearth melody.
- The **Community Warmth Meter** rises across districts, unlocking shortcuts and culminating in igniting the Last Shelter bonfire.

## Phase Roadmap
- **Phase 1 (Current):** Complete playable vertical-to-horizontal foundation—architecture, handcrafted pixel-art tilesets/sprites, Tiled map of Suryanagar's 3 neighbourhoods, 9 Phaser 4 scenes, The Warmth Ripple system, multi-layer audio, local persistence, service abstractions, and verified production build.
- **Phase 2 (Planned):** Extended multi-night shift campaign, weather escalation events, optional AWS backend leaderboard & cloud save sync via `services/api` and `services/leaderboard`, expanded NPC stories, and accessibility presets.
