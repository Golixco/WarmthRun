import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAMPAIGN_MISSIONS } from '../src/game/data/missions';
import { SaveManager, type StorageLike } from '../src/game/managers/SaveManager';
import { RemoteAwsApiClient } from '../src/services/api/RemoteAwsApiClient';
import type { ShiftResult } from '../src/game/types';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

const SAMPLE_RESULT: ShiftResult = {
  missionId: 'mission_1_first_light',
  missionNumber: 1,
  missionTitle: 'First Light',
  outcome: 'mission_complete',
  score: 1850,
  deliveryScore: 1200,
  optionalBonusScore: 180,
  efficiencyBonusScore: 250,
  timeBonusScore: 220,
  deliveriesCompleted: 2,
  totalDeliveries: 2,
  optionalCompleted: 1,
  totalOptional: 2,
  warmthPercent: 95,
  elapsedSec: 120,
  remainingSec: 60,
  bestStreak: 2,
  distanceWalkedPx: 1450,
  routeEfficiencyPercent: 100,
  newlyUnlockedAchievements: ['first_delivery'],
  rank: 'Hearthkeeper',
  districtWarmth: { old_bazaar: 100, fogline: 0, last_shelter: 0 },
  timestampIso: '2026-12-18T10:00:00.000Z',
};

describe('Collision & Boundary Integrity on Tiled Map', () => {
  it('blocks perimeter walls, canal water, and building footprints while keeping walkways & bridges clear', () => {
    const raw = fs.readFileSync(
      path.join(process.cwd(), 'public/assets/maps/suryanagar.json'),
      'utf8',
    );
    const map = JSON.parse(raw) as {
      width: number;
      height: number;
      layers: Array<{ name: string; data?: number[] }>;
    };
    const collision = map.layers.find((l) => l.name === 'Collision')?.data ?? [];
    const at = (tx: number, ty: number) => collision[ty * map.width + tx];

    // Perimeter & Canal water must collide (1)
    expect(at(0, 0)).toBe(1);
    expect(at(map.width - 1, map.height - 1)).toBe(1);
    expect(at(56, 20)).toBe(1); // Surya Canal deep water
    expect(at(10, 24)).toBe(1); // Seva Kendra Depot building wall
    expect(at(92, 30)).toBe(1); // Nayi Roshni Shelter wall

    // Walkable lanes, spawn, and both canal bridges must be unblocked (0)
    expect(at(11, 27)).toBe(0); // Player depot spawn
    expect(at(14, 14)).toBe(0); // Dadi Kamla plaza
    expect(at(56, 31)).toBe(0); // Central Stone Bridge deck
    expect(at(56, 50)).toBe(0); // Alternate South Wooden Footbridge deck
    expect(at(95, 34)).toBe(0); // Sister Asha shelter entrance
  });
});

describe('SaveManager Reduced Motion & Multi-Mission Unlock Persistence', () => {
  it('persists reducedMotion and unlocks Mission 2 -> Mission 3 sequentially across reloads', () => {
    const storage = new MemoryStorage();
    const save = new SaveManager(storage);

    expect(save.isReducedMotion()).toBe(false);
    save.setReducedMotion(true);

    const m1 = CAMPAIGN_MISSIONS[0];
    const m2 = CAMPAIGN_MISSIONS[1];
    save.recordShiftResult(SAMPLE_RESULT, ['obj_m1_dadi', 'obj_m1_imran'], m1.nextMissionId);

    const afterReload = new SaveManager(storage);
    expect(afterReload.isReducedMotion()).toBe(true);
    expect(afterReload.getData().unlockedMissionIds).toContain('mission_2_fogline');

    afterReload.recordShiftResult(
      {
        ...SAMPLE_RESULT,
        missionId: m2.id,
        missionNumber: 2,
        missionTitle: m2.title,
      },
      ['obj_m2_kit', 'obj_m2_meera', 'obj_m2_harish'],
      m2.nextMissionId,
    );
    expect(afterReload.getData().unlockedMissionIds).toContain('mission_3_last_shelter');

    afterReload.resetCampaignKeepingPreferences();
    expect(afterReload.isReducedMotion()).toBe(true);
    expect(afterReload.getData().unlockedMissionIds).toEqual(['mission_1_first_light']);
  });
});

describe('RemoteAwsApiClient HTTP & Error Handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles /session/start, valid /score/submit, 409 duplicate rejection, and /leaderboard fetch cleanly', async () => {
    const fetchMock = vi
      .fn()
      // 1. startGameSession
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            runId: '11111111-1111-4111-8111-111111111111',
            missionId: 'mission_1_first_light',
            startedAtIso: '2026-12-18T10:00:00.000Z',
          }),
          { status: 201 },
        ),
      )
      // 2. submitShiftResult -> 201 Created
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accepted: true,
            entry: {
              id: '11111111-1111-4111-8111-111111111111',
              volunteerName: 'Aarav',
              missionId: 'mission_1_first_light',
              missionTitle: 'M1: First Light',
              score: 1850,
              warmthPercent: 95,
              rank: 'Hearthkeeper',
              recordedAtIso: '2026-12-18T10:02:00.000Z',
              source: 'aws',
            },
          }),
          { status: 201 },
        ),
      )
      // 3. submitShiftResult duplicate -> 409 Conflict
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Duplicate run' }), { status: 409 }),
      )
      // 4. fetchLeaderboard -> 503 failure graceful degrade
      .mockResolvedValueOnce(new Response('Service Unavailable', { status: 503 }));

    vi.stubGlobal('fetch', fetchMock);

    const client = new RemoteAwsApiClient('https://test.lambda-url.ap-south-1.on.aws/');
    const session = await client.startGameSession('mission_1_first_light', 'Aarav');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      missionId: 'mission_1_first_light', nickname: 'Aarav',
    });
    expect(session?.runId).toBe('11111111-1111-4111-8111-111111111111');

    const submitted = await client.submitShiftResult(
      SAMPLE_RESULT,
      'Aarav',
      1,
      session?.runId,
    );
    expect(submitted.cloudSubmitted).toBe(true);
    expect(submitted.entry.source).toBe('aws');

    const duplicate = await client.submitShiftResult(
      SAMPLE_RESULT,
      'Aarav',
      1,
      session?.runId,
    );
    expect(duplicate.cloudSubmitted).toBe(false);
    expect(duplicate.duplicate).toBe(true);

    const lbErr = await client.fetchLeaderboard();
    expect(lbErr.entries).toEqual([]);
    expect(lbErr.error).toContain('503');
  });
});
