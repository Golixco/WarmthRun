import Phaser from 'phaser';
import { ACHIEVEMENT_ORDER, ACHIEVEMENTS } from '../data/achievements';
import { PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { ANIM_KEYS, ASSET_KEYS } from '../managers/AssetManifest';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';
import { publishTelemetry } from '../../utils/telemetry';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle, PIXEL_FONTS } from '../ui/TextStyles';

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
    this.add.rectangle(width / 2, height / 2, width, height, 0x090e1a);
    this.add.rectangle(width / 2, height - 110, width, 220, 0x111a30);

    const tileTex = this.textures.get(ASSET_KEYS.TILESET_IMAGE);
    const registerFrame = (name: string, col: number, row: number): void => {
      if (!tileTex.has(name)) {
        tileTex.add(name, 0, col * 16, row * 16, 16, 16);
      }
    };
    registerFrame('menu_cobble', 0, 19);
    registerFrame('menu_sidewalk', 9, 1);
    registerFrame('menu_roof_red_t', 18, 0);
    registerFrame('menu_roof_red_b', 18, 1);
    registerFrame('menu_wall_terra', 7, 19);
    registerFrame('menu_roof_tan_t', 18, 3);
    registerFrame('menu_roof_tan_b', 18, 4);
    registerFrame('menu_wall_sand', 4, 19);

    for (let x = 0, idx = 0; x < width; x += 32, idx++) {
      const isTerra = Math.floor(idx / 4) % 2 === 0;
      const isTall = Math.floor(idx / 6) % 2 === 0;
      const topY = isTall ? height - 224 : height - 192;
      const wallKey = isTerra ? 'menu_wall_terra' : 'menu_wall_sand';
      this.add
        .image(x, topY, ASSET_KEYS.TILESET_IMAGE, isTerra ? 'menu_roof_red_t' : 'menu_roof_tan_t')
        .setOrigin(0, 0)
        .setScale(2)
        .setAlpha(0.88);
      this.add
        .image(x, topY + 32, ASSET_KEYS.TILESET_IMAGE, isTerra ? 'menu_roof_red_b' : 'menu_roof_tan_b')
        .setOrigin(0, 0)
        .setScale(2)
        .setAlpha(0.88);
      this.add
        .image(x, topY + 64, ASSET_KEYS.TILESET_IMAGE, wallKey)
        .setOrigin(0, 0)
        .setScale(2)
        .setAlpha(0.9);
      if (isTall) {
        this.add
          .image(x, height - 128, ASSET_KEYS.TILESET_IMAGE, wallKey)
          .setOrigin(0, 0)
          .setScale(2)
          .setAlpha(0.9);
      }
      if (idx % 2 === 0) {
        const win = this.add.sprite(x + 16, height - 114, ASSET_KEYS.WORLD_PROPS, 4).setScale(2);
        if (idx % 4 === 0) {
          win.play(ANIM_KEYS.WINDOW_LIT, true);
        } else {
          win.setFrame(3);
        }
      }
    }

    for (let x = 0; x < width; x += 32) {
      this.add
        .image(x, height - 96, ASSET_KEYS.TILESET_IMAGE, 'menu_cobble')
        .setOrigin(0, 0)
        .setScale(2);
      this.add
        .image(x, height - 64, ASSET_KEYS.TILESET_IMAGE, 'menu_cobble')
        .setOrigin(0, 0)
        .setScale(2);
      this.add
        .image(x, height - 32, ASSET_KEYS.TILESET_IMAGE, 'menu_sidewalk')
        .setOrigin(0, 0)
        .setScale(2);
    }

    const streetY = height - 90;
    const walker = this.add.sprite(160, streetY, ASSET_KEYS.PLAYER_SHEET, 16).setScale(3);
    walker.play(ANIM_KEYS.PLAYER_WALK_RIGHT, true);
    this.tweens.add({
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

    // Primary Campaign Buttons
    if (hasContinue) {
      new PixelButton({
        scene: this,
        x: width / 2 - 148,
        y: 368,
        width: 274,
        height: 48,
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
        height: 48,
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
        height: 48,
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
        x: width / 2 - 345 + i * 138,
        y: 438,
        width: 128,
        height: 40,
        label: btn.label,
        fontSize: '12.5px',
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
          '- MOVE: WASD / Arrow Keys (or Virtual Joystick on Touch/[Pad]). Hold [Shift] to brisk walk.',
          '- INTERACT & COLLECT: [E] / [Space] speaks with neighbours, drops supplies & lights braziers.',
          '- SATCHEL & PANELS: Press [I] to open your Satchel (drink Chai for wind boost or drop items).',
          '- OBJECTIVES & COMPASS: Press [O] to view briefing & click objectives; [Q] / [Tab] cycles target.',
          '- WEATHER & ROUTES: Fog & gusts push back exposed lanes; look for South Footbridge detours!',
          '- THE WARMTH RIPPLE: Every delivery illuminates dark homes, clears fog, warms music layers,',
          '  earns Route Efficiency points, unlocks next missions, and earns Volunteer Honours!',
          '- PAUSE & RESUME: Press [Esc] or [P] to mix audio, restart a mission, or save checkpoint.',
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
      ? 'Cloud Status: CONNECTED to AWS Lambda Function URL'
      : 'Cloud Status: Offline Local Ledger (configure VITE_API_BASE_URL after SAM deploy)';

    const body = this.add
      .text(
        -304,
        -122,
        [
          'WARMTH RUN: THE LAST MILE is a handcrafted Phaser 4.3.0 indie game with',
          'authored stories, layered pixel tilesets, and dynamic weather & lighting.',
          '',
          'HOW AWS POWERS THE GLOBAL LEADERBOARD:',
          '- Session Registration: Starting a mission issues a temporary server run ID via',
          '  AWS Lambda (Node.js 22 Function URL) stored with 24h TTL in Amazon DynamoDB.',
          '- Verified Submission: Completed scores validate nickname, bounds, run duration,',
          '  and conditional DynamoDB writes to block duplicate submissions per run.',
          '- Fast Top-10 Reads: Queries LEADERBOARD#GLOBAL without full-table scans.',
          '- Free-Plan Guardrails: No EC2, RDS, NAT, API Gateway, or paid extras.',
          `- ${statusLine}`,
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
