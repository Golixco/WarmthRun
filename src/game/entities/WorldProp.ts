import Phaser from 'phaser';
import type { DistrictId } from '../types';
import { ANIM_KEYS, ASSET_KEYS } from '../managers/AssetManifest';
import { TILE_SIZE } from '../../utils/constants';
import { obstacleFootprint } from '../physics/ObstacleFootprint';

export class LanternProp extends Phaser.GameObjects.Sprite {
  public readonly districtId: DistrictId;
  private warm: boolean;
  private halo: Phaser.GameObjects.PointLight | null = null;
  private maskGlow: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    districtId: DistrictId,
    startWarm = false,
  ) {
    super(scene, x, y - 5, ASSET_KEYS.WORLD_PROPS, startWarm ? 1 : 0);
    this.districtId = districtId;
    this.warm = startWarm;

    scene.add.existing(this);
    this.setDepth(y + 6);

    // Single dual-stop radial light mask pool at ground depth 2
    this.maskGlow = scene.add
      .image(x, y - 2, ASSET_KEYS.LIGHT_MASK)
      .setScale(startWarm ? 1.04 : 0.42)
      .setTint(startWarm ? 0xffbe55 : 0x7ec0de)
      .setAlpha(startWarm ? 0.34 : 0.11)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(2);

    if (scene.renderer.type === Phaser.WEBGL) {
      this.halo = scene.add
        .pointlight(
          x,
          y - 10,
          startWarm ? 0xffb74d : 0x7ec0de,
          startWarm ? 32 : 16,
          startWarm ? 0.15 : 0.06,
          0.08,
        )
        .setDepth(y + 7);
    }

    if (startWarm) {
      this.play(ANIM_KEYS.LANTERN_WARM, true);
    }
  }

  public isWarm(): boolean {
    return this.warm;
  }

  public igniteWarmth(): void {
    if (this.warm) return;
    this.warm = true;
    this.play(ANIM_KEYS.LANTERN_WARM, true);

    this.maskGlow.setTint(0xffbe55);
    this.scene.tweens.add({
      targets: this.maskGlow,
      scale: 1.08,
      alpha: 0.36,
      duration: 850,
      ease: 'Cubic.easeOut',
    });

    if (this.halo) {
      this.halo.color.setTo(255, 190, 88);
      this.scene.tweens.add({
        targets: this.halo,
        radius: 34,
        intensity: 0.16,
        duration: 850,
        ease: 'Cubic.easeOut',
      });
    }
  }
}

export class WindowProp extends Phaser.GameObjects.Sprite {
  public readonly districtId: DistrictId;
  private lit = false;

  constructor(scene: Phaser.Scene, x: number, y: number, districtId: DistrictId) {
    super(scene, x, y - 4, ASSET_KEYS.WORLD_PROPS, 3);
    this.districtId = districtId;
    scene.add.existing(this);
    this.setDepth(6);
  }

  public isLit(): boolean {
    return this.lit;
  }

  public illuminate(): void {
    if (this.lit) return;
    this.lit = true;
    this.play(ANIM_KEYS.WINDOW_LIT, true);

    // Subtle warm window sill spill onto wall/pavement without white blowout
    this.scene.add
      .image(this.x, this.y + 10, ASSET_KEYS.LIGHT_MASK)
      .setScale(0.45)
      .setTint(0xffaa44)
      .setAlpha(0.14)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(2);

    if (this.scene.renderer.type === Phaser.WEBGL) {
      const glow = this.scene.add
        .pointlight(this.x, this.y, 0xffb84d, 18, 0.08, 0.14)
        .setDepth(7);
      this.scene.tweens.add({
        targets: glow,
        intensity: 0.12,
        duration: 700,
        ease: 'Sine.easeOut',
      });
    }
  }
}

export class GarlandProp extends Phaser.GameObjects.Sprite {
  public readonly districtId: DistrictId;
  private lit = false;

  constructor(scene: Phaser.Scene, x: number, y: number, districtId: DistrictId) {
    super(scene, x, y - 2, ASSET_KEYS.WORLD_PROPS, 12);
    this.districtId = districtId;
    scene.add.existing(this);
    this.setDepth(2205);
  }

