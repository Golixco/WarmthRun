import Phaser from 'phaser';
import type { DistrictId, WeatherCondition } from '../types';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { getAppServices } from '../managers/ServiceLocator';
import { clamp, distanceBetween, lerp } from '../../utils/math';
import type { FogBankProp } from '../entities/WorldProp';
import type { Player } from '../entities/Player';
import { WinterFootsteps } from '../effects/WinterFootsteps';

export const WEATHER_LABELS: Record<WeatherCondition, string> = {
  normal_night: 'Clear Winter Night',
  dense_fog: 'Dense River Mist',
  strong_cold_wind: 'Cold North Gusts',
  limited_visibility: 'Low Frost Visibility',
};

export class WeatherLightingSystem {
  private readonly scene: Phaser.Scene;
  private readonly fogBanks: FogBankProp[];
  private playerHalo: Phaser.GameObjects.PointLight | null = null;
  private footsteps?: WinterFootsteps;
  private calm = false;
  private playerMaskGlow: Phaser.GameObjects.Image | null = null;
  private frostEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private cityWarmth = 0;
  private condition: WeatherCondition = 'normal_night';
  private baseCondition: WeatherCondition = 'normal_night';

  constructor(
    scene: Phaser.Scene,
    fogBanks: FogBankProp[],
    initialCondition: WeatherCondition = 'normal_night',
  ) {
    this.scene = scene;
    this.fogBanks = fogBanks;
    this.baseCondition = initialCondition;
    this.condition = initialCondition;
    this.applyAmbientLighting();
  }

  public getCondition(): WeatherCondition {
    return this.condition;
  }

  public getWeatherLabel(): string {
    return WEATHER_LABELS[this.condition];
  }

  public setDistrictCondition(districtId: DistrictId): void {
    // Dynamically shift conditions by district & base mission profile while keeping playability fair
    if (this.baseCondition === 'strong_cold_wind') {
      this.condition =
        districtId === 'fogline' ? 'limited_visibility' : 'strong_cold_wind';
    } else if (this.baseCondition === 'dense_fog') {
      this.condition = districtId === 'old_bazaar' ? 'normal_night' : 'dense_fog';
    } else {
      this.condition = districtId === 'fogline' ? 'dense_fog' : 'normal_night';
    }

    this.applyAmbientLighting();
    this.applyParticleProfile();
  }

  public setCondition(condition: WeatherCondition): void {
    this.condition = condition;
    this.applyAmbientLighting();
    this.applyParticleProfile();
  }

  public attachPlayerLantern(player: Player): void {
    this.footsteps = new WinterFootsteps(this.scene, player);
    // Dual-stop warm lantern ground pool baked into single pass at depth 2
    this.playerMaskGlow = this.scene.add
      .image(player.x, player.y + 3, ASSET_KEYS.LIGHT_MASK)
      .setScale(0.92)
      .setTint(0xffc25c)
      .setAlpha(0.34)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(2);

    if (this.scene.renderer.type === Phaser.WEBGL) {
      this.playerHalo = this.scene.add
        .pointlight(player.x, player.y + 2, 0xffb74d, 32, 0.14, 0.08)
        .setDepth(2);
    }

    const reduced = getAppServices().saveManager.isReducedMotion();
    this.frostEmitter = this.scene.add
      .particles(0, 0, ASSET_KEYS.PARTICLES, {
        frame: [0, 4, 5, 6, 7],
        frequency: reduced ? 650 : 95,
        quantity: reduced ? 1 : 2,
        lifespan: { min: 2200, max: 3600 },
        speedX: { min: -24, max: -8 },
        speedY: { min: 14, max: 28 },
        scale: { start: 0.55, end: 0.45 },
        alpha: { start: 0.7, end: 0 },
        emitZone: {
          type: 'random',
          source: new Phaser.Geom.Rectangle(-235, -145, 470, 290),
        },
      })
      .setDepth(2600);

    if (reduced) {
      this.frostEmitter.stop();
    }
    this.frostEmitter.startFollow(player);
    this.applyParticleProfile();
  }

  public getEnvironmentPaceModifier(player: Player, moveX: number): {
    speedMultiplier: number;
    staminaDrainMultiplier: number;
  } {
    if (player.hasChaiBoost()) {
      return { speedMultiplier: 1, staminaDrainMultiplier: 1 };
    }
    if (this.condition === 'strong_cold_wind' && moveX > 0) {
      // Gentle headwind pushback when walking east across windy alleys without hot chai
      return { speedMultiplier: 0.89, staminaDrainMultiplier: 1.18 };
    }
    if (this.condition === 'dense_fog') {
      const inHeavyMist = this.fogBanks.some(
        (f) => f.alpha > 0.42 && distanceBetween(player.x, player.y, f.x, f.y) <= 72,
      );
      if (inHeavyMist) {
        return { speedMultiplier: 0.92, staminaDrainMultiplier: 1.1 };
      }
    }
    return { speedMultiplier: 1, staminaDrainMultiplier: 1 };
  }

  public update(player: Player, delta: number): void {
    const calm = getAppServices().saveManager.isReducedMotion();
    if (calm !== this.calm) this.applyParticleProfile();
    this.footsteps?.update(player, delta, calm, this.condition === 'strong_cold_wind');
    const lx = Math.round(player.x) + (player.getFacing() === 'left' ? -4 : 4);
    const ly = Math.round(player.y + 3);
    if (this.playerHalo) {
      this.playerHalo.setPosition(lx, ly);
    }
    if (this.playerMaskGlow) {
      this.playerMaskGlow.setPosition(lx, ly);
    }
  }

  public attenuateFogNear(x: number, y: number, radiusPx: number, districtId: DistrictId): void {
    for (const fog of this.fogBanks) {
      const dist = distanceBetween(x, y, fog.x, fog.y);
      if (dist <= radiusPx) {
        fog.attenuate(0.36);
      } else if (fog.districtId === districtId) {
        fog.attenuate(0.72);
      }
    }
  }

  public setCityWarmth(warmthRatio: number): void {
    this.cityWarmth = clamp(warmthRatio, 0, 1);
    this.applyAmbientLighting();
    this.applyParticleProfile();
  }

  private applyAmbientLighting(): void {
    if (this.playerMaskGlow) {
      const scaleBase = this.condition === 'limited_visibility' ? 0.78 : 0.92;
      this.playerMaskGlow.setScale(lerp(scaleBase, 1.06, this.cityWarmth));
      this.playerMaskGlow.setAlpha(lerp(0.32, 0.38, this.cityWarmth));
    }
  }

  private applyParticleProfile(): void {
    if (!this.frostEmitter) return;
    this.calm = getAppServices().saveManager.isReducedMotion();
    if (this.calm) {
      this.frostEmitter.stop();
      return;
    }
    if (!this.frostEmitter.emitting) {
      this.frostEmitter.start();
    }
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const freqScale = isCoarsePointer ? 1.45 : 1;

    if (this.condition === 'strong_cold_wind') {
      this.frostEmitter.setFrequency(Math.round(lerp(55, 145, this.cityWarmth) * freqScale));
      this.frostEmitter.setParticleSpeed(-56, 16);
    } else if (this.condition === 'dense_fog') {
      this.frostEmitter.setFrequency(Math.round(lerp(80, 195, this.cityWarmth) * freqScale));
      this.frostEmitter.setParticleSpeed(-14, 10);
    } else {
      this.frostEmitter.setFrequency(Math.round(lerp(95, 240, this.cityWarmth) * freqScale));
      this.frostEmitter.setParticleSpeed(-20, 20);
    }
  }
}
