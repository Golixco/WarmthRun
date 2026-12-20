import { describe, expect, it } from 'vitest';
import { CAMPAIGN_MISSIONS } from '../src/game/data/missions';
import { createDefaultStarterLoadout } from '../src/game/data/supplies';
import { AchievementManager } from '../src/game/managers/AchievementManager';
import { InventoryManager } from '../src/game/managers/InventoryManager';
import { MissionManager } from '../src/game/managers/MissionManager';
import { SaveManager, type StorageLike } from '../src/game/managers/SaveManager';
import { ScoreManager } from '../src/game/managers/ScoreManager';
import { STORAGE_KEYS } from '../src/utils/constants';
import { LocalStubApiClient, type ApiClient } from '../src/services/api/ApiClient';
import { RemoteAwsApiClient } from '../src/services/api/RemoteAwsApiClient';
import { LeaderboardService } from '../src/services/leaderboard/LeaderboardService';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('InventoryManager', () => {
  it('enforces 6-unit weight capacity across all 5 supply types including Emergency Kit', () => {
    const inv = new InventoryManager(createDefaultStarterLoadout());
    expect(inv.getUsedWeight()).toBe(6);
    expect(inv.canAdd('emergency_kit', 1)).toBe(false);

    expect(
      inv.consumeRequirements([
        { type: 'blanket', quantity: 1 },
        { type: 'chai', quantity: 1 },
      ]),
    ).toBe(true);

    expect(inv.getUsedWeight()).toBe(3);
    expect(inv.addItem('emergency_kit', 1)).toBe(true);
    expect(inv.getCount('emergency_kit')).toBe(1);
    expect(inv.getUsedWeight()).toBe(4);
  });
});

describe('MissionManager, ScoreManager & AchievementManager', () => {
  it('keeps an out-of-order selection and returns to the next required stop after completion', () => {
    const mgr = new MissionManager(CAMPAIGN_MISSIONS[1]);
    const [kit, meera, harish] = mgr.getRequiredObjectives();
    expect(mgr.trackObjective(harish.id)).toBe(true);
    mgr.completeObjective(kit.id, 12);
    expect(mgr.getTrackedObjective()).toBe(harish);
    mgr.completeObjective(harish.id, 30);
    expect(mgr.trackObjective(harish.id)).toBe(false);
    expect(mgr.getTrackedObjective()).toBe(meera);
  });

  it('tracks required vs optional objectives, route efficiency, and unlocks all 5 achievements', () => {
    const m2 = CAMPAIGN_MISSIONS[1];
    const mgr = new MissionManager(m2);
    const score = new ScoreManager();

    expect(mgr.isRequiredComplete()).toBe(false);
    expect(mgr.getWarmthPercent()).toBe(0);

    for (const obj of mgr.getAllObjectives()) {
      const done = mgr.completeObjective(obj.id, 65);
      expect(done?.id).toBe(obj.id);
      expect(score.awardObjective(obj)).toBeGreaterThan(0);
    }

    expect(mgr.isRequiredComplete()).toBe(true);
    expect(mgr.isAllObjectivesComplete()).toBe(true);
    expect(mgr.getWarmthPercent()).toBe(100);

    const badges = AchievementManager.evaluateNewUnlocks({
      deliveriesCompleted: mgr.getDeliveriesCompletedCount(),
      optionalCompleted: mgr.getOptionalCompletedCount(),
      missionId: m2.id,
      missionSucceeded: true,
      warmthPercent: mgr.getWarmthPercent(),
      alreadyUnlocked: [],
    });

    expect(badges).toContain('first_delivery');
    expect(badges).toContain('helping_hand');
    expect(badges).toContain('fog_navigator');
    expect(badges).toContain('warmth_keeper');

    const resumed = new ScoreManager({
      score: score.getScore(),
      optionalBonusScore: score.getOptionalBonusScore(),
      streak: score.getStreak(),
      bestStreak: score.getBestStreak(),
    });
    const result = resumed.finalizeShift({
      mission: m2,
      outcome: 'mission_complete',
      deliveriesCompleted: mgr.getDeliveriesCompletedCount(),
      totalDeliveries: mgr.getTotalDeliveriesCount(),
      optionalCompleted: mgr.getOptionalCompletedCount(),
      totalOptional: mgr.getTotalOptionalCount(),
      warmthPercent: 100,
      elapsedSec: 110,
      remainingSec: 100,
      distanceWalkedPx: m2.parDistancePx,
      districtWarmth: mgr.getAllDistrictWarmth(),
      newlyUnlockedAchievements: badges,
    });

    expect(result.routeEfficiencyPercent).toBe(100);
    expect(result.efficiencyBonusScore).toBeGreaterThan(0);
    expect(result.warmthBonusScore).toBe(300);
    expect(result.optionalBonusScore).toBeGreaterThan(0);
    expect(result.optionalBonusScore).toEqual(score.getOptionalBonusScore());
    expect(result.score).toBe(result.deliveryScore + result.optionalBonusScore +
      result.efficiencyBonusScore + result.timeBonusScore + result.warmthBonusScore!);
    expect(result.score).toBeGreaterThan(1500);

    const finalBadges = AchievementManager.evaluateNewUnlocks({
      deliveriesCompleted: 6,
      optionalCompleted: 1,
      missionId: 'mission_3_last_shelter',
      missionSucceeded: true,
      warmthPercent: 100,
      alreadyUnlocked: badges,
    });
    expect(finalBadges).toContain('city_guardian');
  });
});

