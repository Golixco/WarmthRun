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

async function clickCanvasPoint(page: Page, gameX: number, gameY: number): Promise<void> {
  const canvas = page.locator('#game-container canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Game canvas not found');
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
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02a-depot.png') });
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
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-pause-screen.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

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

    // Tap Mission Select -> Launch Mission 1
    await clickCanvasPoint(page, 640 - 345, 438);
    await waitForScene(page, 'HubScene');
    await clickCanvasPoint(page, 1280 - 208, 720 - 46);
    await waitForScene(page, 'GameplayScene');
    await page.waitForTimeout(850);
    const stick = page.locator('#touch-stick');
    await expect(stick).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-mobile-gameplay-touch.png') });
    await page.locator('#touch-target').tap();
    await expect(page.locator('#route-title')).toContainText('Imran');
    await page.locator('#touch-bag').tap();
    await expect(page.locator('#touch-pause')).toHaveText('Close');
    await page.locator('#touch-pause').tap();
    await expect(page.locator('#touch-pause')).toHaveText('Pause');
    const before = await getTelemetry(page);
    const box = await stick.boundingBox();
    if (!box || before?.playerX === undefined) throw new Error('Missing joystick or player');
    await page.mouse.move(box.x + box.width * 0.85, box.y + box.height / 2);
    await page.mouse.down();
    await expect.poll(async () => (await getTelemetry(page))?.playerX).toBeGreaterThan(before.playerX + 5);
    await page.mouse.up();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(stick).toBeHidden();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(stick).toBeVisible();
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
