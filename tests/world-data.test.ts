import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_ORDER, ACHIEVEMENTS } from '../src/game/data/achievements';
import { getDistrictAtWorldX } from '../src/game/data/districts';
import { CAMPAIGN_MISSIONS } from '../src/game/data/missions';
import { NPCS } from '../src/game/data/npcs';
import { SUPPLIES } from '../src/game/data/supplies';
import { InventoryManager } from '../src/game/managers/InventoryManager';
import { RouteField } from '../src/game/systems/RouteField';
import { obstacleFootprint } from '../src/game/physics/ObstacleFootprint';
import { SATCHEL_MAX_WEIGHT, TILE_SIZE } from '../src/utils/constants';

describe('Suryanagar Authored Data & Tiled Map Integrity', () => {
  it('matches the baked street layer to the map grid and packs full pixel-art frames', () => {
    const map = JSON.parse(fs.readFileSync('public/assets/maps/suryanagar.json', 'utf8'));
    const dimensions = (file: string) => {
      const png = fs.readFileSync(path.join('public/assets/tilesets', file + '.png'));
      return [png.readUInt32BE(16), png.readUInt32BE(20)];
    };
    expect(dimensions('winter-streets')).toEqual([map.width * TILE_SIZE, map.height * TILE_SIZE]);
    expect(dimensions('winter-scenery')).toEqual([4 * 64, 3 * 64]);
    expect(dimensions('canal')).toEqual([6 * TILE_SIZE, 6 * 64]);
    expect(dimensions('winter-fx')).toEqual([6 * TILE_SIZE, TILE_SIZE]);
  });

  it('reroutes across the south footbridge while the central crossing is blocked', () => {
    const map = JSON.parse(fs.readFileSync('public/assets/maps/suryanagar.json', 'utf8'));
    const tiles = map.layers.find((layer: { name: string }) => layer.name === 'Collision').data;
    const field = new RouteField(map.width, tiles);
    const tile = (x: number, y: number) => y * map.width + x;
    const start = tile(46, 17);
    const goal = tile(69, 24);
    const marker = map.layers.find((layer: { name: string }) => layer.name === 'Interactive')
      .objects.find((obj: { name: string }) => obj.name === 'central_bridge_barrier');
    const { column, firstRow, rows } = obstacleFootprint(marker.name, marker.x, marker.y);
    const crossing = Array.from({ length: rows }, (_, i) => tile(column, firstRow + i));
    field.build(goal, new Set(crossing));
    const detour = field.trace(start, 200);
    expect(detour.at(-1)).toBe(goal);
    expect(detour.some(t => crossing.includes(t))).toBe(false);
    expect(detour.some(t => t >= tile(0, 49))).toBe(true);
    field.build(goal, new Set());
    const direct = field.trace(start, 200);
    expect(direct.some(t => crossing.includes(t))).toBe(true);
    expect(direct.length).toBeLessThan(detour.length);
    expect(direct.length).toBe(field.steps(start));
  });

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
