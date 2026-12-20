<p align="center">
  <img src="public/branding/warmth-run-emblem.svg" width="320" alt="Suryanagar Volunteer Corps lantern emblem">
</p>

# Warmth Run: The Last Mile

**[Play in your browser](https://warmthrun.golixco.com)** · [Controls](#controls) · [Campaign](#campaign) · [Run locally](#run-locally) · [Developer guide](#developer-guide)

> “My hands are too stiff to tie up the last marigold baskets before the wind picks up.”
>
> — Dadi Kamla, Old Bazaar

You play Aarav, a volunteer on the night shift in Suryanagar. Dadi Kamla needs a blanket and ginger chai. Imran is still on watch at the Clock-Arch. You could take the shortest route to him, or light the market brazier on the way and race the clock for a bonus.

**Warmth Run** is a single-player pixel-art delivery game for desktop and mobile browsers. Each delivery sends a **Warmth Ripple** down the street. Lamps come on, fog thins around the recipient, and new layers join the music as the neighbourhood warms up.

## Your first delivery

1. Choose a nickname, start a new campaign and select **First Light**.
2. Choose **Recommended Mission Pack**, then **Launch Mission 1**. A blanket, chai, khichdi and a handwarmer weigh **5 of 6 units**. You have everything for both deliveries and room for one small item.
3. Follow the amber route to Dadi Kamla at the flower stalls. Interact once to speak and again to deliver. Watch the windows around her light up.
4. Check the next stop on the minimap. **Finish any optional tasks before your last required delivery.** The mission ends as soon as all required tasks are complete.

If you drink the chai for its 22-second speed boost, you’ll need another flask for Dadi Kamla. Track her delivery, return to Seva Kendra depot and choose **Pack for Dadi Kamla** to add just the missing supplies.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | `WASD` or arrow keys | Drag the left stick |
| Sprint | Hold `Shift` while moving | Push the stick to the edge or hold **Run** |
| Talk, deliver or pick up | `E` or `Space` | Tap the action button on the right |
| Choose a destination | Click a checklist row or cycle with `Q` or `Tab` | Tap the top-left mission card, then choose a task |
| Check supplies | `I` | **Bag** |
| Read objective details | `O` | **Goals** |
| Pause or change settings | `Esc` or `P` | **Pause** |

On a phone, hold the device sideways. The game requests fullscreen landscape where supported. The mission list slides back after you choose a task. Tap outside it to keep your current destination.

The **circular minimap** sits at the lower left on desktop and beneath the shortcuts on mobile. The white arrow shows where you face. Follow the amber line around blocked crossings to the diamond. If the destination is beyond the map edge, an amber arrow points towards it.

Open **Pause** to adjust music, effects and master volume or turn on reduced motion.

## Campaign

| Mission | Starting time | Route | Optional Ember Relay |
| --- | ---: | --- | --- |
| **1 · First Light** | 3:00 | Cross Old Bazaar to help Dadi Kamla and Imran. Look for a lost parcel in the south. | Spice Market → Imran in **20s** for **+200** |
| **2 · Through the Fogline** | 3:30 | Take the South Footbridge for the emergency kit. Help Meera and Kabir, then reach Harish to reopen the crossings. | West Ghat → Harish in **24s** for **+300** |
| **3 · The Last Shelter** | 4:00 | Deliver to Masterji Dev to free up space for the kit. Bring it to Sister Asha at the courtyard hearth. | Terrace → Sister Asha in **15s** for **+450** |

**To start a relay**, light the district’s brazier before helping its recipient. You get six seconds of extra speed and the route switches to that delivery. If the relay timer runs out, you can still finish the mission.

**To improve your score**, plan a short route and save time. Your second delivery of the shift earns a 15% streak bonus. Finish the shift successfully for six extra points per second left on the clock.

<details>
<summary><strong>Gallery</strong> · Early builds of Old Bazaar and Fogline</summary>

| At the flower stalls | Along the canal |
| --- | --- |
| ![Aarav speaks with Dadi Kamla at the flower stalls](docs/screenshots/02b-dialogue-clean.png) | ![Aarav follows the canal through Fogline](docs/screenshots/04b-fogline-gameplay.png) |

These captures predate the circular minimap and the mobile mission list.

</details>

## Saves and scores

Choose a public nickname of **2–18 characters**. Start with a letter or number. You can also use spaces, dots, underscores and hyphens. **Switch player** lets people share one browser while keeping separate campaign checkpoints.

- **Progress stays in this browser.** Return with the same nickname to continue. Clearing site data removes local saves.
- **Each name gets one leaderboard spot.** Your best single mission score counts. Ties favour higher Community Warmth, then the earlier result, then alphabetical order. Capitalisation and extra spaces do not create separate entries.
- **Shared scores are optional.** A configured AWS backend supplies the global top ten. The game falls back to local results if the service is unavailable. Nicknames are public guest labels, so anyone can use the same name.

## Run locally

Use **Node.js 24.x** and npm. Node.js 22.x also works from version 22.12 onwards. The repository includes the playable assets. You can run the entire campaign without an AWS account.

```sh
git clone https://github.com/Golixco/WarmthRun.git
cd WarmthRun
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173) or the address Vite prints. For a phone on the same Wi-Fi network, use Vite’s **Network** address.

## Developer guide

The game uses **Phaser 4.3.0**, strict **TypeScript** and **Vite**. The world uses 16 × 16 tiles and a 3× gameplay camera. A separate HUD scene keeps the interface at 1×.

### Where to make a change

| Task | Start here |
| --- | --- |
| Edit a delivery, timer or conversation | [Missions](src/game/data/missions.ts) · [Characters](src/game/data/npcs.ts) · [Supplies](src/game/data/supplies.ts) |
| Adjust tracking, packing or scoring | [MissionManager](src/game/managers/MissionManager.ts) · [InventoryManager](src/game/managers/InventoryManager.ts) · [ScoreManager](src/game/managers/ScoreManager.ts) |
| Trace the route from the world to the map | [RouteGuide](src/game/systems/RouteGuide.ts) · [GameplayScene](src/game/scenes/GameplayScene.ts) · [Minimap](src/game/ui/Minimap.ts) |
| Change the interface | [Desktop HUD](src/game/ui/DesktopHud.ts) · [Touch HUD](src/game/ui/TouchHud.ts) · [Styles](src/styles/main.css) |
| Tune a delivery’s effects | [WarmthRippleSystem](src/game/systems/WarmthRippleSystem.ts) · [AudioManager](src/game/managers/AudioManager.ts) |
| Follow a score from the browser to storage | [Ranking rules](shared/players.ts) · [LeaderboardService](src/services/leaderboard/LeaderboardService.ts) · [Lambda handler](backend/src/handler.ts) · [DynamoDB store](backend/src/store.ts) |

### Build and test

Run these commands from the repository root. The root test suite includes backend tests, so install both sets of dependencies. The Playwright projects use **Google Chrome** for desktop and emulated touch devices.

```sh
npm ci
npm --prefix backend ci
npm run typecheck
npm test
npm run build
npm run test:e2e
```

- `npm run preview` serves the production build from `dist/`.
- `npm run test:e2e` starts a preview server on port 4173 by default. Set `WARMTH_SCREENSHOTS=test-results/screenshots` in your environment to keep captures out of the tracked gallery.
- `npm --prefix backend run package:dist` builds the Lambda handler and runs the backend tests.
- `npm run generate:assets` rebuilds generated files under `public/assets/`. Run it when changing the [asset generator](scripts/generate-assets.mjs) or its source art.

### Connect the shared leaderboard

Leave `VITE_API_BASE_URL` empty for local play. To enable shared scores, deploy the [SAM template](backend/template.yaml) using the [AWS deployment guide](AWS_DEPLOYMENT.md). Set `AllowedOrigin` to the exact frontend origin, including the port for local development.

Create `.env.local` at the repository root using [.env.example](.env.example) as a starting point. Replace the example below with the deployed Lambda Function URL, then restart Vite or rebuild the frontend.

```dotenv
VITE_API_BASE_URL=https://YOUR_FUNCTION_ID.lambda-url.YOUR_REGION.on.aws
```

Vite embeds this value in the browser bundle. Use only the public URL here. Keep AWS credentials out of the frontend.

The browser starts a run with `POST /session/start`, submits the result to `POST /score/submit` and reads standings from `GET /leaderboard`. The [Node.js 22 Lambda](backend/README.md) stores records in DynamoDB. Check the API with `GET /health`.

## Project notes and credits

- **Design** · [Project brief](PROJECT_BRIEF.md) · [Game design](GAME_DESIGN_DOCUMENT.md) · [Demo script](VIDEO_SCRIPT.md)
- **Engineering** · [Architecture](ARCHITECTURE.md) · [Technical notes](TECHNICAL_ARCHITECTURE.md) · [Testing report](TESTING_REPORT.md) · [Contributing](CONTRIBUTING.md)
- **Hosting** · [AWS deployment inventory](AWS_LIVE_DEPLOYMENT.md) · [Cost guide](COST_AND_FREE_TIER.md) · [GitHub Pages workflow](.github/workflows/deploy-gh-pages.yml)

Warmth Run Studio built the game for [WeMakeDevs AWS Winter Hacks](https://www.wemakedevs.org/aws/winter). The [project manifest](package.json) lists the code under MIT. See [asset credits and licences](ASSET_LICENSES.md) for the original Suryanagar artwork, Kenney packs, music, fonts and sound effects.

<p align="center">
  <img src="public/branding/wemakedevs-logo.svg" height="38" alt="WeMakeDevs">
  &nbsp;&nbsp;&nbsp;
  <img src="public/branding/aws-logo.svg" height="38" alt="Amazon Web Services">
</p>
