import Phaser from 'phaser';
import { PALETTE_CSS } from '../../utils/constants';
import { distanceBetween } from '../../utils/math';
import { pixelTextStyle } from './TextStyles';

export class CompassIndicator extends Phaser.GameObjects.Container {
  private readonly arrow: Phaser.GameObjects.Triangle;
  private readonly label: Phaser.GameObjects.Text;
  private readonly plate: Phaser.GameObjects.Rectangle;
  private lastLabel = '';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, Math.round(x), Math.round(y));

    this.plate = scene.add.rectangle(0, 0, 160, 28, 0x0b1021, 0.93)
      .setStrokeStyle(1, 0x466280).setOrigin(0, 0.5);
    const shadow = scene.add.circle(1, 2, 18, 0x03060f, 0.55);
    const ring = scene.add
      .circle(0, 0, 17, 0x091022, 0.94)
      .setStrokeStyle(2, 0xffd166, 0.95);
    const innerRing = scene.add
      .circle(0, 0, 13, 0x111c38, 0.9)
      .setStrokeStyle(1, 0x3b5c96, 0.55);
    this.arrow = scene.add.triangle(0, 0, 6, 0, 12, 17, 0, 17, 0xffd166);
    this.label = scene.add
      .text(
        26,
        0,
        '',
        pixelTextStyle('hudBody', {
          fontSize: '18px',
          color: PALETTE_CSS.GOLD,
          stroke: '#060a14',
          strokeThickness: 3,
        }),
      )
      .setOrigin(0, 0.5);

    this.add([this.plate, shadow, ring, innerRing, this.arrow, this.label]);
    scene.add.existing(this);
  }

  public updateBearing(
    playerX: number,
    playerY: number,
    targetX: number | null,
    targetY: number | null,
    targetName: string,
    routeDistance?: number,
  ): void {
    if (targetX === null || targetY === null) {
      this.setVisible(false);
      return;
    }
    this.setVisible(true);
    const angle = Phaser.Math.Angle.Between(playerX, playerY, targetX, targetY);
    // Triangle points up (-PI/2) at rotation 0, so add PI/2
    this.arrow.setRotation(angle + Phaser.Math.PI_OVER_2);
    const meters = routeDistance ?? Math.max(1, Math.round(distanceBetween(playerX, playerY, targetX, targetY) / 16));
    const text = `${targetName} · ${meters}m`;
    if (text !== this.lastLabel) {
      this.lastLabel = text;
      this.label.setText(text);
      this.plate.width = this.label.width + 39;
      this.x = Math.round((this.scene.scale.width - this.plate.width + 18) / 2);
    }
  }
}
