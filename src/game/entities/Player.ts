import Phaser from 'phaser';
import type { Direction } from '../types';
import {
  CHAI_BOOST_MULTIPLIER,
  PLAYER_BASE_SPEED,
  PLAYER_SPRINT_SPEED,
} from '../../utils/constants';
import { clamp, lerp } from '../../utils/math';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { AudioManager } from '../managers/AudioManager';

export class Player extends Phaser.Physics.Arcade.Sprite {
  private facing: Direction = 'down';
  private stamina = 100;
  private chaiBoostRemainingMs = 0;
  private stepTimerMs = 0;
  private actionLockMs = 0;
  private velX = 0;
  private velY = 0;
  private distanceWalkedPx = 0;
  private prevX: number;
  private prevY: number;
  private readonly audioManager: AudioManager | null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    audioManager: AudioManager | null = null,
  ) {
    super(scene, x, y, ASSET_KEYS.PLAYER_SHEET, 4);
    this.audioManager = audioManager;
    this.prevX = x;
    this.prevY = y;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setCollideWorldBounds(true);
    // Tight 10x7 foot collider for 16x20 sprite navigating narrow bazaar lanes smoothly
    this.setBodySize(10, 7);
    this.setOffset(3, 12);
    this.setDepth(this.y + 8);
    this.play(`aarav-idle-${this.facing}`, true);
  }

  public getFacing(): Direction {
    return this.facing;
  }

  public getStamina(): number {
    return Math.round(this.stamina);
  }

  public getDistanceWalkedPx(): number {
    return this.distanceWalkedPx;
  }

  public setDistanceWalkedPx(dist: number): void {
    this.distanceWalkedPx = Math.max(0, dist);
  }

  public hasChaiBoost(): boolean {
    return this.chaiBoostRemainingMs > 0;
  }

  public getChaiBoostSeconds(): number {
    return Math.ceil(this.chaiBoostRemainingMs / 1000);
  }

  public applyChaiBoost(durationMs = 20000): void {
    this.stamina = 100;
    this.chaiBoostRemainingMs = Math.max(this.chaiBoostRemainingMs, durationMs);
  }

  public playInteractAnimation(): void {
    this.actionLockMs = 340;
    this.play(`aarav-interact-${this.facing}`, true);
  }

  public playDeliverAnimation(): void {
    this.actionLockMs = 500;
    this.play(`aarav-deliver-${this.facing}`, true);
  }

  public updateMovement(
    deltaMs: number,
    moveX: number,
    moveY: number,
    sprintHeld: boolean,
    locked = false,
    envSpeedMultiplier = 1,
    envStaminaDrainMultiplier = 1,
  ): void {
    const dtSec = Math.min(0.05, deltaMs / 1000);

    // Track actual displaced distance for route efficiency telemetry
    const movedStep = Math.hypot(this.x - this.prevX, this.y - this.prevY);
    if (movedStep > 0.05 && movedStep < 64) {
      this.distanceWalkedPx += movedStep;
    }
    this.prevX = this.x;
    this.prevY = this.y;

    if (!locked && this.chaiBoostRemainingMs > 0) {
      this.chaiBoostRemainingMs = Math.max(0, this.chaiBoostRemainingMs - deltaMs);
    }
    if (this.actionLockMs > 0) {
      this.actionLockMs = Math.max(0, this.actionLockMs - deltaMs);
      this.velX = 0;
      this.velY = 0;
      this.setVelocity(0, 0);
      this.setDepth(this.y + 8);
      return;
    }

    if (locked) {
      this.velX = lerp(this.velX, 0, Math.min(1, dtSec * 22));
      this.velY = lerp(this.velY, 0, Math.min(1, dtSec * 22));
      this.setVelocity(0, 0);
      this.play(`aarav-idle-${this.facing}`, true);
      this.setDepth(this.y + 8);
      return;
    }

    const inputMag = Math.hypot(moveX, moveY);
    const moving = inputMag > 0.12;
    const canSprint = sprintHeld && moving && (this.stamina > 4 || this.chaiBoostRemainingMs > 0);

    if (canSprint) {
      if (this.chaiBoostRemainingMs <= 0) {
        this.stamina = clamp(
          this.stamina - dtSec * 25 * envStaminaDrainMultiplier,
          0,
          100,
        );
      }
    } else {
      const regenRate = moving ? 14 : 28;
      this.stamina = clamp(this.stamina + dtSec * regenRate, 0, 100);
    }

    let maxSpeed = (canSprint ? PLAYER_SPRINT_SPEED : PLAYER_BASE_SPEED) * envSpeedMultiplier;
    if (this.chaiBoostRemainingMs > 0) {
      maxSpeed *= CHAI_BOOST_MULTIPLIER;
    }

    if (moving) {
      const nx = moveX / Math.max(1, inputMag);
      const ny = moveY / Math.max(1, inputMag);
      const targetVx = nx * maxSpeed;
      const targetVy = ny * maxSpeed;

      // Crisp acceleration (reaches full pace in ~80ms) for smooth tactile control
      const accelBlend = Math.min(1, dtSec * 16);
      this.velX = lerp(this.velX, targetVx, accelBlend);
      this.velY = lerp(this.velY, targetVy, accelBlend);
      this.setVelocity(this.velX, this.velY);

      if (Math.abs(nx) > Math.abs(ny)) {
        this.facing = nx < 0 ? 'left' : 'right';
      } else {
        this.facing = ny < 0 ? 'up' : 'down';
      }

      this.play(`aarav-walk-${this.facing}`, true);
      this.anims.timeScale = canSprint ? 1.32 : 1.0;

      this.stepTimerMs += deltaMs * (canSprint ? 1.3 : 1.0);
      if (this.stepTimerMs >= 260) {
        this.stepTimerMs = 0;
        this.audioManager?.playFootstep();
      }
    } else {
      const decelBlend = Math.min(1, dtSec * 22);
      this.velX = lerp(this.velX, 0, decelBlend);
      this.velY = lerp(this.velY, 0, decelBlend);
      if (Math.abs(this.velX) < 3) this.velX = 0;
      if (Math.abs(this.velY) < 3) this.velY = 0;
      this.setVelocity(this.velX, this.velY);
      this.anims.timeScale = 1.0;
      this.play(`aarav-idle-${this.facing}`, true);
      this.stepTimerMs = 200;
    }

    this.setDepth(this.y + 8);
  }
}
