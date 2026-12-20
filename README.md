<div align="center">

<picture>
  <source srcset="public/branding/warmth-run-emblem.svg" type="image/svg+xml">
  <img src="public/branding/warmth-run-emblem.svg" alt="Warmth Run emblem" height="120">
</picture>

<br>

<picture>
  <source srcset="public/branding/wemakedevs-logo.svg" type="image/svg+xml">
  <img src="public/branding/wemakedevs-logo.svg" alt="WeMakeDevs" height="48">
</picture>
&nbsp;&nbsp;&nbsp;&nbsp;
<picture>
  <source srcset="public/branding/aws-logo.svg" type="image/svg+xml">
  <img src="public/branding/aws-logo.svg" alt="Amazon Web Services" height="48">
</picture>

# WARMTH RUN: THE LAST MILE

### A pixel-art winter delivery game about community, logistics, and the warmth between neighbours.

**Made for the [WeMakeDevs AWS Winter Hacks](https://www.wemakedevs.org/aws/winter).**

[![Play live](https://img.shields.io/badge/Play-Live%20Demo-e68a2e)](https://warmthrun.golixco.com)
[![Engine](https://img.shields.io/badge/Engine-Phaser%204.3.0-ff6b35)](https://phaser.io/)
[![Language](https://img.shields.io/badge/TypeScript-Strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

**Warmth Run: The Last Mile** is a 3/4 top-down narrative and logistics game built for desktop and mobile browsers. Play as Aarav, a community volunteer racing across the fogbound Indian river city of Suryanagar to deliver supplies before midnight.

The game combines weighted inventory decisions, route planning, handcrafted conversations, environmental storytelling, and a signature visual system called **The Warmth Ripple**. Each successful delivery changes nearby windows, streetlights, fog, NPC reactions, music, and Suryanagar's Community Warmth meter.

> *Every delivery brings the city a little closer to warmth.*

---

## Screenshots

| Main Menu | NPC Dialogue |
| --- | --- |
| ![Main menu](docs/screenshots/01-main-menu.png) | ![NPC dialogue](docs/screenshots/02b-dialogue-clean.png) |

| Warmth Ripple | Fogline Route |
| --- | --- |
| ![Warmth Ripple](docs/screenshots/03-gameplay-warmth-ripple.png) | ![Fogline canal](docs/screenshots/04b-fogline-gameplay.png) |

| Mission Results | Mobile Controls |
| --- | --- |
| ![Mission results](docs/screenshots/04-mission-complete.png) | ![Mobile touch controls](docs/screenshots/07-mobile-gameplay-touch.png) |

---

## Play

- **Live game:** [warmthrun.golixco.com](https://warmthrun.golixco.com)
- **Platform:** Modern desktop and mobile browsers
- **Runtime:** HTML5 / Canvas or WebGL

### Desktop Controls

| Action | Keys |
| --- | --- |
| Move | `WASD` or arrow keys |
| Brisk walk | `Shift` |
| Interact / deliver | `E` or `Space` |
| Satchel | `I` |
| Objectives | `O` |
| Cycle route target | `Q` or `Tab` |
| Pause | `Esc` or `P` |

Click an unfinished task in the desktop mission checklist to change the highlighted route. Green checks mark finished tasks. When you finish the selected task, the route moves to the next required stop.

### Mobile controls

Enter your name, then hold the phone sideways. The game requests fullscreen landscape where supported and rotates the playfield itself on portrait-only browsers. Drag the left stick to walk, push it to the rim to sprint, or hold Run. The ring shows stamina. Tap the top-left mission card to slide out the objective list. Tap an unfinished task to update the route and close the list, or tap outside to keep your current route. The amber action button changes when you approach someone or something you can interact with.

The full checklist is in Goals. Bag shows your supplies, and Pause has weather, district progress, sound and desktop gamepad settings.

### Reading the minimap

The map stays north-up. It sits at the lower left on desktop and below the right-hand shortcuts on mobile. The white arrow shows your position and facing direction. Follow the amber line through the streets. An amber arrow at the edge points toward a distant goal, a diamond marks a nearby stop, and a diamond around your arrow signals arrival. The current objective shows the remaining route distance. Red bars mark blocked crossings.

### Ember relays and quick packing

Open Goals and track the optional brazier to find the Ember Relay. Lighting it starts a six-second speed boost and points the trail toward a delivery. Deliver to Imran in 20 seconds for 200 extra points, Harish in 24 seconds for 300, or Sister Asha in 15 seconds for 450. Missing the window leaves the regular mission available.

At the depot, use **Pack for** to add any missing supplies for the tracked delivery. If you are tracking a pickup or brazier, the depot suggests the first outstanding delivery. Make room first if the supplies would exceed the weight limit.

---

## Story and Setting

On the coldest night of the season, fog rolls across Suryanagar's river and market lanes. Aarav's supplies come from Seva Kendra Depot, and every recipient requires thoughtful packing and navigation.

The campaign moves through three connected districts:

1. **Old Bazaar** — Sandstone lanes, Raju's chai stall, the depot, Dadi Kamla, and Watchman Imran.
2. **Fogline** — The Surya Canal, dense mist, stranded commuters, and a blocked bridge route.
3. **Last Shelter** — Terrace homes, Masterji Dev, Nayi Roshni Courtyard, and the final community bonfire.

There is no combat or generative AI dialogue. Missions, routes, NPC stories, objectives, and achievements are handcrafted and deterministic.

---

## Gameplay

### The Warmth Ripple

Every completed delivery radiates an amber shockwave through the surrounding block. The ripple:

- Rekindles shop windows and street lamps
- Pushes back local fog
- Warms NPC animations and unlocks grateful authored dialogue
- Raises the Community Warmth meter
- Advances synchronized ambient music stems
- Helps unlock routes and the final shelter bonfire

### Three Authored Missions

| Mission | District | Focus |
| --- | --- | --- |
| **First Light** | Old Bazaar | Learn satchel logistics and complete first deliveries |
| **Through the Fogline** | Fogline | Navigate barriers and stranded commuters through dense mist |
| **The Last Shelter** | Last Shelter | Manage cold headwinds and ignite the community hearth |

### Weighted Satchel

The satchel has 6 weight units.

| Supply | Weight | Primary use |
| --- | :---: | --- |
| Thermal Blanket | 2 | High-value warmth delivery |
| Hot Khichdi | 1 | Light hot meal ration |
| Ginger Chai | 1 | NPC delivery or a temporary sprint and wind-resistance boost |
| Charcoal Handwarmer | 1 | Warmth delivery |
| Emergency Warmth Kit | 1 | Field recovery and the final shelter mission |

Players must plan pickups, depot refills, routes, and optional objectives while resources are limited.

### Accessibility and Persistence

- Calm / reduced-motion mode, synchronized with `prefers-reduced-motion`
- Independent master, music, and sound-effect volume controls
- Mute toggle
- Responsive desktop and touch layouts
- Versioned local checkpoints with graceful save recovery
- Local ledger fallback when the shared leaderboard API is unavailable

---

## Technology

<div align="center">

### Game Experience

[![Phaser](https://img.shields.io/badge/Phaser_4.3.0-20232A?style=for-the-badge&logo=phaser&logoColor=FF6B35)](https://phaser.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-20232A?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite_8-20232A?style=for-the-badge&logo=vite&logoColor=646CFF)](https://vite.dev/)
[![HTML5](https://img.shields.io/badge/HTML5-20232A?style=for-the-badge&logo=html5&logoColor=E34F26)](https://developer.mozilla.org/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-20232A?style=for-the-badge&logo=css&logoColor=663399)](https://developer.mozilla.org/docs/Web/CSS)

### Application Runtime

[![Node.js](https://img.shields.io/badge/Node.js_22-1F2937?style=for-the-badge&logo=nodedotjs&logoColor=5FA04E)](https://nodejs.org/)
[![AWS SDK](https://img.shields.io/badge/AWS_SDK_v3-1F2937?style=for-the-badge&logo=amazonwebservices&logoColor=FF9900)](https://docs.aws.amazon.com/sdk-for-javascript/)
[![AWS SAM](https://img.shields.io/badge/AWS_SAM-1F2937?style=for-the-badge&logo=amazonwebservices&logoColor=FF9900)](https://aws.amazon.com/serverless/sam/)
[![esbuild](https://img.shields.io/badge/esbuild-1F2937?style=for-the-badge&logo=esbuild&logoColor=FFCF00)](https://esbuild.github.io/)

### Data & Infrastructure

[![Amazon DynamoDB](https://img.shields.io/badge/Amazon_DynamoDB-111827?style=for-the-badge&logo=amazondynamodb&logoColor=4053D6)](https://aws.amazon.com/dynamodb/)
[![AWS Lambda](https://img.shields.io/badge/AWS_Lambda-111827?style=for-the-badge&logo=awslambda&logoColor=FF9900)](https://aws.amazon.com/lambda/)
[![Amazon S3](https://img.shields.io/badge/Amazon_S3-111827?style=for-the-badge&logo=amazons3&logoColor=569A31)](https://aws.amazon.com/s3/)
[![Amazon CloudFront](https://img.shields.io/badge/Amazon_CloudFront-111827?style=for-the-badge&logo=amazoncloudfront&logoColor=8C4FFF)](https://aws.amazon.com/cloudfront/)
[![Amazon CloudWatch](https://img.shields.io/badge/Amazon_CloudWatch-111827?style=for-the-badge&logo=amazoncloudwatch&logoColor=FF4F8B)](https://aws.amazon.com/cloudwatch/)

### Testing & Quality

[![Vitest](https://img.shields.io/badge/Vitest_5-20232A?style=for-the-badge&logo=vitest&logoColor=6E9F18)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright_1.66-20232A?style=for-the-badge&logo=playwright&logoColor=45BA4B)](https://playwright.dev/)
[![Tiled](https://img.shields.io/badge/Tiled-20232A?style=for-the-badge&logo=tiled&logoColor=white)](https://www.mapeditor.org/)

</div>

<details>
<summary><strong>View stack responsibilities</strong></summary>

| Layer | Current Stack |
|---|---|
| **Game engine** | Phaser `4.3.0` · WebGL with Canvas fallback |
| **Interface** | Strict TypeScript · Vite · responsive HTML/CSS |
| **Rendering** | 3/4 top-down pixel art · 16x16 world tiles · 16x20 character sprites · integer scaling |
| **World authoring** | Tiled JSON · 9-layer Suryanagar map · deterministic asset compiler |
| **Client state** | Typed mission, inventory, score, achievement, save, and audio managers |
| **Audio** | Synchronized D-Dorian ambient stems · sound effects · master/music/SFX controls |
| **Backend API** | Node.js `22.x` · AWS SDK v3 · AWS SAM · Lambda Function URL |
| **Database** | Amazon DynamoDB · provisioned `1 RCU / 1 WCU` · TTL cleanup |
| **Static delivery** | Amazon S3 · CloudFront Origin Access Control · ACM HTTPS |
| **Observability** | Amazon CloudWatch Logs · 7-day retention |
| **Frontend testing** | Vitest unit tests · core managers · authored world data · API client |
| **Browser testing** | Playwright desktop `1280x720` · mobile `390x844` |
| **Deployment** | Vite production build · AWS SAM package · private static-site hosting |

</details>

For a complete implementation overview, see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## AWS Architecture

```mermaid
flowchart LR
    Browser[Browser / Game Client] --> CDN[Amazon CloudFront]
    CDN --> S3[Private Amazon S3 Static Bundle]
    Browser --> URL[Lambda Function URL]
    URL --> Lambda[AWS Lambda Node.js 22 ARM64]
    Lambda --> DynamoDB[Amazon DynamoDB]
    Lambda --> Logs[Amazon CloudWatch Logs]
```

The frontend is served privately from S3 through CloudFront and ACM-managed HTTPS. The leaderboard API uses one ARM64 Lambda function and one provisioned DynamoDB table.

The AWS client never contains AWS credentials. It communicates only with the public Lambda Function URL, and remote leaderboard calls fall back to local browser storage when the service is unavailable.

Resource inventory and deployment details are documented in:

- [AWS_LIVE_DEPLOYMENT.md](AWS_LIVE_DEPLOYMENT.md)
- [AWS_DEPLOYMENT.md](AWS_DEPLOYMENT.md)
- [COST_AND_FREE_TIER.md](COST_AND_FREE_TIER.md)

---

## Repository Structure

```text
src/
  game/          Scenes, entities, managers, systems, effects, UI, and domain data
  services/      API clients and leaderboard adapters
  styles/        Responsive layout and UI styling
public/
  assets/        Audio, fonts, maps, sprites, tilesets, and UI assets
  branding/      Project and platform branding
backend/
  src/           Lambda handler, DynamoDB store, validation, and domain types
  tests/         Backend handler tests
tests/           Frontend and core-manager unit tests
e2e/             Playwright desktop and mobile tests
docs/screenshots/ Automated visual QA captures
scripts/         Asset compilation and AWS teardown utilities
```

---

## Local Development

### Prerequisites

- Node.js `22.x`
- npm `10+`
- Google Chrome for Playwright browser tests

### Install and Run

```powershell
npm install
npm run generate:assets
npm run dev
```

Open `http://localhost:5173`.

To compile the backend package:

```powershell
cd backend
npm install
npm run package:dist
```

Set `VITE_API_BASE_URL` to a deployed Lambda Function URL to use the shared leaderboard. Leave it unset for the local-ledger implementation.

---

## Verification

```powershell
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The verification suite covers strict TypeScript, authored map and game-data integrity, inventory and mission state, save recovery, leaderboard API behavior, Lambda handler validation, and desktop/mobile browser flows.

See [TESTING_REPORT.md](TESTING_REPORT.md) for the latest automated and visual QA results.

---

## Deployment

The live build is hosted at [warmthrun.golixco.com](https://warmthrun.golixco.com).

- Frontend: Vite build uploaded to S3 and distributed through CloudFront
- Backend: AWS SAM package deployed to Lambda and DynamoDB
- DNS and HTTPS: Custom Cloudflare DNS records and ACM certificate

Follow [AWS_DEPLOYMENT.md](AWS_DEPLOYMENT.md) for deployment instructions and [scripts/teardown-aws.sh](scripts/teardown-aws.sh) for resource cleanup.

---

## Documentation

- [PROJECT_BRIEF.md](PROJECT_BRIEF.md) — Vision and roadmap
- [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md) — Mechanics, missions, and narrative
- [ARCHITECTURE.md](ARCHITECTURE.md) — Scene and system design
- [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md) — Technical implementation notes
- [AWS_DEPLOYMENT.md](AWS_DEPLOYMENT.md) — SAM and infrastructure setup
- [AWS_LIVE_DEPLOYMENT.md](AWS_LIVE_DEPLOYMENT.md) — Live AWS resource inventory
- [COST_AND_FREE_TIER.md](COST_AND_FREE_TIER.md) — Cloud cost guardrails
- [TESTING_REPORT.md](TESTING_REPORT.md) — Unit, backend, E2E, and visual QA
- [ASSET_LICENSES.md](ASSET_LICENSES.md) — Asset attribution and licenses
- [CONTRIBUTING.md](CONTRIBUTING.md) — Development standards
- [VIDEO_SCRIPT.md](VIDEO_SCRIPT.md) — Demo narration and capture shot list

---

## Project Status

The core authored campaign, desktop and mobile controls, accessibility settings, save system, local leaderboard, AWS-backed leaderboard, and production build are implemented.

Planned future work includes a longer multi-night campaign, weather escalation events, expanded NPC stories, and cloud-save synchronization.

---

## Assets and Credits

The game combines project-created art and code with CC0 art and audio resources. Full attribution and license details are available in [ASSET_LICENSES.md](ASSET_LICENSES.md).
