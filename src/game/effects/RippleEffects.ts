import Phaser from 'phaser';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { getAppServices } from '../managers/ServiceLocator';
import { pixelTextStyle, WORLD_UI_INV_SCALE } from '../ui/TextStyles';

export class RippleEffects {
  private readonly scene: Phaser.Scene;
  private readonly emberEmitter: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.emberEmitter = scene.add
      .particles(0, 0, ASSET_KEYS.PARTICLES, {
        frame: 1,
        emitting: false,
        lifespan: { min: 650, max: 1250 },
        speed: { min: 20, max: 66 },
        angle: { min: 215, max: 325 },
        gravityY: -16,
        scale: { start: 0.65, end: 0 },
        alpha: { start: 0.95, end: 0 },
        blendMode: 'ADD',
      })
      .setDepth(2700);
  }

  public playWarmthRipple(x: number, y: number, label: string): void {
    const reduced = getAppServices().saveManager.isReducedMotion();
    for (let i = 0; i < (reduced ? 1 : 2); i++) {
      const ring = this.scene.add
        .circle(x, y, 8, 0xffd166, 0.08)
        .setStrokeStyle(2 - i * 0.5, i === 0 ? 0xffd166 : 0xe68a2e, 0.9)
        .setDepth(2650);

      this.scene.tweens.add({
        targets: ring,
        radius: 112 + i * 48,
        alpha: 0,
        delay: i * 160,
        duration: 980,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    this.emberEmitter.explode(reduced ? 8 : 26, x, y - 4);

    const floating = this.scene.add
      .text(
        Math.round(x),
        Math.round(y - 22),
        label,
        pixelTextStyle('hudValue', {
          fontSize: '20px',
          color: '#ffd166',
          stroke: '#090e1a',
          strokeThickness: 4,
        }),
      )
      .setOrigin(0.5)
      .setScale(WORLD_UI_INV_SCALE)
      .setDepth(2800);

    this.scene.tweens.add({
      targets: floating,
      y: Math.round(y - 44),
      alpha: 0,
      duration: 1500,
      ease: 'Cubic.easeOut',
      onComplete: () => floating.destroy(),
    });
  }

  public playCollectBurst(x: number, y: number, label: string, colorHex = '#ffd166'): void {
    const reduced = getAppServices().saveManager.isReducedMotion();
    const ring = this.scene.add
      .circle(x, y, 6, 0xffd166, 0.14)
      .setStrokeStyle(1.5, 0xffd166, 0.9)
      .setDepth(2650);

    this.scene.tweens.add({
      targets: ring,
      radius: 36,
      alpha: 0,
      duration: 450,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    this.emberEmitter.explode(reduced ? 4 : 10, x, y - 4);

    const floating = this.scene.add
      .text(
        Math.round(x),
        Math.round(y - 16),
        label,
        pixelTextStyle('worldTag', {
          fontSize: '18px',
          color: colorHex,
          stroke: '#090e1a',
          strokeThickness: 4,
        }),
      )
      .setOrigin(0.5)
      .setScale(WORLD_UI_INV_SCALE)
      .setDepth(2800);

    this.scene.tweens.add({
      targets: floating,
      y: Math.round(y - 34),
      alpha: 0,
      duration: 1150,
      ease: 'Cubic.easeOut',
      onComplete: () => floating.destroy(),
    });
  }
}
