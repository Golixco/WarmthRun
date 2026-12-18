import Phaser from 'phaser';
import { ACHIEVEMENT_ORDER, ACHIEVEMENTS } from '../data/achievements';
import type { LeaderboardEntry } from '../types';
import { PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';
import { publishTelemetry } from '../../utils/telemetry';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle } from '../ui/TextStyles';

export class LeaderboardScene extends Phaser.Scene {
  private filterHighWarmth = false;
  private isLoading = false;
  private statusMessage = '';
  private sourceLabel = 'Local Shift Ledger';
  private entries: LeaderboardEntry[] = [];
  private draftName = 'Aarav';

  private headerSubtitle!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private tableHeading!: Phaser.GameObjects.Text;
  private listContainer!: Phaser.GameObjects.Container;
  private filterBtn!: PixelButton;
  private refreshBtn!: PixelButton;
  private nameModal!: Phaser.GameObjects.Container;
  private nameInputText!: Phaser.GameObjects.Text;
  private returnTo: string = SCENE_KEYS.MAIN_MENU;

  constructor() {
    super(SCENE_KEYS.LEADERBOARD);
  }

  public init(data?: { returnTo?: string }): void {
    this.filterHighWarmth = false;
    this.isLoading = false;
    this.statusMessage = '';
    this.entries = [];
    this.returnTo = data?.returnTo ?? SCENE_KEYS.MAIN_MENU;
  }

  public create(): void {
    SceneTransitionManager.fadeIn(this, 360);
    const { width, height } = this.scale;
    const { audioManager, saveManager, leaderboardService } = getAppServices();
    const save = saveManager.getData();
    this.draftName = save.volunteerName || 'Aarav';

    audioManager.startMenuAmbience();
    publishTelemetry({ scene: SCENE_KEYS.LEADERBOARD });
    this.add.rectangle(width / 2, height / 2, width, height, 0x090e1a);

    this.add.text(
      56,
      28,
      'SURYANAGAR VOLUNTEER LEDGER',
      pixelTextStyle('heading', {
        fontSize: '26px',
        color: PALETTE_CSS.GOLD,
      }),
    );

    this.headerSubtitle = this.add.text(
      56,
      64,
      '',
      pixelTextStyle('hudBody', {
        fontSize: '16px',
        color: PALETTE_CSS.FROST_BLUE,
      }),
    );
    this.refreshHeaderSubtitle();

    new PixelButton({
      scene: this,
      x: width - 140,
      y: 52,
      width: 170,
      height: 34,
      label: 'Change Callsign',
      fontSize: '13px',
      audioManager,
      onClick: () => {
        this.draftName = getAppServices().saveManager.getData().volunteerName;
        this.nameInputText.setText(this.draftName);
        this.nameModal.setVisible(true);
      },
    });

    // Left Panel: Global / Local Leaderboard Table
    createPixelPanel(this, 412, 376, 716, 496);
    this.tableHeading = this.add.text(
      84,
      146,
      'TOP 10 VOLUNTEER RUNS',
      pixelTextStyle('hudTitle', {
        fontSize: '19px',
        color: PALETTE_CSS.AMBER,
      }),
    );

    this.statusText = this.add.text(
      84,
      172,
      '',
      pixelTextStyle('hudBody', {
        fontSize: '15px',
        color: PALETTE_CSS.MUTED,
      }),
    );

    this.refreshBtn = new PixelButton({
      scene: this,
      x: 506,
      y: 158,
      width: 112,
      height: 30,
      label: 'Refresh',
      fontSize: '13px',
      audioManager,
      onClick: () => void this.loadLeaderboardData(true),
    });

    this.filterBtn = new PixelButton({
      scene: this,
      x: 662,
      y: 158,
      width: 164,
      height: 30,
      label: 'Filter: All Shifts',
      fontSize: '13px',
      audioManager,
      onClick: () => {
        this.filterHighWarmth = !this.filterHighWarmth;
        this.filterBtn.setLabel(
          this.filterHighWarmth ? 'Filter: 85%+ Warmth' : 'Filter: All Shifts',
        );
        this.renderRows();
      },
    });

    this.listContainer = this.add.container(0, 0);

    // Right Panel: Achievements Trophy Case + AWS Note
    createPixelPanel(this, 1008, 376, 430, 496);
    this.add.text(
      822,
      146,
      `VOLUNTEER HONOURS (${save.unlockedAchievements.length} / ${ACHIEVEMENT_ORDER.length})`,
      pixelTextStyle('hudTitle', {
        fontSize: '19px',
        color: PALETTE_CSS.GOLD,
      }),
    );

    ACHIEVEMENT_ORDER.forEach((id, idx) => {
      const def = ACHIEVEMENTS[id];
      const unlocked = save.unlockedAchievements.includes(id);
      const y = 208 + idx * 68;

      this.add
        .rectangle(1008, y, 382, 58, unlocked ? 0x1a2a47 : 0x111829, 0.94)
        .setStrokeStyle(1, unlocked ? 0xffd166 : 0x2c3c5c);
      this.add
        .sprite(848, y, ASSET_KEYS.UI_ICONS, def.iconFrame)
        .setScale(1)
        .setAlpha(unlocked ? 1 : 0.3);

      this.add.text(
        880,
        y - 20,
        def.title,
        pixelTextStyle('hudTitle', {
          fontSize: '17px',
          color: unlocked ? PALETTE_CSS.GOLD : '#7a8ca8',
        }),
      );
      this.add.text(
        880,
        y - 1,
        def.description,
        pixelTextStyle('hudBody', {
          fontSize: '14px',
          color: unlocked ? PALETTE_CSS.CREAM : '#5e6f8c',
          wordWrap: { width: 298 },
        }),
      );
    });

    // Concise Cloud Info Banner inside Right Panel Bottom
    this.add.rectangle(1008, 566, 382, 74, 0x0f182c, 0.95).setStrokeStyle(1, 0x3b6e82);
    this.add.text(
      830,
      538,
      leaderboardService.isAwsEnabled()
        ? 'AWS GLOBAL LEADERBOARD ONLINE\nRuns sync via Lambda Function URL + DynamoDB (1 RCU/WCU).\nGuest scoring enforces session checks & score bounds.'
        : 'OFFLINE LOCAL LEDGER MODE\nSet VITE_API_BASE_URL to connect the AWS Lambda +\nDynamoDB Free-Tier leaderboard without account login.',
      pixelTextStyle('hudBody', {
        fontSize: '14px',
        color: leaderboardService.isAwsEnabled() ? PALETTE_CSS.MINT : PALETTE_CSS.FROST_BLUE,
        lineSpacing: 2,
      }),
    );

    // Bottom Navigation
    new PixelButton({
      scene: this,
      x: 150,
      y: height - 46,
      width: 190,
      height: 44,
      label: '<< Back',
      audioManager,
      onClick: () => SceneTransitionManager.transitionTo(this, this.returnTo),
    });

    new PixelButton({
      scene: this,
      x: width - 190,
      y: height - 46,
      width: 240,
      height: 44,
      label: 'Mission Select >>',
      primary: true,
      audioManager,
      onClick: () => SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB),
    });

