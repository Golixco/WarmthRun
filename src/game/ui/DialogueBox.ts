import Phaser from 'phaser';
import type { MissionObjectiveDefinition, NpcDefinition } from '../types';
import { SUPPLIES } from '../data/supplies';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { AudioManager } from '../managers/AudioManager';
import { GAME_WIDTH, GAME_HEIGHT, PALETTE_CSS } from '../../utils/constants';
import { createPixelPanel, PixelButton } from './PixelPanel';
import { pixelTextStyle } from './TextStyles';

export interface DialoguePayload {
  npc: NpcDefinition;
  objective?: MissionObjectiveDefinition;
  missionCompleted: boolean;
  canDeliver: boolean;
  missingSummary: string;
  onDeliver?: () => void;
  onClose: () => void;
}

export class DialogueBox extends Phaser.GameObjects.Container {
  private readonly portrait: Phaser.GameObjects.Sprite;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly roleText: Phaser.GameObjects.Text;
  private readonly bodyText: Phaser.GameObjects.Text;
  private readonly reqText: Phaser.GameObjects.Text;
  private readonly deliverBtn: PixelButton;
  private readonly closeBtn: PixelButton;

  private activePayload: DialoguePayload | null = null;
  private lineIndex = 0;
  private lines: string[] = [];

  constructor(scene: Phaser.Scene, audioManager?: AudioManager) {
    super(scene, GAME_WIDTH / 2, GAME_HEIGHT - 118);

    const panel = createPixelPanel(scene, 0, 0, 780, 184, true, 0xffd166);
    const divider = scene.add
      .image(-120, -28, ASSET_KEYS.UI_DIVIDER)
      .setDisplaySize(280, 10)
      .setTint(0xe68a2e)
      .setAlpha(0.7);
    this.portrait = scene.add.sprite(-332, -24, ASSET_KEYS.UI_ICONS, 8).setScale(2);

    this.nameText = scene.add.text(
      -276,
      -73,
      '',
      pixelTextStyle('heading', {
        fontSize: '20px',
        color: PALETTE_CSS.GOLD,
      }),
    );

    this.roleText = scene.add.text(
      -276,
      -51,
      '',
      pixelTextStyle('hudBody', {
        fontSize: '15px',
        color: PALETTE_CSS.FROST_BLUE,
      }),
    );

    this.bodyText = scene.add.text(
      -276,
      -24,
      '',
      pixelTextStyle('hudBody', {
        fontSize: '18px',
        color: '#f4efe6',
        wordWrap: { width: 584 },
        lineSpacing: 2,
      }),
    );

    this.reqText = scene.add.text(
      -276,
      44,
      '',
      pixelTextStyle('hudBody', {
        fontSize: '16px',
        color: PALETTE_CSS.AMBER,
      }),
    );

    this.deliverBtn = new PixelButton({
      scene,
      x: 194,
      y: 52,
      width: 184,
      height: 36,
      label: matchMedia('(pointer: coarse)').matches ? 'Deliver Warmth' : '[E] Deliver Warmth',
      primary: true,
      fontSize: '14px',
      audioManager,
      onClick: () => {
        if (this.activePayload?.canDeliver && this.activePayload.onDeliver) {
          this.activePayload.onDeliver();
          this.close();
        }
      },
    });

    this.closeBtn = new PixelButton({
      scene,
      x: 336,
      y: 52,
      width: 84,
      height: 36,
      label: 'Next',
      fontSize: '13px',
      audioManager,
      onClick: () => this.advanceOrClose(),
    });

    this.add([
      panel,
      divider,
      this.portrait,
      this.nameText,
      this.roleText,
      this.bodyText,
      this.reqText,
      this.deliverBtn,
      this.closeBtn,
    ]);
    this.setVisible(false);
    this.setDepth(50);
    scene.add.existing(this);
  }

  public get primaryLabel(): string {
    if (!this.activePayload) return '';
    if (this.activePayload.canDeliver) return 'Deliver';
    return this.lineIndex < this.lines.length - 1 ? 'Next' : 'Close';
  }

  public isOpen(): boolean {
    return this.visible;
  }

  public open(payload: DialoguePayload): void {
    this.activePayload = payload;
    this.lineIndex = 0;
    this.lines = payload.missionCompleted
      ? payload.npc.postDeliveryLines
      : payload.npc.greetingLines;

    this.portrait.setFrame(payload.npc.portraitFrame);
    this.nameText.setText(payload.npc.name);
    this.roleText.setText(payload.npc.role);

    if (payload.objective && !payload.missionCompleted) {
      const reqStr = (payload.objective.requirements ?? [])
        .map((r) => `${r.quantity}x ${SUPPLIES[r.type].shortName}`)
        .join('  +  ');
      if (payload.canDeliver) {
        this.reqText.setText(`Ready  ${reqStr}`).setColor(PALETTE_CSS.MINT);
      } else {
        this.reqText
          .setText(payload.missingSummary)
          .setColor(PALETTE_CSS.AMBER);
      }
      this.deliverBtn.setVisible(true);
      this.deliverBtn.setButtonEnabled(payload.canDeliver);
    } else {
      this.reqText
        .setText(
          payload.missionCompleted
            ? 'Delivery complete — warmth restored here.'
            : payload.missingSummary,
        )
        .setColor(payload.missionCompleted ? PALETTE_CSS.MINT : PALETTE_CSS.MUTED);
      this.deliverBtn.setVisible(false);
    }

    this.refreshLine();
    this.setVisible(true);
  }

  public advanceOrClose(): void {
    if (!this.activePayload) return;
    if (this.lineIndex < this.lines.length - 1) {
      this.lineIndex += 1;
      this.refreshLine();
      return;
    }
    this.close();
  }

  public triggerPrimaryAction(): void {
    if (!this.activePayload) return;
    if (this.activePayload.canDeliver && !this.activePayload.missionCompleted && this.activePayload.onDeliver) {
      this.activePayload.onDeliver();
      this.close();
      return;
    }
    this.advanceOrClose();
  }

  public close(): void {
    const cb = this.activePayload?.onClose;
    this.activePayload = null;
    this.setVisible(false);
    cb?.();
  }

  private refreshLine(): void {
    this.bodyText.setText(this.lines[this.lineIndex] ?? '');
    this.closeBtn.setLabel(this.lineIndex < this.lines.length - 1 ? 'Next' : 'Close');
  }
}
