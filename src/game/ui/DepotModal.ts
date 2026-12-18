import Phaser from 'phaser';
import type { InventoryManager } from '../managers/InventoryManager';
import type { AudioManager } from '../managers/AudioManager';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { SUPPLY_LIST } from '../data/supplies';
import type { SupplyType } from '../types';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE_CSS } from '../../utils/constants';
import { createPixelPanel, PixelButton } from './PixelPanel';
import { pixelTextStyle } from './TextStyles';

interface DepotRowUi {
  type: SupplyType;
  qtyText: Phaser.GameObjects.Text;
}

export class DepotModal extends Phaser.GameObjects.Container {
  private inventory: InventoryManager | null = null;
  private onCloseCb: (() => void) | null = null;
  private onChangedCb: (() => void) | null = null;
  private readonly audioManager?: AudioManager;
  private readonly weightText: Phaser.GameObjects.Text;
  private readonly rows: DepotRowUi[] = [];

  constructor(scene: Phaser.Scene, audioManager?: AudioManager) {
    super(scene, GAME_WIDTH / 2, GAME_HEIGHT / 2);
    this.audioManager = audioManager;

    const backdrop = scene.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x090e1a, 0.72)
      .setInteractive();
    const panel = createPixelPanel(scene, 0, 0, 640, 476, true, 0xffd166);

    const title = scene.add
      .text(
        0,
        -198,
        'SEVA KENDRA SUPPLY DEPOT',
        pixelTextStyle('heading', {
          fontSize: '20px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);

    const subtitle = scene.add
      .text(
        0,
        -170,
        'Pack supplies for your next deliveries (Satchel Limit: 6 units)',
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    this.weightText = scene.add
      .text(
        0,
        -140,
        'Satchel Weight: 0 / 6',
        pixelTextStyle('hudValue', {
          fontSize: '19px',
          color: PALETTE_CSS.CREAM,
        }),
      )
      .setOrigin(0.5);

    this.add([backdrop, panel, title, subtitle, this.weightText]);

    SUPPLY_LIST.forEach((item, idx) => {
      const y = -82 + idx * 52;
      const icon = scene.add.sprite(-245, y, ASSET_KEYS.UI_ICONS, item.iconFrame).setScale(1);
      const name = scene.add
        .text(
          -212,
          y - 11,
          `${item.name} (Wt ${item.weight})`,
          pixelTextStyle('hudTitle', {
            fontSize: '17px',
            color: '#f4efe6',
          }),
        )
        .setOrigin(0, 0.5);
      const desc = scene.add
        .text(
          -212,
          y + 10,
          item.description,
          pixelTextStyle('hudBody', {
            fontSize: '14px',
            color: PALETTE_CSS.MUTED,
          }),
        )
        .setOrigin(0, 0.5);

      const minusBtn = new PixelButton({
        scene,
        x: 155,
        y,
        width: 34,
        height: 30,
        label: '-',
        audioManager,
        onClick: () => this.adjustItem(item.id, -1),
      });
      const qtyText = scene.add
        .text(
          200,
          y,
          '0',
          pixelTextStyle('hudValue', {
            fontSize: '20px',
            color: PALETTE_CSS.GOLD,
          }),
        )
        .setOrigin(0.5);
      const plusBtn = new PixelButton({
        scene,
        x: 245,
        y,
        width: 34,
        height: 30,
        label: '+',
        primary: true,
        audioManager,
        onClick: () => this.adjustItem(item.id, 1),
      });

      this.rows.push({ type: item.id, qtyText });
      this.add([icon, name, desc, minusBtn, qtyText, plusBtn]);
    });

    const clearBtn = new PixelButton({
      scene,
      x: -140,
      y: 192,
      width: 154,
      height: 38,
      label: 'Empty Satchel',
      fontSize: '13px',
      audioManager,
      onClick: () => {
        if (!this.inventory) return;
        this.inventory.clear();
        this.refresh();
        this.onChangedCb?.();
      },
    });

    const doneBtn = new PixelButton({
      scene,
      x: 120,
      y: 192,
      width: 214,
      height: 40,
      label: '[E] Back to Streets',
      primary: true,
      fontSize: '14px',
      audioManager,
      onClick: () => this.close(),
    });

    this.add([clearBtn, doneBtn]);
    this.setVisible(false);
    this.setDepth(65);
    scene.add.existing(this);
  }

  public isOpen(): boolean {
    return this.visible;
  }

  public open(
    inventory: InventoryManager,
    onChanged: () => void,
    onClose: () => void,
  ): void {
    this.inventory = inventory;
    this.onChangedCb = onChanged;
    this.onCloseCb = onClose;
    this.refresh();
    this.setVisible(true);
  }

  public close(): void {
    this.setVisible(false);
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  private adjustItem(type: SupplyType, delta: number): void {
    if (!this.inventory) return;
    const ok = delta > 0 ? this.inventory.addItem(type, 1) : this.inventory.removeItem(type, 1);
    if (ok) {
      this.audioManager?.playSfx(ASSET_KEYS.SFX_PACK, 0.7);
      this.refresh();
      this.onChangedCb?.();
    }
  }

  private refresh(): void {
    if (!this.inventory) return;
    this.weightText.setText(
      `Satchel Weight: ${this.inventory.getUsedWeight()} / ${this.inventory.getMaxWeight()}`,
    );
    for (const row of this.rows) {
      row.qtyText.setText(String(this.inventory.getCount(row.type)));
    }
  }
}
