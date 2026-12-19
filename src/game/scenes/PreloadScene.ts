import Phaser from 'phaser';
import { PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { ASSET_KEYS, queueGameAssets, registerGlobalAnimations } from '../managers/AssetManifest';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { pixelTextStyle } from '../ui/TextStyles';

export class PreloadScene extends Phaser.Scene {
  private progressFill!: Phaser.GameObjects.Rectangle;
  private statusText!: Phaser.GameObjects.Text;
  private pctText!: Phaser.GameObjects.Text;
  private criticalFailureKeys: string[] = [];
  private nonFatalLoadWarnings = 0;

  constructor() {
    super(SCENE_KEYS.PRELOAD);
  }

  public preload(): void {
    const { width, height } = this.scale;
    this.criticalFailureKeys = [];
    this.nonFatalLoadWarnings = 0;

    this.add.rectangle(width / 2, height / 2, width, height, 0x090e1a);

    this.add
      .text(
        width / 2,
        height / 2 - 84,
        'WARMTH RUN',
        pixelTextStyle('title', {
          fontFamily: 'monospace',
          fontSize: '42px',
        }),
      )
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        height / 2 - 42,
        'THE LAST MILE · SURYANAGAR',
        pixelTextStyle('hudBody', {
          fontFamily: 'monospace',
          fontSize: '14px',
          letterSpacing: 4,
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    const barWidth = 420;
    this.add
      .rectangle(width / 2, height / 2 + 12, barWidth + 6, 20, 0x16203a)
      .setStrokeStyle(2, 0xe68a2e, 0.85);

    this.progressFill = this.add
      .rectangle(width / 2 - barWidth / 2, height / 2 + 12, 4, 14, 0xffd166)
      .setOrigin(0, 0.5);

    this.pctText = this.add
      .text(
        width / 2 + barWidth / 2,
        height / 2 + 36,
        '0%',
        pixelTextStyle('hudValue', {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(1, 0);

    this.statusText = this.add
      .text(
        width / 2 - barWidth / 2,
        height / 2 + 36,
        'Lighting lanterns in Old Bazaar...',
        pixelTextStyle('hudBody', {
          fontFamily: 'monospace',
          fontSize: '13px',
          color: PALETTE_CSS.MUTED,
        }),
      )
      .setOrigin(0, 0);

    const criticalKeys = new Set<string>([
      ASSET_KEYS.TILESET_IMAGE,
      ASSET_KEYS.TILEMAP_SURYANAGAR,
      ASSET_KEYS.WINTER_STREETS,
      ASSET_KEYS.WINTER_SCENERY,
      ASSET_KEYS.WINTER_FX,
      ASSET_KEYS.CANAL,
      ASSET_KEYS.PLAYER_SHEET,
      ASSET_KEYS.NPCS_SHEET,
    ]);

    const onProgress = (value: number) => {
      this.progressFill.width = Math.max(4, barWidth * value);
      this.pctText.setText(`${Math.round(value * 100)}%`);
      if (value > 0.78) {
        this.statusText.setText('Stoking Last Shelter hearth...');
      } else if (value > 0.42) {
        this.statusText.setText('Rolling winter mist along Fogline canal...');
      }
    };

    const onFileError = (file: Phaser.Loader.File) => {
      if (criticalKeys.has(file.key)) {
        this.criticalFailureKeys.push(file.key);
      } else {
        this.nonFatalLoadWarnings += 1;
      }
    };

    this.load.on(Phaser.Loader.Events.PROGRESS, onProgress);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onFileError);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.load.off(Phaser.Loader.Events.PROGRESS, onProgress);
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onFileError);
    });

    queueGameAssets(this.load);
  }

  public create(): void {
    if (this.criticalFailureKeys.length > 0) {
      this.statusText
        .setText(
          `Asset load error (${this.criticalFailureKeys.join(', ')}). Check connection & refresh.`,
        )
        .setColor(PALETTE_CSS.CORAL);
      return;
    }

    registerGlobalAnimations(this.anims);
    this.statusText.setText(
      this.nonFatalLoadWarnings > 0
        ? 'Ready (optional audio offline).'
        : 'Ready for night shift.',
    );
    SceneTransitionManager.transitionTo(this, SCENE_KEYS.MAIN_MENU, undefined, 240);
  }
}