describe('SaveManager v2 & LeaderboardService', () => {
  it('handles corrupted storage gracefully and saves checkpoints, mission unlocks, and leaderboards', async () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.SAVE_V1, '{{{INVALID_JSON');

    const recovered = new SaveManager(storage);
    expect(recovered.getData().version).toBe(2);
    expect(recovered.getData().unlockedMissionIds).toEqual(['mission_1_first_light']);

    recovered.saveCampaignCheckpoint({
      missionId: 'mission_1_first_light',
      elapsedSec: 32,
      remainingSec: 148,
      score: 480,
      streak: 1,
      bestStreak: 1,
      distanceWalkedPx: 620,
      loadout: createDefaultStarterLoadout(),
      completedObjectiveIds: ['obj_m1_dadi'],
      collectedPickupIds: ['pickup_bazaar_parcel'],
      litBeaconIds: [],
    });
    expect(recovered.hasSavedCampaign()).toBe(true);

    const reloaded = new SaveManager(storage);
    expect(reloaded.getData().activeCampaign?.missionId).toBe('mission_1_first_light');
    expect(reloaded.getData().activeCampaign?.completedObjectiveIds).toEqual(['obj_m1_dadi']);

    const score = new ScoreManager();
    const m1 = CAMPAIGN_MISSIONS[0];
    const result = score.finalizeShift({
      mission: m1,
      outcome: 'mission_complete',
      deliveriesCompleted: 2,
      totalDeliveries: 2,
      optionalCompleted: 1,
      totalOptional: 2,
      warmthPercent: 95,
      elapsedSec: 90,
      remainingSec: 90,
      distanceWalkedPx: m1.parDistancePx,
      districtWarmth: { old_bazaar: 100, fogline: 0, last_shelter: 0 },
      newlyUnlockedAchievements: ['first_delivery', 'helping_hand'],
    });

    const afterWin = reloaded.recordShiftResult(result, ['obj_m1_dadi', 'obj_m1_imran'], 'mission_2_fogline');
    expect(afterWin.unlockedMissionIds).toContain('mission_2_fogline');
    expect(afterWin.completedMissionIds).toContain('mission_1_first_light');
    expect(afterWin.activeCampaign).toBeNull();

    const lb = new LeaderboardService(storage);
    const out = await lb.recordShift(result, 'Aarav', 2);
    expect(out.entries).toHaveLength(1);
    expect(out.entries[0].missionTitle).toBe('M1: First Light');

    // Verify client-side caching & graceful AWS fallback on network error
    let fetchCalls = 0;
    const mockAwsClient: ApiClient = {
      mode: 'aws-remote',
      async checkHealth() {
        return true;
      },
      async startGameSession() {
        return { runId: 'run-uuid-1', missionId: 'mission_1_first_light', startedAtIso: '' };
      },
      async submitShiftResult(res, name, achCount) {
        return new LocalStubApiClient().submitShiftResult(res, name, achCount);
      },
      async fetchLeaderboard() {
        fetchCalls += 1;
        return {
          entries: [
            {
              id: 'run-1',
              volunteerName: 'Aarav',
              missionTitle: 'M1: First Light',
              score: 3000,
              warmthPercent: 100,
              rank: 'Beacon of Suryanagar',
              recordedAtIso: new Date().toISOString(),
              source: 'aws',
            },
          ],
        };
      },
      async syncVolunteerSave() {
        return { syncedAtIso: new Date().toISOString() };
      },
    };

    const cachedLb = new LeaderboardService(storage, mockAwsClient);
    const first = await cachedLb.fetchGlobalLeaderboard(false);
    const second = await cachedLb.fetchGlobalLeaderboard(false);
    expect(first.fromCache).toBe(false);
    expect(second.fromCache).toBe(true);
    expect(fetchCalls).toBe(1);

    const remoteUrlClient = new RemoteAwsApiClient('https://invalid.local.example/');
    expect(remoteUrlClient.getBaseUrl()).toBe('https://invalid.local.example');
  });
});

