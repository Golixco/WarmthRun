# HACKATHON DEMO VIDEO SCRIPT — WARMTH RUN: THE LAST MILE

- **Total Target Runtime:** `2:55` (strictly under `3:00`)
- **Recording Target:** Local production build (`npm run build && npm run preview` on `http://localhost:4173`) + terminal showing real `vitest` / AWS SAM template & tests (never use fake AWS dashboards or mock screenshots).

---

## 0:00–0:20 — Hook: The Winter Freeze & Suryanagar Concept
- **Visual:** Start on **MainMenuScene** (`01-main-menu.png` live view: Aarav walking past warm streetlamps on Old Bazaar cobblestones while gentle winter snow drifts). Click **Start New Campaign** and advance through the 3 illustrated panels of **IntroScene**.
- **Narration:**
  > *"When a brutal midnight cold wave hits Suryanagar, warmth isn’t an abstract stat—it’s blankets, steaming khichdi, hot ginger chai, and neighbours checking on one another. Built from scratch in Phaser 4.3.0 and TypeScript, Warmth Run: The Last Mile puts you in the boots of community volunteer Aarav across a contiguous night city without a single generative AI line—every story, weight trade-off, and shortcut is handcrafted."*

---

## 0:20–1:20 — Core Gameplay: Satchel Prep, Exploration, Collisions & Interaction
- **Visual:**
  1. In **HubScene (Seva Kendra Depot)**, pack Supplies up to the **6-unit satchel weight limit** and launch **Mission 1: First Light**.
  2. Briefly walk north into the Seva Kendra building wall to show crisp tile collision, visit **Raju's Chai Stall** (`[E]`) for steam + speed boost, and sprint along Old Bazaar cobbles toward **Dadi Kamla**.
  3. Open **DialogueBox** (`[E]`), show Dadi Kamla's portrait, requirements (`1x Blanket + 1x Chai`), and complete the delivery.
  4. Fast cut to **Mission 2: Through the Fogline**, showing the barricaded Central Stone Bridge forcing a tactical detour south over the Wooden Plank Footbridge past drifting river fog to **Harish**, who physically clears the North Gate cart and bridge barrier.
- **Narration:**
  > *"Every run begins at Seva Kendra Depot, balancing 2-unit Thermal Blankets against 1-unit hot khichdi, handwarmers, and chai inside a 6-unit satchel. Built on a unified 112-by-66, 9-layer Tiled map, you navigate narrow bazaar alleys and detours around iced bridges—visiting Raju’s chai kettle for brisk-walk stamina, grabbing stranded Emergency Kits, and delivering tailored aid to eight distinct Suryanagar residents."*

---

## 1:20–1:50 — Signature Mechanic: The Warmth Ripple & Campaign Progression
- **Visual:** Show side-by-side or live capture of **The Warmth Ripple** triggering on delivery (`Dadi Kamla` -> **Community Warmth** jumps to `45%`) and culminating in **Mission 3: The Last Shelter** with Sister Asha lighting the **Grand Shelter Bonfire**.
- **Narration:**
  > *"Our signature mechanic is The Warmth Ripple. Each successful delivery visibly transforms Suryanagar: dark building windows turn flickering amber, cold streetlamps ignite warm halos, riverside fogbanks recede, shivers turn into heart emotes, synchronized D-Dorian musical stems layer in, and the Community Warmth Meter climbs toward Mission 3’s Grand Shelter Bonfire."*

---

## 1:50–2:25 — Serverless AWS Architecture & Verified Backend Implementation
- **Visual:** Show split screen (no fake AWS console screens):
  - Left: `backend/template.yaml` highlighting **1 Lambda Function (`nodejs22.x`, `arm64`, Function URL)** and **1 Provisioned `1 RCU / 1 WCU` DynamoDB Standard table** (`RetentionInDays: 7`).
  - Right: Terminal running `cd backend && npm run package:dist` showing `handler.mjs` build (`16.5kb`) and Vitest passing (`4 tests`: `POST /session/start`, `POST /score/submit` conditional write + `409` duplicate rejection, `GET /leaderboard` Top-10 sort, `403` CORS origin guard). Show **LeaderboardScene** running smoothly in offline fallback mode when `VITE_API_BASE_URL` is unset.
- **Narration:**
  > *"For global rankings under strict Free-Plan rules, our serverless backend uses a single AWS SAM template—one arm64 Node 22 Lambda Function URL and one provisioned 1-read, 1-write DynamoDB table with TTL sessions and zero NAT gateways or API Gateway costs. Conditional updates block duplicate submissions with HTTP 409, while offline fallback keeps the game 100% playable before deployment."*

---

## 2:25–2:50 — Tech Stack, Optimization & Cross-Device QA
- **Visual:** Quick cuts showing **PauseScene** (`Calm` Reduced Motion toggle & volume sliders), **Mobile `390x844` responsive touch controls**, and Playwright E2E terminal summary (`desktop-chrome` + `mobile-chrome` zero console errors).
- **Narration:**
  > *"Every asset passes through our deterministic compiler—night-grading Kenney and OpenGameArt CC0 packs alongside custom 16x20 animations, compacting map JSON and audio loops by over five megabytes, supporting Calm Reduced-Motion mode, and passing automated Vitest plus real-browser Playwright QA across desktop and mobile."*

---

## 2:50–3:00 — Outro & Open-Source Submission
- **Visual:** Return to **ResultsScene** (`Mission Complete`) overlaid with clean project card: **WARMTH RUN: THE LAST MILE** (`v1.0.0`, MIT + CC0), local run instructions (`npm run dev` / `sam deploy`), and repository reference.
- **Narration:**
  > *"That’s Warmth Run: The Last Mile—handcrafted, zero-AI, zero-cost-guarded, and ready to bring warmth to Suryanagar. Thanks for watching!"*
