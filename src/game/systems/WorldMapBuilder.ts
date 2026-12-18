import Phaser from 'phaser';
import type { DistrictId, SupplyType } from '../types';
import { ANIM_KEYS, ASSET_KEYS } from '../managers/AssetManifest';
import { NPCS } from '../data/npcs';
import { NpcEntity } from '../entities/NpcEntity';
import {
  BeaconProp,
  BonfireProp,
  FogBankProp,
  GarlandProp,
  LanternProp,
  ObstacleCartProp,
  PickupProp,
  WindowProp,
} from '../entities/WorldProp';

export interface BuiltWorld {
  map: Phaser.Tilemaps.Tilemap;
  groundLayer: Phaser.Tilemaps.TilemapLayer;
  roadsLayer: Phaser.Tilemaps.TilemapLayer;
  buildingBaseLayer: Phaser.Tilemaps.TilemapLayer;
  decorationsLayer: Phaser.Tilemaps.TilemapLayer;
  foregroundLayer: Phaser.Tilemaps.TilemapLayer;
  collisionLayer: Phaser.Tilemaps.TilemapLayer;
  spawnPoint: Phaser.Math.Vector2;
  depotZonePos: Phaser.Math.Vector2;
  chaiZonePos: Phaser.Math.Vector2;
  npcs: NpcEntity[];
  lanterns: LanternProp[];
  windows: WindowProp[];
  garlands: GarlandProp[];
  fogBanks: FogBankProp[];
  obstacles: ObstacleCartProp[];
  pickups: PickupProp[];
  beacons: BeaconProp[];
  bonfire: BonfireProp | null;
  waterAnimTimer: Phaser.Time.TimerEvent;
}

function getTiledProp<T>(
  obj: Phaser.Types.Tilemaps.TiledObject,
  key: string,
  fallback: T,
): T {
  const props = obj.properties as Array<{ name: string; value: unknown }> | undefined;
  if (!Array.isArray(props)) return fallback;
  const hit = props.find((p) => p.name === key);
  return hit !== undefined ? (hit.value as T) : fallback;
}

