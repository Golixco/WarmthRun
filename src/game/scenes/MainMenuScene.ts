import Phaser from 'phaser';
import { ACHIEVEMENT_ORDER, ACHIEVEMENTS } from '../data/achievements';
import { PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { ANIM_KEYS, ASSET_KEYS } from '../managers/AssetManifest';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';
import { publishTelemetry } from '../../utils/telemetry';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle, PIXEL_FONTS } from '../ui/TextStyles';

import { presentPlayerName } from '../ui/PlayerNameDialog';
import { drawWinterSky } from '../effects/WinterSky';
import { dressMarketStreet } from '../effects/WinterCity';

export class MainMenuScene extends Phaser.Scene {
  private guideModal!: Phaser.GameObjects.Container;
  private aboutCloudModal!: Phaser.GameObjects.Container;
  private audioModal!: Phaser.GameObjects.Container;
  private confirmResetModal!: Phaser.GameObjects.Container;
  private volumeText!: Phaser.GameObjects.Text;
  private musicText!: Phaser.GameObjects.Text;
  private sfxText!: Phaser.GameObjects.Text;
  private muteBtn!: PixelButton;
  private reducedMotionBtn!: PixelButton;

  constructor() {
    super(SCENE_KEYS.MAIN_MENU);
  }

  public create(): void {
    SceneTransitionManager.fadeIn(this, 420);
    const { width, height } = this.scale;
    const { saveManager, audioManager } = getAppServices();
    const save = saveManager.getData();
    const hasContinue = saveManager.hasSavedCampaign();

    audioManager.startMenuAmbience();
    publishTelemetry({ scene: SCENE_KEYS.MAIN_MENU });

    // Night sky backdrop with cohesive 16x16 Suryanagar bazaar facades along bottom horizon
    drawWinterSky(this);


    const streetY = height - 90;
    dressMarketStreet(this, width, height);
    const walker = this.add.sprite(160, streetY, ASSET_KEYS.PLAYER_SHEET, 16).setScale(3);
    walker.play(ANIM_KEYS.PLAYER_WALK_RIGHT, true);
    if (save.reducedMotion) walker.play('aarav-idle-down');
    else this.tweens.add({
      targets: walker,
      x: width - 160,
      duration: 14000,
      yoyo: true,
      repeat: -1,
      onYoyo: () => walker.play(ANIM_KEYS.PLAYER_WALK_LEFT, true),
      onRepeat: () => walker.play(ANIM_KEYS.PLAYER_WALK_RIGHT, true),
    });

    for (const lx of [220, 520, 760, 1060]) {
      const lamp = this.add.sprite(lx, streetY - 24, ASSET_KEYS.WORLD_PROPS, 1).setScale(3);
      lamp.play(ANIM_KEYS.LANTERN_WARM, true);
      this.add
        .image(lx, streetY - 38, ASSET_KEYS.LIGHT_MASK)
        .setScale(0.85)
        .setTint(0xffb74d)
        .setAlpha(0.14)
        .setBlendMode(Phaser.BlendModes.ADD);
      if (this.renderer.type === Phaser.WEBGL) {
        this.add.pointlight(lx, streetY - 40, 0xffb74d, 72, 0.13, 0.08);
      }
    }

    if (!save.reducedMotion) {
      this.add.particles(0, -10, ASSET_KEYS.PARTICLES, {
        frame: [0, 4, 5, 6],
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, width, 10) },
        speedX: { min: -35, max: -12 },
        speedY: { min: 28, max: 62 },
        lifespan: 12000,
        frequency: 95,
        scale: { start: 0.75, end: 0.4 },
        alpha: { start: 0.58, end: 0.1 },
      });
    }

    if (!saveManager.hasConfirmedPlayer()) {
      presentPlayerName(this);
      return;
    }

    new PixelButton({
      scene: this, x: width / 2, y: 45, width: 350, height: 54,
      label: save.volunteerName + '   ·   Switch player', fontSize: '16px', audioManager,
      onClick: () => presentPlayerName(this),
    });

    if (document.fullscreenEnabled) {
      const label = () => document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
      const toggle = new PixelButton({
        scene: this, x: width - 214, y: 45, width: 186, height: 54,
        label: label(), audioManager,
        onClick: () => {
          const request = document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
          // Embedded browsers may advertise fullscreen but decline the request.
          void request.catch(() => toggle.setVisible(false));
        },
      });
      const update = () => toggle.setLabel(label());
      document.addEventListener('fullscreenchange', update);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        document.removeEventListener('fullscreenchange', update);
      });
    }

    // Title Card
    createPixelPanel(this, width / 2, 206, 760, 232, true, 0xffd166);
    this.add
      .image(width / 2, 198, ASSET_KEYS.UI_DIVIDER)
      .setDisplaySize(320, 14)
      .setTint(0xe68a2e);

    this.add
      .text(
        width / 2,
        136,
        'WARMTH RUN',
        pixelTextStyle('title', {
          fontSize: '52px',
          color: PALETTE_CSS.GOLD,
          stroke: '#090e1a',
          strokeThickness: 6,
        }),
      )
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        180,
        'THE LAST MILE',
        pixelTextStyle('heading', {
          fontFamily: PIXEL_FONTS.MINI,
          fontSize: '20px',
          letterSpacing: 6,
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        228,
        '"Every delivery brings the city a little closer to warmth."',
        pixelTextStyle('hudBody', {
          fontSize: '19px',
          color: PALETTE_CSS.CREAM,
        }),
      )
      .setOrigin(0.5);

    const completedCount = save.completedMissionIds.length;
    const recordLine =
      save.bestScore > 0
        ? `Best Score: ${save.bestScore} pts  ·  Missions Cleared: ${completedCount}/3  ·  Badges: ${save.unlockedAchievements.length}/${ACHIEVEMENT_ORDER.length}`
        : '3-Mission Winter Campaign · Old Bazaar · Fogline · Last Shelter';

    this.add
      .text(
        width / 2,
        266,
        recordLine,
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: PALETTE_CSS.MUTED,
        }),
      )
      .setOrigin(0.5);

    // Compact Unlocked Achievement Crest Strip inside Title Card
    ACHIEVEMENT_ORDER.forEach((id, idx) => {
      const unlocked = save.unlockedAchievements.includes(id);
      this.add
        .sprite(width / 2 - 76 + idx * 38, 298, ASSET_KEYS.UI_ICONS, ACHIEVEMENTS[id].iconFrame)
        .setScale(1)
        .setAlpha(unlocked ? 1 : 0.24);
    });

    const touch = matchMedia('(pointer: coarse)').matches;
    // Primary Campaign Buttons
    if (hasContinue) {
      new PixelButton({
        scene: this,
        x: width / 2 - 148,
        y: 368,
        width: 274,
        height: touch ? 68 : 48,
        label: save.activeCampaign ? 'Continue Active Run' : 'Continue Campaign',
        primary: true,
        fontSize: '17px',
        audioManager,
        onClick: () => {
          if (save.activeCampaign) {
            SceneTransitionManager.transitionTo(this, SCENE_KEYS.GAMEPLAY, {
              resumeCampaign: true,
            });
          } else {
            SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB);
          }
        },
      });

      new PixelButton({
        scene: this,
        x: width / 2 + 148,
        y: 368,
        width: 248,
        height: touch ? 68 : 48,
        label: 'New Campaign',
        fontSize: '16px',
        audioManager,
        onClick: () => this.confirmResetModal.setVisible(true),
      });
    } else {
      new PixelButton({
        scene: this,
        x: width / 2,
        y: 368,
        width: 310,
        height: touch ? 68 : 48,
        label: 'Start New Campaign',
        primary: true,
        fontSize: '18px',
        audioManager,
        onClick: () =>
          SceneTransitionManager.transitionTo(
            this,
            save.introSeen ? SCENE_KEYS.HUB : SCENE_KEYS.INTRO,
          ),
      });
    }

    // Secondary Navigation Strip
    const rowBtns: Array<{ label: string; onClick: () => void }> = [
      {
        label: 'Mission Select',
        onClick: () => SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB),
      },
      {
        label: 'Story Intro',
        onClick: () => SceneTransitionManager.transitionTo(this, SCENE_KEYS.INTRO),
      },
      {
        label: 'Leaderboard',
        onClick: () =>
          SceneTransitionManager.transitionTo(this, SCENE_KEYS.LEADERBOARD, {
            returnTo: SCENE_KEYS.MAIN_MENU,
          }),
      },
      { label: 'Field Guide', onClick: () => this.guideModal.setVisible(true) },
      { label: 'About & Cloud', onClick: () => this.aboutCloudModal.setVisible(true) },
      {
        label: 'Audio',
        onClick: () => {
          this.refreshAudioLabels();
          this.audioModal.setVisible(true);
        },
      },
    ];

    rowBtns.forEach((btn, i) => {
      new PixelButton({
        scene: this,
        x: width / 2 + (i - 2.5) * (touch ? 194 : 138),
        y: touch ? 454 : 438,
        width: touch ? 182 : 128,
        height: touch ? 72 : 40,
        label: btn.label,
        fontSize: touch ? '21px' : '12.5px',
        audioManager,
        onClick: btn.onClick,
      });
    });

    this.add
      .text(
        width - 18,
        height - 14,
        'v1.0.0 · Phaser 4.3.0',
        pixelTextStyle('hudBody', {
          fontSize: '14px',
          color: '#dce6f5',
          stroke: '#090e1a',
          strokeThickness: 3,
        }),
      )
      .setOrigin(1, 1);

    this.buildConfirmResetModal(width, height);
    this.buildGuideModal(width, height);
    this.buildAboutCloudModal(width, height);
    this.buildAudioModal(width, height);
  }

  private buildConfirmResetModal(width: number, height: number): void {
    const { audioManager, saveManager } = getAppServices();
    this.confirmResetModal = this.add
      .container(width / 2, height / 2)
      .setDepth(42)
      .setVisible(false);
    const dim = this.add.rectangle(0, 0, width, height, 0x090e1a, 0.78).setInteractive();
    const panel = createPixelPanel(this, 0, 0, 510, 236, true, 0xffd166);
    const heading = this.add
      .text(
        0,
        -68,
        'BEGIN A FRESH CAMPAIGN?',
        pixelTextStyle('heading', {
          fontSize: '20px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);
    const body = this.add
      .text(
        0,
        -10,
        'Starting New Campaign resets unlocked missions and active checkpoints.\nYour peak score ledger and audio mixer settings are preserved.',
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: '#f4efe6',
          align: 'center',
          wordWrap: { width: 450 },
        }),
      )
      .setOrigin(0.5);

    const cancel = new PixelButton({
      scene: this,
      x: -105,
      y: 68,
      width: 170,
      height: 38,
      label: 'Cancel',
      audioManager,
      onClick: () => this.confirmResetModal.setVisible(false),
    });
    const confirm = new PixelButton({
      scene: this,
      x: 105,
      y: 68,
      width: 185,
      height: 38,
      label: 'Start Mission 1 >>',
      primary: true,
      audioManager,
      onClick: () => {
        saveManager.resetCampaignKeepingPreferences();
        SceneTransitionManager.transitionTo(this, SCENE_KEYS.INTRO);
      },
    });

    this.confirmResetModal.add([dim, panel, heading, body, cancel, confirm]);
  }

  private buildGuideModal(width: number, height: number): void {
    const { audioManager } = getAppServices();
    this.guideModal = this.add.container(width / 2, height / 2).setDepth(44).setVisible(false);
    const dim = this.add.rectangle(0, 0, width, height, 0x090e1a, 0.78).setInteractive();
    const panel = createPixelPanel(this, 0, 0, 740, 460, true, 0xffd166);
    const heading = this.add
      .text(
        0,
        -184,
        'SURYANAGAR VOLUNTEER FIELD GUIDE',
        pixelTextStyle('heading', {
          fontSize: '20px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);

    const body = this.add
      .text(
        -318,
        -142,
        [
          'Move with WASD, the arrow keys or the joystick.',
          'Hold Shift or Run to sprint. The joystick rim also starts a sprint.',
          'Press E or Space, or tap the action button to talk, collect or deliver.',
          'Open Bag (I) to drink chai or drop supplies. Refill at the depot.',
          'Choose Goals (O) to track a stop. Use Q or tap the route to cycle.',
          'Light a brazier to start a timed Ember Relay for bonus points.',
          'Use the South Footbridge when ice blocks the central crossing.',
          'Pause with Esc, P or the pause button to save or restart.',
        ].join('\n'),
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: '#f4efe6',
          lineSpacing: 8,
          wordWrap: { width: 636 },
        }),
      )
      .setOrigin(0, 0);

    const close = new PixelButton({
      scene: this,
      x: 0,
      y: 178,
      width: 180,
      height: 40,
      label: 'Close Guide',
      primary: true,
      audioManager,
      onClick: () => this.guideModal.setVisible(false),
    });

    this.guideModal.add([dim, panel, heading, body, close]);
  }

  private buildAboutCloudModal(width: number, height: number): void {
    const { audioManager, leaderboardService } = getAppServices();
    this.aboutCloudModal = this.add.container(width / 2, height / 2).setDepth(44).setVisible(false);
    const dim = this.add.rectangle(0, 0, width, height, 0x090e1a, 0.78).setInteractive();
    const panel = createPixelPanel(this, 0, 0, 720, 410, true, 0x8ec4db);
    const heading = this.add
      .text(
        0,
        -158,
        'ABOUT WARMTH RUN & AWS LEADERBOARD',
        pixelTextStyle('heading', {
          fontSize: '19px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);

    const statusLine = leaderboardService.isAwsEnabled()
      ? 'Global scores enabled. You can still play when offline.'
      : 'Local play. Scores and checkpoints stay on this device.';

    const body = this.add
      .text(
        -304,
        -122,
        [
          'WARMTH RUN: THE LAST MILE is a handcrafted Phaser 4.3.0 indie game with',
          'authored stories, layered pixel tilesets, and dynamic weather & lighting.',
          '',
          'HOW THE LEADERBOARD WORKS',
          'Your best mission score earns your place. Higher warmth breaks ties.',
          'Matching names share one entry. Choose a unique public nickname.',
          'Switch players from the main menu to keep local saves separate.',
          '',
          'Global play stores player names and scores in AWS DynamoDB.',
          statusLine,
        ].join('\n'),
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: '#f4efe6',
          lineSpacing: 5,
          wordWrap: { width: 610 },
        }),
      )
      .setOrigin(0, 0);

    const close = new PixelButton({
      scene: this,
      x: 0,
      y: 156,
      width: 170,
      height: 38,
      label: 'Close',
      primary: true,
      audioManager,
      onClick: () => this.aboutCloudModal.setVisible(false),
    });

    this.aboutCloudModal.add([dim, panel, heading, body, close]);
  }

  private buildAudioModal(width: number, height: number): void {
    const { audioManager, saveManager } = getAppServices();
    this.audioModal = this.add.container(width / 2, height / 2).setDepth(45).setVisible(false);
    const dim = this.add.rectangle(0, 0, width, height, 0x090e1a, 0.78).setInteractive();
    const panel = createPixelPanel(this, 0, 0, 500, 390, true, 0xffd166);
    const title = this.add
      .text(
        0,
        -150,
        'AUDIO & ACCESSIBILITY',
        pixelTextStyle('heading', {
          fontSize: '19px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);

    this.volumeText = this.add.text(
      -164,
      -68,
      '',
      pixelTextStyle('hudBody', { fontSize: '18px', color: '#f4efe6' }),
    );
    this.musicText = this.add.text(
      -164,
      -18,
      '',
      pixelTextStyle('hudBody', { fontSize: '18px', color: '#f4efe6' }),
    );
    this.sfxText = this.add.text(
      -164,
      32,
      '',
      pixelTextStyle('hudBody', { fontSize: '18px', color: '#f4efe6' }),
    );

    const mkSteppers = (y: number, deltaFn: (d: number) => void) => [
      new PixelButton({
        scene: this,
        x: 90,
        y: y + 8,
        width: 38,
        height: 30,
        label: '-',
        audioManager,
        onClick: () => {
          deltaFn(-0.1);
          this.refreshAudioLabels();
        },
      }),
      new PixelButton({
        scene: this,
        x: 144,
        y: y + 8,
        width: 38,
        height: 30,
        label: '+',
        primary: true,
        audioManager,
        onClick: () => {
          deltaFn(0.1);
          this.refreshAudioLabels();
        },
      }),
    ];

    const masterCtrls = mkSteppers(-68, (d) =>
      audioManager.setMasterVolume(audioManager.getSettings().masterVolume + d),
    );
    const musicCtrls = mkSteppers(-18, (d) =>
      audioManager.setMusicVolume(audioManager.getSettings().musicVolume + d),
    );
    const sfxCtrls = mkSteppers(32, (d) =>
      audioManager.setSfxVolume(audioManager.getSettings().sfxVolume + d),
    );

    this.muteBtn = new PixelButton({
      scene: this,
      x: -115,
      y: 96,
      width: 170,
      height: 36,
      label: 'Audio: ON',
      audioManager,
      onClick: () => {
        audioManager.toggleMute();
        this.refreshAudioLabels();
      },
    });

    this.reducedMotionBtn = new PixelButton({
      scene: this,
      x: 115,
      y: 96,
      width: 196,
      height: 36,
      label: 'Reduced Motion: OFF',
      fontSize: '12px',
      audioManager,
      onClick: () => {
        saveManager.setReducedMotion(!saveManager.isReducedMotion());
        this.refreshAudioLabels();
      },
    });

    const closeBtn = new PixelButton({
      scene: this,
      x: 0,
      y: 148,
      width: 164,
      height: 38,
      label: 'Done',
      primary: true,
      audioManager,
      onClick: () => this.audioModal.setVisible(false),
    });

    this.audioModal.add([
      dim,
      panel,
      title,
      this.volumeText,
      this.musicText,
      this.sfxText,
      ...masterCtrls,
      ...musicCtrls,
      ...sfxCtrls,
      this.muteBtn,
      this.reducedMotionBtn,
      closeBtn,
    ]);
    this.refreshAudioLabels();
  }

  private refreshAudioLabels(): void {
    const { audioManager, saveManager } = getAppServices();
    const s = audioManager.getSettings();
    this.volumeText.setText(`Master Volume:  ${Math.round(s.masterVolume * 100)}%`);
    this.musicText.setText(`Music Layers:   ${Math.round(s.musicVolume * 100)}%`);
    this.sfxText.setText(`Sound Effects:  ${Math.round(s.sfxVolume * 100)}%`);
    this.muteBtn.setLabel(s.muted ? 'Audio: MUTED' : 'Audio: ON');
    this.reducedMotionBtn.setLabel(
      saveManager.isReducedMotion() ? 'Reduced Motion: ON' : 'Reduced Motion: OFF',
    );
  }
}
