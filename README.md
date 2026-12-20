<h1 align="center">Warmth Run: The Last Mile</h1>

<p align="center">
  <strong>Deliver winter supplies across a city that lights up as you play.</strong><br>
  A single-player pixel-art game for <a href="https://www.wemakedevs.org/aws/winter">WeMakeDevs Winter Hacks 2026</a>
</p>

<p align="center">
  <a href="https://warmthrun.golixco.com/"><strong>Play with global rankings</strong></a>
  &nbsp; · &nbsp; <a href="https://d37imhej67v5bc.cloudfront.net/"><strong>AWS CloudFront · local scores</strong></a>
  &nbsp; · &nbsp; <a href="#how-to-play">How to play</a>
  &nbsp; · &nbsp; <a href="#run-locally">Run locally</a>
</p>

| Suryanagar after dark | First delivery in Old Bazaar |
| :---: | :---: |
| [![Warmth Run title screen above a lantern-lit winter market](docs/winter-hacks/night-market.png)](https://d37imhej67v5bc.cloudfront.net/) | ![Aarav delivers supplies to Dadi Kamla and the streetlights glow amber](docs/winter-hacks/warmth-ripple.png) |

## About the game

You play Aarav, a volunteer in Suryanagar, a fictional Indian river city. Dadi Kamla needs a blanket and ginger chai to close her flower stall. Imran is still on watch across the bazaar. You can drink the chai to run faster, but then you’ll need another flask.

Plan a route around blocked crossings and reach your neighbours before time runs out. Each delivery sends a **Warmth Ripple** down the street. Windows light up, fog recedes and new instruments join the music as Community Warmth rises.

## How to play

1. Enter a nickname, choose **Start New Campaign** and launch **First Light** with the recommended pack.
2. Check **Goals** for supplies. Select a task and follow the amber route on the circular minimap.
3. Interact once to talk and again to deliver. Use **Pack for** at Seva Kendra depot to restock.
4. Finish side tasks before the last required objective. Completing it ends the shift.

| Action | Desktop | Mobile · landscape |
| --- | --- | --- |
| Move and sprint | `WASD` or arrows, hold `Shift` | Drag the stick to its edge or hold **Run** while moving |
| Talk, deliver, collect or light a brazier | `E` or `Space` | Tap the amber action button |
| Change destination | Click a task or cycle with `Q` or `Tab` | Tap the top-left mission card and choose a task |
| Supplies and objectives | `I` for Bag, `O` for Goals | Tap **Bag** or **Goals** |
| Pause and settings | `Esc` or `P` | Tap **Pause** |

**Your satchel holds six units.** A blanket weighs two. Khichdi, chai, handwarmers and emergency kits weigh one each.

## Campaign

For an optional **Ember Relay**, light a brazier and deliver to the named recipient within the bonus window. You can still finish the mission if you miss it.

| Mission | Time | Required stops | Ember Relay |
| --- | ---: | --- | --- |
| **First Light** | 3:00 | Dadi Kamla and Imran in Old Bazaar | Spice Market → Imran · 20s · +200 |
| **Through the Fogline** | 3:30 | Canal kit, Meera and Kabir, then Harish at the blocked crossings | West Ghat → Harish · 24s · +300 |
| **The Last Shelter** | 4:00 | Masterji Dev, shelter kit and Sister Asha’s hearth | Terrace → Sister Asha · 15s · +450 |

## Screenshots

| Desktop · Finding a way across the canal | Mobile · Choosing the next stop |
| :---: | :---: |
| ![An amber route guides Aarav around the blocked bridge in Fogline](docs/winter-hacks/fogline.png) | ![The sliding mission list, joystick and action buttons in landscape mode](docs/winter-hacks/mobile-missions.png) |

<details>
<summary><strong>View the depot, dialogue, results and leaderboard</strong></summary>

| Packing at Seva Kendra | Talking to Dadi Kamla |
| :---: | :---: |
| ![The mission briefing and a satchel holding five units](docs/winter-hacks/satchel.png) | ![Dadi Kamla’s dialogue and the supplies needed for her delivery](docs/winter-hacks/flower-stall.png) |
| **Shift results** | **Local scores and volunteer honours** |
| ![First Light score breakdown, warmth and achievements](docs/winter-hacks/shift-results.png) | ![The local leaderboard and five unlockable honours](docs/winter-hacks/leaderboard.png) |

</details>

## Scores, saves and settings

- Earn points for deliveries, streaks, side tasks and warmth. Efficient routes and time left add bonuses. Unlock five volunteer honours across the campaign.
- The leaderboard ranks the ten best scores, one per public nickname. Higher warmth breaks ties, then the earlier result wins.
- **Switch player** keeps local profiles separate. Resume with the same nickname, browser and game address.
- Pause to adjust volume, music and effects or choose **Calm** for reduced motion.

## Technology and AWS services

We built the browser game with **Phaser 4.3.0**, **TypeScript**, **Vite** and a **Tiled** city map.

| Service | Role in Warmth Run |
| --- | --- |
| Amazon S3 and CloudFront | Store the game in a private bucket and deliver it over HTTPS. |
| AWS Certificate Manager | Provides the HTTPS certificate for the custom domain. |
| AWS Lambda | Starts runs and validates names, missions, times and scores with Node.js 22. |
| Amazon DynamoDB | Stores sessions, profiles and scores. Transactions prevent duplicate submissions. |
| Amazon CloudWatch Logs | Retains Lambda logs for seven days. |
| AWS SAM and CloudFormation | Define and deploy the [backend infrastructure](backend/template.yaml). |

The leaderboard API accepts browser requests from [warmthrun.golixco.com](https://warmthrun.golixco.com/). The [direct CloudFront link](https://d37imhej67v5bc.cloudfront.net/) uses local scores. The game also saves scores locally if the API is unavailable.

## Run locally

Use Node.js 24 and npm. Local play works without AWS.

```sh
git clone https://github.com/Golixco/WarmthRun.git
cd WarmthRun
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173).

<details>
<summary><strong>Build, test and connect a leaderboard</strong></summary>

Install the backend dependencies for the combined Vitest suite. Playwright uses Google Chrome for desktop and emulated mobile tests.

```sh
npm --prefix backend ci
npm run typecheck
npm test
npm run build
npm run test:e2e
```

For shared scores, set `VITE_API_BASE_URL` in `.env.local` to your Lambda Function URL, allow the frontend origin in the backend and restart Vite.

</details>

## Project links and credits

[Source code](https://github.com/Golixco/WarmthRun) · [Architecture](ARCHITECTURE.md) · [Leaderboard API](backend/README.md) · [AWS deployment](AWS_DEPLOYMENT.md) · [Asset credits and licences](ASSET_LICENSES.md)

We used **OpenAI Codex** and **Antigravity** for coding assistance.

<p align="center">
  <img src="public/branding/wemakedevs-logo.svg" height="36" alt="WeMakeDevs">
  &nbsp;&nbsp;&nbsp;
  <img src="public/branding/aws-logo.svg" height="36" alt="Amazon Web Services">
</p>
