import Phaser from 'phaser';
import type { NpcDefinition } from '../types';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { pixelTextStyle, WORLD_UI_INV_SCALE } from '../ui/TextStyles';

export class NpcEntity extends Phaser.Physics.Arcade.Sprite {
  public readonly def: NpcDefinition;
  private warmed: boolean;
  private readonly emoteSprite: Phaser.GameObjects.Sprite;
  private readonly nameBadge: Phaser.GameObjects.Container;
  private readonly nameBg: Phaser.GameObjects.Rectangle;
  private readonly nameTag: Phaser.GameObjects.Text;
  private highlighted = false;

  constructor(scene: Phaser.Scene, x: number, y: number, def: NpcDefinition) {
    super(scene, x, y, ASSET_KEYS.NPCS_SHEET, def.spriteRow * 8);
    this.def = def;
    this.warmed = Boolean(def.isVendor);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setDepth(y + 8);
    if (this.body instanceof Phaser.Physics.Arcade.StaticBody) {
      // Keep collision at the feet so the player can walk behind the sprite.
      this.body.setSize(12, 8, false);
      this.body.setOffset(2, 11);
    }

    const animKey = this.warmed ? `npc-${def.id}-warm` : `npc-${def.id}-cold`;
    this.play(animKey, true);

    // Kenney CC0 Emote Pack frames: 0 = exclamation !, 1 = heart, 4 = dots3, 5 = idea
    const emoteFrame = def.isVendor ? 5 : 0;
    this.emoteSprite = scene.add
      .sprite(Math.round(x), Math.round(y - 16), ASSET_KEYS.EMOTES, emoteFrame)
      .setDepth(y + 20)
      .setScale(1);

    scene.tweens.add({
      targets: this.emoteSprite,
      y: Math.round(y - 19),
      duration: 880,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    // Crisp 1:1 screen-pixel nameplate (scaled by 1/WORLD_CAMERA_ZOOM inside 3x world camera)
    this.nameTag = scene.add
      .text(
        0,
        0,
        def.name,
        pixelTextStyle('worldTag', {
          fontSize: matchMedia('(pointer: coarse)').matches ? '22px' : '16px',
          color: '#f4efe6',
          padding: { x: 2, y: 1 },
        }),
      )
      .setOrigin(0.5, 0.5);

    const badgeW = Math.ceil(this.nameTag.width + 14);
    const badgeH = Math.max(22, this.nameTag.height + 2);
    this.nameBg = scene.add
      .rectangle(0, 0, badgeW, badgeH, 0x091022, 0.92)
      .setStrokeStyle(1, 0x455a82, 0.95);

    this.nameBadge = scene.add
      .container(Math.round(x), Math.round(y + 13), [this.nameBg, this.nameTag])
      .setScale(WORLD_UI_INV_SCALE)
      .setDepth(y + 18);
  }

  public isWarmed(): boolean {
    return this.warmed;
  }

  public setTalking(talking: boolean): void {
    if (talking) {
      this.play(`npc-${this.def.id}-talk`, true);
      this.emoteSprite.setFrame(4); // ... speech bubble
      return;
    }
    this.play(this.warmed ? `npc-${this.def.id}-warm` : `npc-${this.def.id}-cold`, true);
    this.emoteSprite.setFrame(this.def.isVendor ? 5 : this.warmed ? 1 : 0);
  }

  public markWarmed(instant = false): void {
    if (this.warmed) return;
    this.warmed = true;
    this.play(`npc-${this.def.id}-warm`, true);
    this.emoteSprite.setFrame(1); // Warm heart emote!

    if (!instant) {
      this.scene.tweens.add({
        targets: this,
        y: this.y - 4,
        duration: 170,
        ease: 'Quad.easeOut',
        yoyo: true,
        repeat: 1,
      });
    }
  }

  public updateBadge(playerX: number, playerY: number, highlighted: boolean): void {
    // Move the label above the emote when it would cover the player's face or backpack.
    const overlaps = Math.abs(playerX - this.x) < this.nameBg.width * WORLD_UI_INV_SCALE / 2 + 7 &&
      Math.abs(playerY - this.y - 13) < 14;
    this.nameBadge.y = Math.round(this.y + (overlaps ? -32 : 13));
    if (this.highlighted === highlighted) return;
    this.highlighted = highlighted;
    this.nameTag.setColor(highlighted ? '#ffd166' : '#f4efe6');
    this.nameBg.setStrokeStyle(1, highlighted ? 0xffd166 : 0x455a82, 0.98);
    this.nameBg.setFillStyle(highlighted ? 0x121d38 : 0x091022, 0.95);
    this.nameBadge.setDepth(highlighted ? this.y + 40 : this.y + 18);
  }
}
