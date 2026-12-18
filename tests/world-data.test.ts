import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_ORDER, ACHIEVEMENTS } from '../src/game/data/achievements';
import { getDistrictAtWorldX } from '../src/game/data/districts';
import { CAMPAIGN_MISSIONS } from '../src/game/data/missions';
import { NPCS } from '../src/game/data/npcs';
import { SUPPLIES } from '../src/game/data/supplies';
import { InventoryManager } from '../src/game/managers/InventoryManager';
import { SATCHEL_MAX_WEIGHT, TILE_SIZE } from '../src/utils/constants';

describe('Suryanagar Authored Data & Tiled Map Integrity', () => {
  it('defines all 3 campaign missions cleanly with valid NPCs, markers, and solvable starter satchels', () => {
    expect(CAMPAIGN_MISSIONS).toHaveLength(3);
    expect(CAMPAIGN_MISSIONS.map((m) => m.title)).toEqual([
      'First Light',
      'Through the Fogline',
      'The Last Shelter',
    ]);

    for (const mission of CAMPAIGN_MISSIONS) {
      const starterInv = new InventoryManager(mission.recommendedLoadout);
      expect(starterInv.getUsedWeight()).toBeLessThanOrEqual(SATCHEL_MAX_WEIGHT);

      const reqObjectives = mission.objectives.filter((o) => !o.optional);
      expect(reqObjectives.length).toBeGreaterThanOrEqual(2);

      for (const obj of mission.objectives) {
        if (obj.targetNpcId) {
          expect(NPCS[obj.targetNpcId]).toBeDefined();
        }
        if (obj.requirements) {
          for (const req of obj.requirements) {
            expect(SUPPLIES[req.type]).toBeDefined();
            expect(req.quantity).toBeGreaterThan(0);
          }
        }
      }
    }

    expect(ACHIEVEMENT_ORDER).toHaveLength(5);
    for (const id of ACHIEVEMENT_ORDER) {
      expect(ACHIEVEMENTS[id]).toBeDefined();
    }
  });

  it('classifies world X positions cleanly across all three interconnected districts', () => {
    expect(getDistrictAtWorldX(11 * TILE_SIZE).id).toBe('old_bazaar');
    expect(getDistrictAtWorldX(56 * TILE_SIZE).id).toBe('fogline');
    expect(getDistrictAtWorldX(95 * TILE_SIZE).id).toBe('last_shelter');
  });

  it('ships valid 9-layer Tiled JSON map with pickups, beacons, and mission obstacles matching mission targets', () => {
    const raw = fs.readFileSync(
      path.join(process.cwd(), 'public/assets/maps/suryanagar.json'),
      'utf8',
    );
    const map = JSON.parse(raw) as {
      width: number;
      height: number;
      tilewidth: number;
      tileheight: number;
      layers: Array<{ name: string; objects?: Array<{ name: string; type: string }> }>;
    };
    expect(map.width).toBe(112);
    expect(map.height).toBe(66);
    expect(map.tilewidth).toBe(16);
    expect(map.tileheight).toBe(16);

    const allObjects = map.layers.flatMap((l) => l.objects ?? []);
    const objectNames = new Set(allObjects.map((o) => o.name));
    const types = new Set(allObjects.map((o) => o.type));

    for (const reqType of ['spawn', 'depot', 'chai_stall', 'npc', 'lantern', 'window', 'bonfire', 'obstacle', 'pickup', 'beacon', 'fog']) {
      expect(types.has(reqType)).toBe(true);
    }

    for (const m of CAMPAIGN_MISSIONS) {
      for (const obsId of m.blockedObstacleIds) {
        expect(objectNames.has(obsId)).toBe(true);
      }
      for (const obj of m.objectives) {
        if (obj.targetPickupId) expect(objectNames.has(obj.targetPickupId)).toBe(true);
        if (obj.targetBeaconId) expect(objectNames.has(obj.targetBeaconId)).toBe(true);
        if (obj.targetNpcId) expect(objectNames.has(obj.targetNpcId)).toBe(true);
      }
    }
  });
});
