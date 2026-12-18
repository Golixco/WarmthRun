import Phaser from 'phaser';
import type {
  DistrictId,
  MissionObjectiveDefinition,
  WarmthRippleEvent,
} from '../types';
import { GAME_EVENTS, WARMTH_RIPPLE_RADIUS_PX } from '../../utils/constants';
import { distanceBetween } from '../../utils/math';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { AudioManager } from '../managers/AudioManager';
import type { MissionManager } from '../managers/MissionManager';
import { getAppServices } from '../managers/ServiceLocator';
import type { NpcEntity } from '../entities/NpcEntity';
import type { BeaconProp } from '../entities/WorldProp';
import type { RippleEffects } from '../effects/RippleEffects';
import type { WeatherLightingSystem } from './WeatherLightingSystem';
import type { BuiltWorld } from './WorldMapBuilder';

export class WarmthRippleSystem {
  private readonly scene: Phaser.Scene;
  private readonly world: BuiltWorld;
  private readonly lighting: WeatherLightingSystem;
  private readonly effects: RippleEffects;
  private readonly missionManager: MissionManager;
  private readonly audioManager: AudioManager;

  constructor(params: {
    scene: Phaser.Scene;
    world: BuiltWorld;
    lighting: WeatherLightingSystem;
    effects: RippleEffects;
    missionManager: MissionManager;
    audioManager: AudioManager;
  }) {
    this.scene = params.scene;
    this.world = params.world;
    this.lighting = params.lighting;
    this.effects = params.effects;
    this.missionManager = params.missionManager;
    this.audioManager = params.audioManager;
  }

  public hydrateCampaignWorldState(
    carryoverWarmedDistricts: DistrictId[],
    completedObjectiveIds: string[],
    litBeaconIds: string[],
  ): void {
    const warmedSet = new Set(carryoverWarmedDistricts);

    for (const npc of this.world.npcs) {
      const obj = this.missionManager.getObjectiveForNpc(npc.def.id);
      const completedHere = obj ? completedObjectiveIds.includes(obj.id) : false;
      if (warmedSet.has(npc.def.districtId) || completedHere) {
        npc.markWarmed(true);
      }
    }

    for (const win of this.world.windows) {
      if (warmedSet.has(win.districtId)) {
        win.illuminate();
      }
    }
    for (const lantern of this.world.lanterns) {
      if (warmedSet.has(lantern.districtId)) {
        lantern.igniteWarmth();
      }
    }
    for (const garland of this.world.garlands) {
      if (warmedSet.has(garland.districtId)) {
        garland.illuminate();
      }
    }
    for (const beacon of this.world.beacons) {
      if (litBeaconIds.includes(beacon.beaconId)) {
        beacon.ignite();
      }
    }

    // Re-apply ripples gently for objectives already completed in a resumed checkpoint
    for (const objId of completedObjectiveIds) {
      const obj = this.missionManager.getAllObjectives().find((o) => o.id === objId);
      if (!obj) continue;
      this.illuminateRadius(obj.markerX, obj.markerY, WARMTH_RIPPLE_RADIUS_PX, obj.districtId, false);
      if (obj.unlocksObstacleIds) {
        for (const obsId of obj.unlocksObstacleIds) {
          const target = this.world.obstacles.find((o) => o.obstacleId === obsId);
          target?.clearObstacle();
        }
      }
      if (obj.ignitesBonfire && this.world.bonfire) {
        this.world.bonfire.ignite();
      }
    }

    const warmthRatio = this.missionManager.getWarmthPercent() / 100;
    this.lighting.setCityWarmth(warmthRatio);
    this.audioManager.setWarmthMix(warmthRatio);
  }