    this.buildNameModal(width, height);
    void this.loadLeaderboardData(false);
  }

  private refreshHeaderSubtitle(): void {
    const { saveManager, leaderboardService } = getAppServices();
    const save = saveManager.getData();
    const modeLabel = leaderboardService.isAwsEnabled() ? 'AWS Lambda Live' : 'Offline Local Mode';
    this.headerSubtitle.setText(
      `Callsign: ${save.volunteerName}  ·  Peak Score: ${save.bestScore} pts  ·  ${modeLabel}`,
    );
  }

  private async loadLeaderboardData(forceRefresh: boolean): Promise<void> {
    const { leaderboardService } = getAppServices();
    this.isLoading = true;
    this.refreshBtn.setButtonEnabled(false);
    this.statusMessage = leaderboardService.isAwsEnabled()
      ? 'Fetching top 10 volunteer scores from AWS...'
      : 'Showing local volunteer shifts (set VITE_API_BASE_URL for AWS Global Top 10).';
    this.renderRows();

    const res = await leaderboardService.fetchGlobalLeaderboard(forceRefresh);
    if (!this.scene.isActive(SCENE_KEYS.LEADERBOARD)) return;

    this.isLoading = false;
    this.refreshBtn.setButtonEnabled(true);
    this.entries = res.entries;
    this.sourceLabel = res.source === 'aws' ? 'AWS GLOBAL TOP 10' : 'LOCAL SHIFT LEDGER';
    this.tableHeading.setText(this.sourceLabel);

    if (res.error) {
      this.statusMessage = res.error;
      this.statusText.setColor(PALETTE_CSS.CORAL);
    } else if (res.source === 'aws') {
      this.statusMessage = res.fromCache
        ? 'Loaded from 30s browser cache (conserves AWS Free Tier reads).'
        : 'Synced live from Amazon DynamoDB via AWS Lambda.';
      this.statusText.setColor(PALETTE_CSS.MINT);
    } else {
      this.statusMessage = 'Offline mode: saved locally in browser storage.';
      this.statusText.setColor(PALETTE_CSS.MUTED);
    }

    this.renderRows();
  }

  private renderRows(): void {
    this.listContainer.removeAll(true);
    this.statusText.setText(this.statusMessage);

    if (this.isLoading && this.entries.length === 0) {
      const loading = this.add
        .text(
          412,
          360,
          'Connecting to Suryanagar Cloud Ledger...',
          pixelTextStyle('hudBody', {
            fontSize: '17px',
            color: PALETTE_CSS.GOLD,
          }),
        )
        .setOrigin(0.5);
      this.listContainer.add(loading);
      return;
    }

    const filtered = (
      this.filterHighWarmth ? this.entries.filter((e) => e.warmthPercent >= 85) : this.entries
    ).slice(0, 10);

    if (filtered.length === 0) {
      const empty = this.add
        .text(
          412,
          360,
          this.entries.length === 0
            ? 'No shift entries recorded yet.\nComplete a mission in Suryanagar to claim rank #1!'
            : 'No 85%+ Warmth entries match this filter.',
          pixelTextStyle('hudBody', {
            fontSize: '17px',
            color: PALETTE_CSS.MUTED,
            align: 'center',
          }),
        )
        .setOrigin(0.5);
      this.listContainer.add(empty);
      return;
    }

    filtered.forEach((entry, idx) => {
      const y = 212 + idx * 40;
      const bg = this.add
        .rectangle(412, y, 656, 34, idx === 0 ? 0x1e2c4d : 0x141e36, 0.92)
        .setStrokeStyle(1, idx === 0 ? 0xffd166 : 0x2b3e66);
      const pos = this.add
        .text(
          98,
          y,
          `#${idx + 1}`,
          pixelTextStyle('hudTitle', {
            fontSize: '17px',
            color: idx === 0 ? PALETTE_CSS.GOLD : PALETTE_CSS.FROST_BLUE,
          }),
        )
        .setOrigin(0, 0.5);
      const title = this.add
        .text(
          134,
          y,
          `${entry.volunteerName} · ${entry.missionTitle ?? entry.rank}`,
          pixelTextStyle('hudBody', {
            fontSize: '16px',
            color: '#f4efe6',
          }),
        )
        .setOrigin(0, 0.5);
      const warmth = this.add
        .text(
          534,
          y,
          `${entry.warmthPercent}% Warmth`,
          pixelTextStyle('hudBody', {
            fontSize: '15px',
            color: PALETTE_CSS.MINT,
          }),
        )
        .setOrigin(0.5);
      const score = this.add
        .text(
          722,
          y,
          `${entry.score} pts`,
          pixelTextStyle('hudValue', {
            fontSize: '18px',
            color: PALETTE_CSS.GOLD,
          }),
        )
        .setOrigin(1, 0.5);

      this.listContainer.add([bg, pos, title, warmth, score]);
    });
  }

  private buildNameModal(width: number, height: number): void {
    const { audioManager, saveManager } = getAppServices();
    this.nameModal = this.add.container(width / 2, height / 2).setDepth(60).setVisible(false);
    const dim = this.add.rectangle(0, 0, width, height, 0x090e1a, 0.8).setInteractive();
    const panel = createPixelPanel(this, 0, 0, 480, 260, true, 0xffd166);
    const heading = this.add
      .text(
        0,
        -86,
        'VOLUNTEER CALLSIGN',
        pixelTextStyle('heading', {
          fontSize: '20px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);
    const sub = this.add
      .text(
        0,
        -56,
        'Type your guest nickname (2-18 chars) or pick a preset:',
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    const box = this.add.rectangle(0, -16, 300, 38, 0x090e1a).setStrokeStyle(2, 0x8ec4db);
    this.nameInputText = this.add
      .text(
        0,
        -16,
        this.draftName,
        pixelTextStyle('hudValue', {
          fontSize: '21px',
          color: PALETTE_CSS.CREAM,
        }),
      )
      .setOrigin(0.5);

    const presets = ['Aarav', 'SuryaRunner', 'NightBeacon'];
    const presetBtns = presets.map((p, idx) =>
      new PixelButton({
        scene: this,
        x: -128 + idx * 128,
        y: 34,
        width: 116,
        height: 30,
        label: p,
        fontSize: '11.5px',
        audioManager,
        onClick: () => {
          this.draftName = p;
          this.nameInputText.setText(this.draftName);
        },
      }),
    );

    const cancel = new PixelButton({
      scene: this,
      x: -95,
      y: 88,
      width: 150,
      height: 36,
      label: 'Cancel',
      audioManager,
      onClick: () => this.nameModal.setVisible(false),
    });

    const saveBtn = new PixelButton({
      scene: this,
      x: 95,
      y: 88,
      width: 160,
      height: 36,
      label: 'Save Callsign',
      primary: true,
      audioManager,
      onClick: () => {
        const cleaned = this.draftName.trim().replace(/[^A-Za-z0-9 _.-]/g, '').slice(0, 18);
        const finalName = cleaned.length >= 2 ? cleaned : 'Aarav';
        saveManager.update({ volunteerName: finalName });
        this.refreshHeaderSubtitle();
        this.nameModal.setVisible(false);
      },
    });

    this.nameModal.add([
      dim,
      panel,
      heading,
      sub,
      box,
      this.nameInputText,
      ...presetBtns,
      cancel,
      saveBtn,
    ]);

    const onKey = (ev: KeyboardEvent) => {
      if (!this.nameModal.visible) return;
      if (ev.key === 'Backspace') {
        this.draftName = this.draftName.slice(0, -1);
        this.nameInputText.setText(this.draftName || '_');
      } else if (ev.key === 'Escape') {
        this.nameModal.setVisible(false);
      } else if (ev.key.length === 1 && /^[A-Za-z0-9 _.-]$/.test(ev.key) && this.draftName.length < 18) {
        this.draftName += ev.key;
        this.nameInputText.setText(this.draftName);
      }
    };
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, onKey);
    });
  }
}
