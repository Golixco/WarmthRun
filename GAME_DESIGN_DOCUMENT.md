# GAME DESIGN DOCUMENT — WARMTH RUN: THE LAST MILE

## 1. Vision & Setting
> *"Every delivery brings the city a little closer to warmth."*

**Warmth Run: The Last Mile** takes place during a bitter cold wave across **Suryanagar**, an atmospheric riverine Indian city rendered in `16x16` pixel art (`3/4` top-down perspective, `3x` world zoom inside a crisp `1280x720` frame). Rather than arcade combat, gameplay centers on logistical choices, neighbourhood exploration, overcoming winter hazards, and visibly transforming cold districts into glowing hubs of community care.

---

## 2. Primary Gameplay Loop
1. **Plan at Seva Kendra Depot (`HubScene` / `DepotModal`):** Review mission briefs, advisories, and pack up to **6 satchel weight units**.
2. **Navigate Suryanagar (`112x66` Contiguous Tiled Map):** Move using `WASD`/Arrows (or virtual thumbstick on mobile), hold `Shift` (or touch `RUN`) to brisk-walk, and follow the dynamic directional `CompassIndicator` (`Q`/`Tab` cycles tracked objective).
3. **Collect & Refuel:** Pick up stranded supply crates/kits in the field and visit **Raju's Chai Stall** (`+Ginger Chai` + speed/stamina boost) or return to **Kavita at Seva Kendra Depot** to swap supplies mid-shift.
4. **Deliver Warmth (`E` / `Space` / `USE`):** Approach residents or frozen signal braziers, read short handcrafted conversations, and hand over matching supplies to trigger **The Warmth Ripple**.
5. **Unlock & Score:** Complete core objectives to unlock the next mission (`M1 -> M2 -> M3`), chase optional objectives and route-efficiency bonuses (`parDistancePx`), unlock Honours badges, and submit guest scores to the ledger.

---

## 3. Suryanagar Districts & World Geography

| District | Map Span (Tiles) | Atmosphere & Landmarks | Base Fog Alpha |
| --- | --- | --- | :---: |
| **Old Bazaar** | `x: 0..36` | Sandstone colonnades, marigold stalls, Seva Kendra Depot, Raju's Night Chai Stall, Bazaar Clock-Arch | `0.24` |
| **Fogline** | `x: 37..74` | Surya Canal, iced stone central bridge, alternate wooden plank South Footbridge, ferry ghats, dense mist | `0.64` |
| **Last Shelter** | `x: 75..111` | East terrace steps, Nayi Roshni Courtyard hall, frozen signal braziers, Grand Shelter Bonfire | `0.44` |

---

## 4. Campaign Missions (3 Authored Shifts)

### Mission 1: First Light (`mission_1_first_light` — Old Bazaar)
- **Weather:** Cold Winter Night (`180s` limit, par distance `1450 px`, `north_gate_cart` sealed).
- **Starter Pack (`5/6` wt):** `1x Blanket`, `1x Khichdi`, `1x Chai`, `1x Warmer`.
- **Core Objectives:**
  - *Comfort Dadi Kamla* (`(14, 14)`): `1x Blanket` + `1x Chai` (`+45%` warmth, `+280 pts`)
  - *Relieve Watchman Imran* (`(33, 27)`): `1x Khichdi` + `1x Warmer` (`+45%` warmth, `+280 pts`)
- **Optional Objectives:**
  - *Recover Lost Alley Parcel* (`(11, 42)`, pickup `+5%` warmth, `+180 pts`)
  - *Light Spice Market Brazier* (`(32, 16)`, beacon `+5%` warmth, `+200 pts`)

### Mission 2: Through the Fogline (`mission_2_fogline` — Surya Canal)
- **Weather:** Dense River Fog (`210s` limit, par distance `2700 px`, carries over Old Bazaar warmed state; `central_bridge_barrier` & `north_gate_cart` block direct central/east paths until cleared!).
- **Starter Pack (`5/6` wt):** `1x Blanket`, `2x Khichdi`, `1x Chai`.
- **Core Objectives:**
  - *Recover Canal Emergency Kit* (`(47, 46)`, via South Footbridge at `y=50`): `+15%` warmth, `+220 pts`
  - *Warm Meera & Little Kabir* (`(46, 17)`, West Ferry Ghat): `1x Blanket` + `1x Khichdi` (`+38%` warmth, `+350 pts`)
  - *Aid Harish & Clear Gates* (`(69, 24)`, East Fogline): `1x Khichdi` + `1x Chai` (`+37%` warmth, `+380 pts`, physically removes both `north_gate_cart` & `central_bridge_barrier` colliders!)