  public illuminate(): void {
    if (this.lit) return;
    this.lit = true;
    this.setFrame(13);
  }
}

export class BonfireProp extends Phaser.GameObjects.Sprite {
  private lit = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y - 4, ASSET_KEYS.WORLD_PROPS, 8);
    scene.add.existing(this);
    this.setDepth(y + 6);
  }

  public isLit(): boolean {
    return this.lit;
  }

  public ignite(): void {
    if (this.lit) return;
    this.lit = true;
    this.play(ANIM_KEYS.BONFIRE_BURN, true);

    this.scene.add
      .image(this.x, this.y - 2, ASSET_KEYS.LIGHT_MASK)
      .setScale(1.18)
      .setTint(0xffae42)
      .setAlpha(0.38)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(2);

    if (this.scene.renderer.type === Phaser.WEBGL) {
      this.scene.add
          .pointlight(this.x, this.y - 3, 0xffae42, 44, 0.18, 0.1)
          .setDepth(2);
    }

    this.scene.add
      .particles(this.x, this.y - 4, ASSET_KEYS.PARTICLES, {
        frame: 1,
        lifespan: { min: 700, max: 1400 },
        speedY: { min: -24, max: -10 },
        speedX: { min: -10, max: 10 },
        scale: { start: 0.55, end: 0.08 },
        alpha: { start: 0.95, end: 0 },
        frequency: 95,
        blendMode: 'ADD',
      })
      .setDepth(this.depth + 2);
  }
}

export class ObstacleCartProp extends Phaser.Physics.Arcade.Sprite {
  public readonly obstacleId: string;
  public readonly footprint: ReturnType<typeof obstacleFootprint>;
  public readonly missionOnly?: string;
  private cleared = false;
  private extraBeam: Phaser.GameObjects.Sprite | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    obstacleId: string,
    missionOnly?: string,
  ) {
    const isBridgeBarrier = obstacleId === 'central_bridge_barrier';
    super(scene, x, isBridgeBarrier ? y - 8 : y - 4, ASSET_KEYS.WORLD_PROPS, isBridgeBarrier ? 21 : 6);
    this.obstacleId = obstacleId;
    this.footprint = obstacleFootprint(obstacleId, x, y);
    this.missionOnly = missionOnly;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(y + 8);

    if (isBridgeBarrier) {
      // Visual companion timber beam so the 4-tile central canal bridge is visibly gated!
      this.extraBeam = scene.add
        .sprite(x, y + 22, ASSET_KEYS.WORLD_PROPS, 21)
        .setDepth(y + 24);
    }
    if (this.body instanceof Phaser.Physics.Arcade.StaticBody) {
      // Use map coordinates for both crossings, including the 3-tile north shortcut gate.
      // updateFromGameObject would shrink the collision area back to a single sprite.
      const { column, firstRow, rows } = this.footprint;
      this.body.setSize(TILE_SIZE, rows * TILE_SIZE, false);
      this.body.setOffset(column * TILE_SIZE - this.body.x, firstRow * TILE_SIZE - this.body.y);
    }
  }

  public isCleared(): boolean {
    return this.cleared;
  }

  public setMissionActive(active: boolean): void {
    this.setVisible(active);
    this.extraBeam?.setVisible(active);
    if (this.body instanceof Phaser.Physics.Arcade.StaticBody) {
      this.body.enable = active && !this.cleared;
    }
  }

  public clearObstacle(): void {
    if (this.cleared) return;
    this.cleared = true;
    this.setFrame(this.obstacleId === 'central_bridge_barrier' ? 22 : 7);
    this.extraBeam?.setFrame(22);
    if (this.body instanceof Phaser.Physics.Arcade.StaticBody) {
      this.body.enable = false;
    }

    this.scene.tweens.add({
      targets: this,
      x: this.x - 18,
      y: this.y - 26,
      duration: 750,
      ease: 'Cubic.easeOut',
    });
    if (this.extraBeam) {
      this.scene.tweens.add({
        targets: this.extraBeam,
        x: this.extraBeam.x - 18,
        y: this.extraBeam.y + 18,
        duration: 750,
        ease: 'Cubic.easeOut',
      });
    }
  }
}

