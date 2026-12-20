import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_DIR = path.join(process.cwd(), process.env.WARMTH_SCREENSHOTS ?? 'docs/screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

interface Telemetry {
  scene: string;
  missionId?: string;
  warmthPercent?: number;
  score?: number;
  requiredCompleted?: number;
  totalRequired?: number;
  optionalCompleted?: number;
  deliveriesCompleted?: number;
  satchelWeight?: number;
  playerX?: number;
  playerY?: number;
  promptLabel?: string;
  outcome?: string;
}

async function getTelemetry(page: Page): Promise<Telemetry | undefined> {
  return page.evaluate(() => (window as unknown as { __WARMTH_TELEMETRY__?: Telemetry }).__WARMTH_TELEMETRY__);
}

async function waitForScene(page: Page, sceneName: string, timeoutMs = 20_000): Promise<void> {
  await page.waitForFunction(
    (target) => {
      const t = (window as unknown as { __WARMTH_TELEMETRY__?: Telemetry }).__WARMTH_TELEMETRY__;
      return t?.scene === target;
    },
    sceneName,
    { timeout: timeoutMs },
  );
}

async function enterCity(page: Page, name: string, mobile = false): Promise<void> {
  const field = page.getByRole('textbox', { name: 'Your player name' });
  await expect(field).toBeVisible({ timeout: 25_000 });
  await field.fill(name);
  if (mobile) await page.locator('#player-submit').tap();
  else await field.press('Enter');
  await expect(page.locator('#player-dialog')).not.toBeVisible();
  await waitForScene(page, 'MainMenuScene');
  await page.waitForTimeout(450);
}

async function expectFilledViewport(page: Page): Promise<void> {
  await expect.poll(() => page.locator('#game-container canvas').evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    return Math.max(Math.abs(rect.x), Math.abs(rect.y),
      Math.abs(rect.right - innerWidth), Math.abs(rect.bottom - innerHeight));
  })).toBeLessThan(1);
}

async function clickCanvasPoint(page: Page, gameX: number, gameY: number): Promise<void> {
  const canvas = page.locator('#game-container canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Game canvas not found');
  if (box.height > box.width) {
    await page.touchscreen.tap(box.x + (1 - gameY / 720) * box.width, box.y + gameX / 1280 * box.height);
    return;
  }
  const clientX = box.x + (gameX / 1280) * box.width;
  const clientY = box.y + (gameY / 720) * box.height;
  await page.mouse.click(clientX, clientY);
}

async function walkToWaypoint(page: Page, targetX: number, targetY: number, tolerance = 18): Promise<void> {
  await page.keyboard.down('Shift');
  try {
    const start = Date.now();
    while (Date.now() - start < 22_000) {
      const t = await getTelemetry(page);
      if (t?.playerX === undefined || t?.playerY === undefined) {
        await page.waitForTimeout(50);
        continue;
      }
      const dx = targetX - t.playerX;
      const dy = targetY - t.playerY;
      if (Math.hypot(dx, dy) <= tolerance) break;

      const keys: string[] = [];
      if (Math.abs(dx) > 8) keys.push(dx > 0 ? 'd' : 'a');
      if (Math.abs(dy) > 8) keys.push(dy > 0 ? 's' : 'w');

      for (const k of keys) await page.keyboard.down(k);
      await page.waitForTimeout(85);
      for (const k of keys) await page.keyboard.up(k);
    }
  } finally {
    await page.keyboard.up('Shift');
    await page.keyboard.up('w');
    await page.keyboard.up('a');
    await page.keyboard.up('s');
    await page.keyboard.up('d');
  }
}