- **Optional Objective:**
  - *Relight West Ghat Beacon* (`(50, 26)`): `+10%` warmth, `+260 pts`

### Mission 3: The Last Shelter (`mission_3_last_shelter` — Nayi Roshni Courtyard)
- **Weather:** Strong Cold Wind (`240s` limit, par distance `2950 px`, carries over Old Bazaar & Fogline warmth; exposed lanes push back lightly—Ginger Chai counters headwinds).
- **Starter Pack (`6/6` wt):** `2x Blanket`, `1x Khichdi`, `1x Warmer`.
- **Core Objectives:**
  - *Warm Masterji Dev* (`(88, 15)`): `1x Blanket` + `1x Warmer` (`+35%` warmth, `+400 pts`)
  - *Collect Shelter Emergency Kit* (`(85, 25)` — fits in satchel once initial weight drops!): `+15%` warmth, `+240 pts`
  - *Ignite the Last Shelter Hearth* (`(95, 34)`, Sister Asha): `1x Blanket` + `1x Khichdi` + `1x Emergency Kit` (`+40%` warmth, `+550 pts`, ignites **Grand Shelter Bonfire**!)
- **Optional Objective:**
  - *Light Terrace Signal Brazier* (`(102, 26)`): `+10%` warmth, `+300 pts`

---

## 5. Supplies & Weighted Satchel (`Max Weight: 6`)

| Item | Short Name | Weight | Warmth Value | Gameplay Role |
| --- | --- | :---: | :---: | --- |
| **Thermal Blanket** | `Blanket` | `2` | `120` | High-weight core warmth for vulnerable residents |
| **Hot Khichdi Dabba** | `Khichdi` | `1` | `95` | Light hot meal ration |
| **Ginger Chai Flask** | `Chai` | `1` | `80` | Dual-use: deliver to NPCs OR sip from Inventory `[I]` / Raju's stall for **+22s sprint & wind-resistance boost** |
| **Charcoal Handwarmer** | `Warmer` | `1` | `85` | Portable heat source for night watchmen & readers |
| **Emergency Warmth Kit** | `Emg Kit` | `1` | `165` | Field-collected special kit required for Mission 3's final courtyard delivery |

---

## 6. Signature System — The Warmth Ripple
Whenever a delivery or signal brazier succeeds at world position `(x, y)`:
1. **Concentric Amber Shockwave & Sparks:** Smooth warm expanding wave and rising golden embers (`RippleEffects`, disabled/softened under Calm Reduced Motion mode).
2. **Illuminated Windows:** Cold slate shop/house windows inside the ripple radius flip to warm glowing `window_lit` animation frames.
3. **Streetlights Rekindle:** Iron streetlamps shift from dim blue frost to warm saffron glow + WebGL `PointLight` illumination.
4. **Fog Dispersion:** Local `fog-puff` cloud banks inside the district fade outward and soften (`WeatherLightingSystem`).
5. **NPC Transformation:** Resident stops shivering, switches to warmed idle pose, pops a heart speech emote, and unlocks grateful dialogue lines.
6. **Harmonic Musical Evolution:** `AudioManager` crossfades synchronized D-Dorian layers upward with Community Warmth (`Wind Drone -> Kalimba Pulse -> Warm Strings -> Hearth Melody`).
7. **Community Warmth Meter & Bonfire:** HUD meter updates cleanly; Mission 3's climax ignites `BonfireProp` in Nayi Roshni Courtyard.

---

## 7. Volunteer Honours (5 Achievements)
1. **First Delivery** — Complete your first winter supply delivery in Suryanagar.
2. **Helping Hand** — Complete an optional assistance objective for a neighbourhood.
3. **Fog Navigator** — Master the alternate ghat route and clear Mission 2: Through the Fogline.
4. **Warmth Keeper** — Raise Suryanagar's Community Warmth meter to `75%` or higher.
5. **City Guardian** — Complete all three campaign missions and ignite Nayi Roshni's bonfire.

---

## 8. Controls & Accessibility
- **Desktop:** `W A S D` or `Arrow Keys` move · `Shift` brisk walk · `E` or `Space` interact/deliver · `I` satchel · `O` objectives · `Q` / `Tab` cycle compass target · `Esc` / `P` pause.
- **Mobile / Touch:** Left responsive analog pad + right `RUN` / `USE` / `I` / `II` buttons (`Pad` HUD button toggles visibility manually; hidden automatically behind dialogues/modals).
- **Accessibility:** `Calm` Reduced Motion toggle (syncs with OS `prefers-reduced-motion: reduce`), `Mute` toggle, independent Master/Music/SFX volume controls.