export class PickupProp extends Phaser.GameObjects.Sprite {
  public readonly pickupId: string;
  public readonly supplyType: import('../types').SupplyType;
  public readonly quantity: number;
  public readonly districtId: DistrictId;
  private collected = false;
  private readonly glow: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    pickupId: string,
    supplyType: import('../types').SupplyType,
    quantity: number,
    frame: number,
    districtId: DistrictId,
  ) {
    super(scene, x, y - 4, ASSET_KEYS.WORLD_PROPS, frame);
    this.pickupId = pickupId;
    this.supplyType = supplyType;
    this.quantity = quantity;
    this.districtId = districtId;

    scene.add.existing(this);
    this.setDepth(y + 6);

    this.glow = scene.add
      .image(x, y - 2, ASSET_KEYS.LIGHT_MASK)
      .setScale(0.38)
      .setTint(supplyType === 'emergency_kit' ? 0xff7b6b : 0xffd166)
      .setAlpha(0.26)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(y + 5);

    scene.tweens.add({
      targets: this,
      y: this.y - 3,
      duration: 950,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  public isCollected(): boolean {
    return this.collected;
  }

  public setCollectedState(): void {
    this.collected = true;
    this.setVisible(false);
    this.glow.setVisible(false);
  }

  public collectWithAnimation(targetX: number, targetY: number): void {
    if (this.collected) return;
    this.collected = true;
    this.scene.tweens.killTweensOf(this);
    this.glow.setVisible(false);

    this.scene.tweens.add({
      targets: this,
      x: targetX,
      y: targetY - 8,
      scale: 0.45,
      alpha: 0,
      duration: 340,
      ease: 'Back.easeIn',
      onComplete: () => this.setVisible(false),
    });
  }
}

export class BeaconProp extends Phaser.GameObjects.Sprite {
  public readonly beaconId: string;
  public readonly districtId: DistrictId;
  public readonly label: string;
  private lit = false;
  private glow: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    beaconId: string,
    districtId: DistrictId,
    label: string,
  ) {
    super(scene, x, y - 4, ASSET_KEYS.WORLD_PROPS, 18);
    this.beaconId = beaconId;
    this.districtId = districtId;
    this.label = label;

    scene.add.existing(this);
    this.setDepth(y + 6);

    this.glow = scene.add
      .image(x, y - 6, ASSET_KEYS.LIGHT_MASK)
      .setScale(0.32)
      .setTint(0x7ec0de)
      .setAlpha(0.16)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(y + 5);
  }

  public isLit(): boolean {
    return this.lit;
  }

  public ignite(): void {
    if (this.lit) return;
    this.lit = true;
    this.play(ANIM_KEYS.BEACON_LIT, true);

    this.glow.setTint(0xffb74d);
    this.scene.tweens.add({
      targets: this.glow,
      scale: 1.05,
      alpha: 0.36,
      duration: 600,
      ease: 'Cubic.easeOut',
    });

    if (this.scene.renderer.type === Phaser.WEBGL) {
      this.scene.add
        .pointlight(this.x, this.y - 6, 0xffb74d, 44, 0.25, 0.09)
        .setDepth(this.depth + 1);
    }
  }
}

export class FogBankProp extends Phaser.GameObjects.Image {
  public readonly districtId: DistrictId;
  private readonly baseAlpha: number;
  private currentScale = 1;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    districtId: DistrictId,
    intensity: number,
  ) {
    super(scene, x, y, ASSET_KEYS.FOG_PUFF);
    this.districtId = districtId;
    this.baseAlpha = intensity;

    scene.add.existing(this);
    this.setScale(1.45);
    this.setAlpha(intensity);
    this.setDepth(2500);

    scene.tweens.add({
      targets: this,
      x: x + Phaser.Math.Between(-16, 16),
      y: y + Phaser.Math.Between(-8, 8),
      duration: Phaser.Math.Between(3600, 5600),
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  public attenuate(factor: number): void {
    this.currentScale = Math.max(0.18, this.currentScale * factor);
    this.scene.tweens.add({
      targets: this,
      alpha: this.baseAlpha * this.currentScale,
      scale: 1.45 * (0.7 + 0.3 * this.currentScale),
      duration: 1200,
      ease: 'Sine.easeOut',
    });
  }
}