test.describe('WARMTH RUN Production Build End-to-End QA', () => {
  test('desktop complete gameplay loop: load, menu, intro, movement collision, deliveries, Warmth Ripple, pause, reload resume & leaderboard', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chrome', 'Desktop-specific keyboard playthrough');

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const badResponses: string[] = [];

    page.on('console', (msg) => {
      if (['error', 'warning'].includes(msg.type())) consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('fonts.googleapis')) {
        badResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto('/');
    await expect(page.locator('#player-name')).toBeVisible({ timeout: 25_000 });
    await page.keyboard.press('Escape');
    await page.locator('#player-name').fill('admin');
    await page.locator('#player-submit').click();
    await expect(page.getByRole('alert')).toContainText('reserved');
    await enterCity(page, 'Winter Fox');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-main-menu.png') });

    // Check Audio & Accessibility modal + Reduced Motion toggle
    await clickCanvasPoint(page, 640 + 345, 438); // Audio button (i = 5 -> 640 - 345 + 5*138 = 985)
    await page.waitForTimeout(180);
    await clickCanvasPoint(page, 640, 360 + 148); // Done
    await page.waitForTimeout(180);

    // Check About & Cloud modal
    await clickCanvasPoint(page, 640 - 345 + 4 * 138, 438);
    await page.waitForTimeout(180);
    await clickCanvasPoint(page, 640, 360 + 156); // Close
    await page.waitForTimeout(180);

    // Start New Campaign -> Story Intro -> Seva Kendra Depot Hub
    await clickCanvasPoint(page, 640, 368);
    await waitForScene(page, 'IntroScene');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01b-story.png') });
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    await page.keyboard.press('Space');
    await waitForScene(page, 'HubScene');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-mission-select-hub.png') });

    // Launch Mission 1: First Light
    await clickCanvasPoint(page, 1280 - 208, 720 - 46);
    await waitForScene(page, 'GameplayScene');
    await page.waitForTimeout(350);

    // Verify collision stops walking north into Seva Kendra building
    const initial = await getTelemetry(page);
    expect(initial?.missionId).toBe('mission_1_first_light');
    const minimap = page.locator('#minimap');
    await expect(minimap).toHaveAccessibleName('Mission route to Dadi Kamla');
    const bounds = await minimap.boundingBox();
    expect(bounds!.x).toBeLessThan(35);
    expect(bounds!.width).toBeCloseTo(bounds!.height, 0);
    expect(await minimap.evaluate(el => (el as HTMLCanvasElement).getContext('2d')!.getImageData(15, 15, 1, 1).data[3])).toBe(0);
    expect(bounds!.y + bounds!.height).toBeGreaterThan(680);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02a-depot.png') });
    // Select any unfinished row directly, then cycle with the keyboard.
    await clickCanvasPoint(page, 120, 176);
    await expect(minimap).toHaveAccessibleName('Mission route to Imran Bhai');
    await page.keyboard.press('q');
    await expect(minimap).toHaveAccessibleName('Mission route to South Parcel');
    await clickCanvasPoint(page, 120, 150);
    await expect(minimap).toHaveAccessibleName('Mission route to Dadi Kamla');
    expect(initial?.satchelWeight).toBe(5); // Mission 1 starter pack: 1 blanket + 1 khichdi + 1 chai + 1 warmer

    await page.keyboard.down('w');
    await page.waitForTimeout(700);
    await page.keyboard.up('w');
    const afterWallBump = await getTelemetry(page);
    expect(afterWallBump?.playerY ?? 0).toBeGreaterThanOrEqual(392);

    // Navigate to Dadi Kamla (tile 14, 14 -> 232, 232) via Main N-S Cobble Street (x=296)
    await walkToWaypoint(page, 296, 440, 16);
    await walkToWaypoint(page, 296, 232, 16);
    await walkToWaypoint(page, 244, 232, 15);

    await page.waitForFunction(
      () =>
        (window as unknown as { __WARMTH_TELEMETRY__?: Telemetry }).__WARMTH_TELEMETRY__?.promptLabel?.includes(
          'Dadi Kamla',
        ),
      undefined,
      { timeout: 5000 },
    );

    // Talk & Deliver 1x Blanket + 1x Chai
    await page.keyboard.press('e');
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02b-dialogue-clean.png') });
    await page.keyboard.press('e');
    await page.waitForFunction(
      () =>
        ((window as unknown as { __WARMTH_TELEMETRY__?: Telemetry }).__WARMTH_TELEMETRY__?.warmthPercent ?? 0) >= 45,
      undefined,
      { timeout: 5000 },
    );
    await page.waitForTimeout(450);
    await expect(minimap).toHaveAccessibleName('Mission route to Imran Bhai');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-gameplay-warmth-ripple.png') });

    // Open Inventory Drawer [I] & Objectives Drawer [O] cleanly
    await page.keyboard.press('i');
    await page.waitForTimeout(180);
    await page.keyboard.press('i');
    await page.waitForTimeout(150);
    await page.keyboard.press('o');
    await page.waitForTimeout(180);
    await page.keyboard.press('o');
    await page.waitForTimeout(150);

    // Walk to Imran Bhai at Clock-Arch (33, 27 -> 536, 440)
    await walkToWaypoint(page, 296, 232, 16);
    await walkToWaypoint(page, 296, 504, 16);
    await walkToWaypoint(page, 536, 504, 16);
    // A waypoint 20px south with 18px tolerance can stop beyond the 32px interaction radius.
    await walkToWaypoint(page, 536, 453, 15);

    await page.waitForFunction(
      () =>
        (window as unknown as { __WARMTH_TELEMETRY__?: Telemetry }).__WARMTH_TELEMETRY__?.promptLabel?.includes(
          'Imran Bhai',
        ),
      undefined,
      { timeout: 5000 },
    );

    // Deliver 1x Khichdi + 1x Warmer -> triggers Mission 1 completion -> ResultsScene
    await page.keyboard.press('e');
    await page.waitForTimeout(180);
    await page.keyboard.press('e');
    await waitForScene(page, 'ResultsScene', 15_000);
    await page.waitForTimeout(400);

    await expect(minimap).toHaveCount(0);
    const m1Result = await getTelemetry(page);
    expect(m1Result?.outcome).toBe('mission_complete');
    expect(m1Result?.score ?? 0).toBeGreaterThan(800);
    const winner = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('warmth_run_leaderboard_v1') ?? '[]')[0]);
    expect(winner).toMatchObject({ volunteerName: 'Winter Fox', score: m1Result?.score });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-mission-complete.png') });

    // Advance into Hub & verify Mission 2: Through the Fogline unlocked & launchable
    await clickCanvasPoint(page, 640 + 344, 720 - 96);
    await waitForScene(page, 'HubScene');
    await clickCanvasPoint(page, 1280 - 208, 720 - 46);
    await waitForScene(page, 'GameplayScene');
    await page.waitForTimeout(350);

    const m2State = await getTelemetry(page);
    expect(m2State?.missionId).toBe('mission_2_fogline');
    // Walk east along South Boulevard into Fogline Canal district so screenshot captures riverside fog & bridge
    await walkToWaypoint(page, 296, 504, 16);
    await walkToWaypoint(page, 820, 504, 24);
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04b-fogline-gameplay.png') });

    // Pause, inspect PauseScene, resume cleanly
    await page.keyboard.press('Escape');
    await waitForScene(page, 'PauseScene');
    await expect(minimap).toBeHidden();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-pause-screen.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    await expect(minimap).toBeVisible();

    // Open Leaderboard via MainMenuScene and verify saved progression + resume after page.reload()
    await page.reload();
    await expect(page.locator('#player-name')).toHaveValue('Winter Fox', { timeout: 25_000 });
    await enterCity(page, 'Winter Fox');

    // Open Leaderboard & inspect
    await clickCanvasPoint(page, 640 - 345 + 2 * 138, 438);
    await waitForScene(page, 'LeaderboardScene');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-leaderboard.png') });

    // Return to Main Menu and click Continue Active Run to confirm saved checkpoint resumes Mission 2
    await clickCanvasPoint(page, 150, 720 - 46);
    await waitForScene(page, 'MainMenuScene');
    await clickCanvasPoint(page, 640 - 148, 368);
    await waitForScene(page, 'GameplayScene');
    await page.waitForTimeout(250);
    const resumed = await getTelemetry(page);
    expect(resumed?.missionId).toBe('mission_2_fogline');
    expect(resumed?.playerX).toBeGreaterThan(750);

    // Reload mid-walk, between mission checkpoints, and check ownership after switching back.
    await walkToWaypoint(page, 755, 504, 14);
    const beforeExit = await getTelemetry(page);
    await page.reload();
    await enterCity(page, 'Other Player');
    const savedRun = () => page.evaluate(() =>
      JSON.parse(localStorage.getItem('warmth_run_save_v1') ?? '{}').activeCampaign);
    expect(await savedRun()).toBeNull();
    await clickCanvasPoint(page, 640, 45);
    await enterCity(page, 'WINTER FOX');
    expect(await savedRun()).toMatchObject({ missionId: 'mission_2_fogline' });
    expect(Math.abs((await savedRun()).playerX - beforeExit!.playerX!)).toBeLessThan(24);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(badResponses).toEqual([]);
  });

  test('mobile viewport (390x844 touch): responsive fit, zero overflow, and touch controls active', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chrome', 'Mobile touch test project');

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (['error', 'warning'].includes(msg.type())) consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await enterCity(page, 'Touch Runner', true);
    await page.waitForTimeout(300);

    await expectFilledViewport(page);
    const metrics = await page.evaluate(() => {
      const canvas = document.querySelector('#game-container canvas') as HTMLCanvasElement | null;
      const rect = canvas?.getBoundingClientRect();
      return {
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        canvasW: rect?.width ?? 0,
        canvasH: rect?.height ?? 0,
      };
    });
    expect(metrics.scrollW).toBeLessThanOrEqual(metrics.innerW);
    expect(metrics.canvasW).toBeGreaterThan(200);
    expect(metrics.canvasW).toBeLessThanOrEqual(390);
    expect(metrics.canvasH).toBeLessThanOrEqual(844);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-menu.png') });
    // Tap Mission Select -> Launch Mission 1
    await clickCanvasPoint(page, 640 - 2.5 * 194, 454);
    await waitForScene(page, 'HubScene');
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-hub.png') });
    await clickCanvasPoint(page, 1280 - 208, 720 - 46);
    await waitForScene(page, 'GameplayScene');
    await page.waitForTimeout(1100);
    const stick = page.locator('#touch-stick');
    await expect(stick).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-mobile-gameplay-touch.png') });
    await expect(page.locator('#touch-act')).toHaveText('Open');
    await page.locator('#touch-act').tap();
    await expect(page.locator('#touch-pause')).toHaveText('Close');
    await clickCanvasPoint(page, 640 - 226 * 1.38, 360 + 192 * 1.38);
    await expect.poll(async () => (await getTelemetry(page))?.satchelWeight).toBe(0);
    await clickCanvasPoint(page, 640 - 25 * 1.38, 360 + 192 * 1.38);
    await expect.poll(async () => (await getTelemetry(page))?.satchelWeight).toBe(3);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-depot.png') });
    await page.locator('#touch-pause').tap();
    await expect(page.locator('#touch-relay')).toBeHidden();
    await page.locator('#touch-goals').tap();
    // Track the fourth objective, the optional market brazier.
    await clickCanvasPoint(page, 640 + 222 * 1.5, 360 + 104 * 1.5);
    await expect(page.locator('#touch-relay')).toBeVisible();
    await expect(page.locator('#route-title')).toContainText('Market Brazier');
    const minimap = page.locator('#minimap');
    await expect(minimap).toHaveAccessibleName('Mission route to Market Brazier');
    // Landscape right maps to the bottom of the physical portrait screen.
    expect((await minimap.boundingBox())!.y).toBeGreaterThan(844 / 2);
    await page.locator('#touch-goals').tap();
    await expect(page.locator('#touch-pause')).toHaveText('Close');
    await page.locator('#touch-pause').tap();
    const card = page.locator('#touch-target');
    const list = page.locator('#touch-objectives');
    await card.tap();
    await expect(list.getByRole('button')).toHaveCount(4);
    await expect(list.locator('[aria-current="true"]')).toContainText('Market Brazier');
    await list.getByText('Comfort Dadi Kamla').tap();
    await expect(list).toBeHidden();
    await expect(card).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#route-title')).toContainText('Dadi');
    await expect(page.locator('#touch-relay')).toBeHidden();
    await card.tap();
    await list.getByText('Relieve Watchman Imran').tap();
    await expect(list).toBeHidden();
    await expect(page.locator('#route-title')).toContainText('Imran');
    await expect(minimap).toHaveAccessibleName('Mission route to Imran Bhai');
    await page.locator('#touch-bag').tap();
    await expect(page.locator('#touch-pause')).toHaveText('Close');
    await page.locator('#touch-pause').tap();
    await expect(page.locator('#touch-pause')).toHaveText('Pause');
    const before = await getTelemetry(page);
    const box = await stick.boundingBox();
    if (!box || before?.playerX === undefined) throw new Error('Missing joystick or player');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.85);
    await page.mouse.down();
    await expect.poll(async () => (await getTelemetry(page))?.playerX).toBeGreaterThan(before.playerX + 5);
    await page.mouse.up();
    await page.setViewportSize({ width: 844, height: 390 });
    await expectFilledViewport(page);
    await expect(stick).toBeVisible();
    await page.waitForTimeout(650);
    const mapBox = await minimap.boundingBox();
    const shortcuts = await page.locator('.shortcuts').boundingBox();
    const run = await page.locator('#touch-run').boundingBox();
    expect(mapBox!.x).toBeGreaterThan(844 / 2);
    expect(mapBox!.x + mapBox!.width).toBeCloseTo(shortcuts!.x + shortcuts!.width, 0);
    expect(mapBox!.y).toBeGreaterThan(shortcuts!.y + shortcuts!.height);
    expect(mapBox!.y + mapBox!.height).toBeLessThan(run!.y);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-landscape.png') });
    await card.tap();
    await expect(list).toBeVisible();
    await expect(list.locator('[aria-current="true"]')).toContainText('Imran');
    await page.waitForTimeout(250);
    const listBox = (await list.boundingBox())!;
    expect(listBox.y + listBox.height).toBeLessThan((await stick.boundingBox())!.y);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08a-objectives.png') });
    await page.touchscreen.tap(425, 180);
    await expect(list).toBeHidden();
    await expect(minimap).toHaveAccessibleName('Mission route to Imran Bhai');
    await page.locator('#touch-bag').tap();
    await expect(page.locator('#touch-pause')).toHaveText('Close');
    await expect(minimap).toBeHidden();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-bag.png') });
    await page.locator('#touch-pause').tap();
    await page.setViewportSize({ width: 568, height: 320 });
    await expectFilledViewport(page);
    await card.tap();
    await expect(list).toBeVisible();
    await page.waitForTimeout(220);
    const lastRow = list.getByRole('button').last();
    const lastBox = (await lastRow.boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThan((await stick.boundingBox())!.y);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09a-small-objectives.png') });
    await lastRow.tap();
    await expect(list).toBeHidden();
    await expect(minimap).toHaveAccessibleName('Mission route to Market Brazier');
    await page.setViewportSize({ width: 390, height: 844 });
    await expectFilledViewport(page);
    await expect(stick).toBeVisible();
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

test('Ember relay routes a lit beacon to Imran and credits the delivery bonus', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-chrome', 'Touch delivery flow');
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => {
    if (['warning', 'error'].includes(msg.type())) errors.push(msg.text());
  });
  await page.setViewportSize({ width: 844, height: 390 });
  // Start beside the market signal with an ordinary first-mission checkpoint.
  await page.addInitScript(() => {
    localStorage.setItem('warmth_run_save_v1', JSON.stringify({
      volunteerName: 'Relay Runner',
      activeCampaign: {
        missionId: 'mission_1_first_light', remainingSec: 150, playerX: 536, playerY: 264,
        loadout: { khichdi: 1, warmer: 1, blanket: 1, chai: 1 },
      },
    }));
  });
  await page.goto('/');
  await enterCity(page, 'Relay Runner', true);
  await clickCanvasPoint(page, 492, 368);
  await waitForScene(page, 'GameplayScene');
  const action = page.locator('#touch-act');
  await expect(action).toHaveText('Light');
  await action.tap();
  await expect(page.locator('#touch-relay')).toContainText('Reach Imran');
  await expect(page.locator('#route-title')).toContainText('Imran');
  await walkToWaypoint(page, 573, 264, 10);
  await walkToWaypoint(page, 573, 440, 12);
  await walkToWaypoint(page, 546, 440, 12);
  await expect(action).toHaveText('Speak');
  await action.tap();
  await expect(action).toHaveText('Deliver');
  await action.tap();
  await expect(page.locator('#touch-relay')).toBeHidden();
  // Brazier 200, delivery 280 + 95 + 85, relay 200.
  await expect.poll(async () => (await getTelemetry(page))?.score).toBe(860);
  await page.locator('#touch-target').tap();
  const objectives = page.locator('#touch-objectives');
  await expect(objectives.getByText('Relieve Watchman Imran')).toBeDisabled();
  await expect(objectives.getByText('Light Spice Market Brazier')).toBeDisabled();
  await objectives.getByText('Recover Lost Alley Parcel').tap();
  await expect(objectives).toBeHidden();
  await expect(page.locator('#minimap')).toHaveAccessibleName('Mission route to South Parcel');
  expect(errors).toEqual([]);
});

test('fills a wide browser window and keeps input aligned through fullscreen and resize', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chrome', 'Desktop window controls');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  await page.setViewportSize({ width: 1920, height: 969 });
  await page.goto('/');
  await enterCity(page, 'Window Runner');
  await expectFilledViewport(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'wide-menu.png') });
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await clickCanvasPoint(page, 1066, 45);
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expectFilledViewport(page);
    await clickCanvasPoint(page, 1066, 45);
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectFilledViewport(page);
  await clickCanvasPoint(page, 295, 438);
  await waitForScene(page, 'HubScene');
  await page.setViewportSize({ width: 1600, height: 810 });
  await expectFilledViewport(page);
  await clickCanvasPoint(page, 1072, 674);
  await waitForScene(page, 'GameplayScene');
  await expectFilledViewport(page);
  expect(errors).toEqual([]);
});