export class WorldMapBuilder {
  public static build(scene: Phaser.Scene): BuiltWorld {
    const map = scene.make.tilemap({ key: ASSET_KEYS.TILEMAP_SURYANAGAR });
    const tileset = map.addTilesetImage('suryanagar', ASSET_KEYS.TILESET_IMAGE);
    if (!tileset) {
      throw new Error('Failed to bind suryanagar tileset.');
    }

    const groundLayer = map.createLayer('Ground', tileset, 0, 0, false) as Phaser.Tilemaps.TilemapLayer;
    const roadsLayer = map.createLayer('Roads', tileset, 0, 0, false) as Phaser.Tilemaps.TilemapLayer;
    const buildingBaseLayer = map.createLayer('BuildingBase', tileset, 0, 0, false) as Phaser.Tilemaps.TilemapLayer;
    const decorationsLayer = map.createLayer('Decorations', tileset, 0, 0, false) as Phaser.Tilemaps.TilemapLayer;
    const foregroundLayer = map.createLayer('Foreground', tileset, 0, 0, false) as Phaser.Tilemaps.TilemapLayer;
    const collisionLayer = map.createLayer('Collision', tileset, 0, 0, false) as Phaser.Tilemaps.TilemapLayer;

    groundLayer.setDepth(0).setVertexRoundMode('fullAuto');
    roadsLayer.setDepth(1).setVertexRoundMode('fullAuto');
    buildingBaseLayer.setDepth(3).setVertexRoundMode('fullAuto');
    decorationsLayer.setDepth(4).setVertexRoundMode('fullAuto');
    foregroundLayer.setDepth(2200).setVertexRoundMode('fullAuto');
    collisionLayer.setVisible(false);

    // Subtle cool night-ambient tint on terrain so warm ADD pools create crisp light-vs-shadow depth without Light2D shader bottlenecks
    groundLayer.setTint(0xcbd8f2);
    roadsLayer.setTint(0xd6e1f7);
    decorationsLayer.setTint(0xebf1fc);

    // Animate Surya Canal water tiles (Row 18 cols 18..21 -> gids 505..508)
    const waterTiles = groundLayer.filterTiles(
      (t: Phaser.Tilemaps.Tile) => t.index >= 505 && t.index <= 508,
    );
    let waterFrameOffset = 0;
    const waterAnimTimer = scene.time.addEvent({
      delay: 280,
      loop: true,
      callback: () => {
        waterFrameOffset = (waterFrameOffset + 1) % 4;
        for (const t of waterTiles) {
          t.index = 505 + ((t.x + t.y + waterFrameOffset) % 4);
        }
      },
    });

    const collectObjects = (layerName: string) =>
      map.getObjectLayer(layerName)?.objects ?? [];

    const allObjects = [
      ...collectObjects('Navigation'),
      ...collectObjects('Interactive'),
      ...collectObjects('Lighting'),
    ];

    let spawnPoint = new Phaser.Math.Vector2(11 * 16 + 8, 27 * 16 + 8);
    let depotZonePos = new Phaser.Math.Vector2(10 * 16 + 8, 25 * 16 + 8);
    let chaiZonePos = new Phaser.Math.Vector2(26 * 16 + 8, 43 * 16 + 8);

    const npcs: NpcEntity[] = [];
    const lanterns: LanternProp[] = [];
    const windows: WindowProp[] = [];
    const garlands: GarlandProp[] = [];
    const fogBanks: FogBankProp[] = [];
    const obstacles: ObstacleCartProp[] = [];
    const pickups: PickupProp[] = [];
    const beacons: BeaconProp[] = [];
    let bonfire: BonfireProp | null = null;

    for (const obj of allObjects) {
      const ox = obj.x ?? 0;
      const oy = obj.y ?? 0;
      const kind = obj.type ?? '';
      const districtId = getTiledProp<DistrictId>(obj, 'district', 'old_bazaar');

      switch (kind) {
        case 'spawn':
          spawnPoint = new Phaser.Math.Vector2(ox, oy);
          break;
        case 'depot': {
          depotZonePos = new Phaser.Math.Vector2(ox, oy);
          scene.add
            .image(ox, oy + 4, ASSET_KEYS.LIGHT_MASK)
            .setScale(0.98)
            .setTint(0xffbe55)
            .setAlpha(0.32)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(2);
          break;
        }
        case 'chai_stall': {
          chaiZonePos = new Phaser.Math.Vector2(ox, oy);
          const samovar = scene.add
            .sprite(ox + 18, oy - 6, ASSET_KEYS.WORLD_PROPS, 14)
            .setDepth(oy + 5);
          samovar.play(ANIM_KEYS.CHAI_STEAM, true);

          // Single dual-stop radial warm pool across Raju's chai stall counter, bulbs & cobblestones
          scene.add
            .image(ox - 4, oy - 4, ASSET_KEYS.LIGHT_MASK)
            .setScale(1.32)
            .setTint(0xffbe55)
            .setAlpha(0.38)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(2);
          if (scene.renderer.type === Phaser.WEBGL) {
            scene.add
              .pointlight(ox - 2, oy - 12, 0xffae42, 42, 0.18, 0.1)
              .setDepth(2);
          }

          scene.add
            .particles(ox + 18, oy - 12, ASSET_KEYS.PARTICLES, {
              frame: 3,
              frequency: 260,
              lifespan: { min: 700, max: 1200 },
              speedY: { min: -16, max: -8 },
              speedX: { min: -4, max: 5 },
              scale: { start: 0.35, end: 0.7 },
              alpha: { start: 0.45, end: 0 },
            })
            .setDepth(oy + 14);
          break;
        }
        case 'npc': {
          const npcId = getTiledProp<string>(obj, 'npcId', '');
          const def = NPCS[npcId];
          if (def) {
            const npc = new NpcEntity(scene, ox, oy, def);
            npcs.push(npc);
          }
          break;
        }
        case 'lantern': {
          const startWarm = getTiledProp<boolean>(obj, 'startWarm', false);
          lanterns.push(new LanternProp(scene, ox, oy, districtId, startWarm));
          break;
        }
        case 'window':
          windows.push(new WindowProp(scene, ox, oy, districtId));
          break;
        case 'garland':
          garlands.push(new GarlandProp(scene, ox, oy, districtId));
          break;
        case 'bonfire':
          bonfire = new BonfireProp(scene, ox, oy);
          break;
        case 'obstacle': {
          const obstacleId = getTiledProp<string>(obj, 'obstacleId', 'north_gate_cart');
          const missionOnly = getTiledProp<string | undefined>(obj, 'missionOnly', undefined);
          const cart = new ObstacleCartProp(scene, ox, oy, obstacleId, missionOnly);
          obstacles.push(cart);
          break;
        }
        case 'pickup': {
          const pickupId = getTiledProp<string>(obj, 'pickupId', obj.name ?? 'pickup');
          const supplyType = getTiledProp<SupplyType>(obj, 'supplyType', 'warmer');
          const quantity = getTiledProp<number>(obj, 'quantity', 1);
          const frame = getTiledProp<number>(obj, 'frame', 16);
          const item = new PickupProp(
            scene,
            ox,
            oy,
            pickupId,
            supplyType,
            quantity,
            frame,
            districtId,
          );
          pickups.push(item);
          break;
        }
        case 'beacon': {
          const beaconId = getTiledProp<string>(obj, 'beaconId', obj.name ?? 'beacon');
          const label = getTiledProp<string>(obj, 'label', 'Signal Brazier');
          beacons.push(new BeaconProp(scene, ox, oy, beaconId, districtId, label));
          break;
        }
        case 'fog': {
          const intensity = getTiledProp<number>(obj, 'intensity', 0.5);
          fogBanks.push(new FogBankProp(scene, ox, oy, districtId, intensity));
          break;
        }
        default:
          break;
      }
    }

    return {
      map,
      groundLayer,
      roadsLayer,
      buildingBaseLayer,
      decorationsLayer,
      foregroundLayer,
      collisionLayer,
      spawnPoint,
      depotZonePos,
      chaiZonePos,
      npcs,
      lanterns,
      windows,
      garlands,
      fogBanks,
      obstacles,
      pickups,
      beacons,
      bonfire,
      waterAnimTimer,
    };
  }
}
