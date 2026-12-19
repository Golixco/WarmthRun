import Phaser from 'phaser';
import type { Player } from '../entities/Player';
import { ASSET_KEYS } from '../managers/AssetManifest';

/** Distance-based prints stop at walls. A small ring of sprites bounds the cost of long runs. */
export class WinterFootsteps {
  private readonly prints: Phaser.GameObjects.Image[];
  private readonly breath: Phaser.GameObjects.Image;
  private readonly shade: Phaser.GameObjects.Image;
  private next = 0;
  private lastX: number;
  private lastY: number;
  private nextBreath = 1100;
  private drift = 0;

  constructor(scene: Phaser.Scene, player: Player) {
    const sprite = (frame: number) => scene.add.image(player.x, player.y + 8, ASSET_KEYS.WINTER_FX, frame);
    this.shade = sprite(0).setDepth(5).setAlpha(0.76);
    this.prints = Array.from({ length: 12 }, (_, i) => sprite(1 + i % 2).setDepth(1.8).setVisible(false));
    this.breath = sprite(3).setDepth(2210).setVisible(false);
    this.lastX = player.x;
    this.lastY = player.y;
  }

  public update(player: Player, delta: number, calm: boolean, windy: boolean): void {
    this.shade.setPosition(Math.round(player.x), Math.round(player.y + 8));
    for (const print of this.prints) {
      if (!print.visible) continue;
      print.alpha = Math.max(0, print.alpha - delta / 2600);
      if (calm || print.alpha === 0) print.setVisible(false);
    }
    if (calm) {
      this.breath.setVisible(false);
      this.lastX = player.x;
      this.lastY = player.y;
      return;
    }
    const dx = player.x - this.lastX, dy = player.y - this.lastY;
    const distance = Math.hypot(dx, dy);
    if (distance >= 9) {
      const side = this.next % 2 ? 2 : -2;
      this.prints[this.next]
        .setPosition(Math.round(this.lastX - side * dy / distance), Math.round(this.lastY + side * dx / distance) + 8)
        .setRotation(Math.round(Math.atan2(dx, -dy) * 4 / Math.PI) * Math.PI / 4)
        .setAlpha(0.55).setVisible(true);
      this.next = (this.next + 1) % this.prints.length;
      this.lastX = player.x;
      this.lastY = player.y;
    }
    this.nextBreath -= delta;
    if (this.nextBreath <= 0) {
      const facing = player.getFacing();
      this.nextBreath = 2200;
      this.drift = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
      this.breath.setVisible(facing !== 'up').setAlpha(0.78).setScale(0.4)
        .setPosition(player.x + 6 * this.drift, player.y - 3);
    }
    if (this.breath.visible) {
      this.breath.x += (this.drift * 0.014 - (windy ? 0.018 : 0.005)) * delta;
      this.breath.y -= 0.012 * delta;
      this.breath.setScale(this.breath.scaleX + delta * 0.001);
      this.breath.alpha = Math.max(0, this.breath.alpha - delta / 850);
      if (!this.breath.alpha) this.breath.setVisible(false);
    }
  }
}