  public triggerDeliveryRipple(
    npc: NpcEntity,
    objective: MissionObjectiveDefinition,
    pointsEarned: number,
  ): WarmthRippleEvent {
    const x = npc.x;
    const y = npc.y;
    const warmthPercent = this.missionManager.getWarmthPercent();
    const districtWarmth = this.missionManager.getDistrictWarmthPercent(objective.districtId);
    const districtComplete = districtWarmth >= 100;

    this.effects.playWarmthRipple(x, y, `+${pointsEarned} Warmth`);
    this.audioManager.playSfx(ASSET_KEYS.SFX_RIPPLE, 0.85);
    this.audioManager.playSfx(
      objective.ignitesBonfire || districtComplete
        ? ASSET_KEYS.SFX_JINGLE_COMPLETE
        : ASSET_KEYS.SFX_JINGLE_DELIVER,
      0.65,
    );
    const reduced = getAppServices().saveManager.isReducedMotion();
    if (!reduced) {
      this.scene.cameras.main.shake(180, 0.0018);
    }

    this.illuminateRadius(x, y, WARMTH_RIPPLE_RADIUS_PX, objective.districtId, districtComplete);
    npc.markWarmed(false);

    this.lighting.attenuateFogNear(x, y, WARMTH_RIPPLE_RADIUS_PX, objective.districtId);
    this.lighting.setCityWarmth(warmthPercent / 100);
    this.audioManager.setWarmthMix(warmthPercent / 100);

    let unlockedShortcut = false;
    if (objective.unlocksObstacleIds) {
      for (const obsId of objective.unlocksObstacleIds) {
        const target = this.world.obstacles.find((o) => o.obstacleId === obsId);
        if (target && !target.isCleared()) {
          target.clearObstacle();
          unlockedShortcut = true;
        }
      }
      if (unlockedShortcut) {
        this.audioManager.playSfx(ASSET_KEYS.SFX_SHORTCUT, 0.85);
      }
    }

    let ignitedBonfire = false;
    if (objective.ignitesBonfire && this.world.bonfire) {
      this.world.bonfire.ignite();
      ignitedBonfire = true;
      if (!getAppServices().saveManager.isReducedMotion()) {
        this.scene.cameras.main.flash(360, 255, 200, 110, false);
      }
    }

    const event: WarmthRippleEvent = {
      x,
      y,
      districtId: objective.districtId,
      npcId: npc.def.id,
      missionId: objective.id,
      newWarmthPercent: warmthPercent,
      districtComplete,
      unlockedShortcut,
      ignitedBonfire,
    };
    this.scene.events.emit(GAME_EVENTS.WARMTH_RIPPLE, event);
    return event;
  }

  public triggerBeaconRipple(
    beacon: BeaconProp,
    objective: MissionObjectiveDefinition,
    pointsEarned: number,
  ): WarmthRippleEvent {
    beacon.ignite();
    const warmthPercent = this.missionManager.getWarmthPercent();
    const districtComplete = this.missionManager.getDistrictWarmthPercent(objective.districtId) >= 100;

    this.effects.playWarmthRipple(beacon.x, beacon.y, `+${pointsEarned} Beacon`);
    this.audioManager.playSfx(ASSET_KEYS.SFX_RIPPLE, 0.72);
    this.illuminateRadius(
      beacon.x,
      beacon.y,
      WARMTH_RIPPLE_RADIUS_PX * 0.8,
      objective.districtId,
      districtComplete,
    );
    this.lighting.attenuateFogNear(
      beacon.x,
      beacon.y,
      WARMTH_RIPPLE_RADIUS_PX * 0.85,
      objective.districtId,
    );
    this.lighting.setCityWarmth(warmthPercent / 100);
    this.audioManager.setWarmthMix(warmthPercent / 100);

    const event: WarmthRippleEvent = {
      x: beacon.x,
      y: beacon.y,
      districtId: objective.districtId,
      npcId: beacon.beaconId,
      missionId: objective.id,
      newWarmthPercent: warmthPercent,
      districtComplete,
      unlockedShortcut: false,
      ignitedBonfire: false,
    };
    this.scene.events.emit(GAME_EVENTS.WARMTH_RIPPLE, event);
    return event;
  }

  private illuminateRadius(
    x: number,
    y: number,
    radiusPx: number,
    districtId: DistrictId,
    districtComplete: boolean,
  ): void {
    for (const win of this.world.windows) {
      const d = distanceBetween(x, y, win.x, win.y);
      if (d <= radiusPx || (districtComplete && win.districtId === districtId)) {
        this.scene.time.delayedCall(Math.min(500, Math.round(d * 1.3)), () => win.illuminate());
      }
    }
    for (const lantern of this.world.lanterns) {
      const d = distanceBetween(x, y, lantern.x, lantern.y);
      if (d <= radiusPx || (districtComplete && lantern.districtId === districtId)) {
        this.scene.time.delayedCall(Math.min(450, Math.round(d * 1.1)), () => lantern.igniteWarmth());
      }
    }
    for (const garland of this.world.garlands) {
      if (
        distanceBetween(x, y, garland.x, garland.y) <= radiusPx ||
        (districtComplete && garland.districtId === districtId)
      ) {
        garland.illuminate();
      }
    }
  }
}