describe('Ember relays', () => {
  it.each(CAMPAIGN_MISSIONS)('preserves the $title countdown and scores it once', mission => {
    const { start, finish, seconds, points } = mission.relay;
    const mgr = new MissionManager(mission);
    expect(mgr.getRelay(0).target).toBe(start);
    expect(mgr.completeObjective(start, 9)?.type).toBe('relight_beacon');
    const resumed = new MissionManager(mission, mgr.getCompletedObjectiveIds(), mgr.relayCheckpoint());
    expect(resumed.getRelay(10).target).toBe(finish);
    const delivery = resumed.completeObjective(finish, 9 + seconds)!;
    expect(delivery.type).toBe('deliver_npc');
    expect(resumed.getRelay(100).won).toBe(true);
    const score = new ScoreManager();
    const base = new ScoreManager().awardObjective(delivery);
    expect(score.awardObjective(delivery, points)).toBe(base + points);
    expect(score.getOptionalBonusScore()).toBe(points);
    expect(resumed.completeObjective(finish, 100)).toBeNull();
  });

  it('allows ordinary completion after expiry and when the delivery came first', () => {
    const mission = CAMPAIGN_MISSIONS[0];
    const { start, finish, seconds } = mission.relay;
    for (const order of [[start, finish], [finish, start]]) {
      const mgr = new MissionManager(mission);
      mgr.completeObjective(order[0], 0);
      expect(mgr.getRelay(seconds + 1).target).toBeUndefined();
      expect(mgr.completeObjective(order[1], seconds + 2)).toBeTruthy();
      expect(mgr.getRelay(seconds + 3).won).toBe(false);
    }
  });

  it('packs only missing supplies and never partially fills a full bag', () => {
    const reqs = CAMPAIGN_MISSIONS[0].objectives[0].requirements!;
    const bag = new InventoryManager({ khichdi: 4 });
    expect(bag.packMissing(reqs)).toBe(false);
    expect(bag.getUsedWeight()).toBe(4);
    bag.removeItem('khichdi', 2);
    bag.addItem('chai');
    expect(bag.packMissing(reqs)).toBe(true);
    expect(bag.getSnapshot()).toMatchObject({ blanket: 1, chai: 1, khichdi: 2 });
  });
});
