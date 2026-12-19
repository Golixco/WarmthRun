import { playerKey } from '../../../shared/players';
import { presentPlayerName } from '../ui/PlayerNameDialog';
import Phaser from 'phaser';
import { drawWinterSky } from '../effects/WinterSky';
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
  private currentPlayer = '';
  private request = 0;

  private headerSubtitle!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private tableHeading!: Phaser.GameObjects.Text;
  private listContainer!: Phaser.GameObjects.Container;
  private filterBtn!: PixelButton;
  private refreshBtn!: PixelButton;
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
    this.currentPlayer = playerKey(save.volunteerName);

    audioManager.startMenuAmbience();
    publishTelemetry({ scene: SCENE_KEYS.LEADERBOARD });
    drawWinterSky(this, 0.55);

    this.add.text(
      56,
      28,
      'SURYANAGAR LEADERBOARD',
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
      label: 'Switch player',
      fontSize: '15px',
      audioManager,
      onClick: () => presentPlayerName(this),
    });

    // Left Panel: Global / Local Leaderboard Table
    createPixelPanel(this, 412, 376, 716, 496);
    this.tableHeading = this.add.text(
      84,
      146,
      'TOP 10 PLAYERS',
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
      label: 'All players',
      fontSize: '13px',
      audioManager,
      onClick: () => {
        this.filterHighWarmth = !this.filterHighWarmth;
        this.filterBtn.setLabel(
          this.filterHighWarmth ? '85%+ warmth' : 'All players',
        );
        this.renderRows();
      },
    });

    for (const [x, title] of [[96, 'RANK'], [161, 'PLAYER'], [365, 'MISSION'], [546, 'WARMTH'], [672, 'SCORE']] as const) {
      this.add.text(x, 201, title, pixelTextStyle('hudTitle', {
        color: PALETTE_CSS.FROST_BLUE, fontSize: '15px', letterSpacing: 1,
      }));
    }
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
        ? 'One place per name. Your highest mission score counts.\nHigher warmth breaks ties. Pick a distinct nickname\nto avoid sharing your place with another player.'
        : 'Scores saved on this device. Each player keeps their\nbest mission score. If scores tie, the higher warmth\npercentage wins.',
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

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.request++; });
    void this.loadLeaderboardData(false);
  }

  private refreshHeaderSubtitle(): void {
    const { saveManager, leaderboardService } = getAppServices();
    const save = saveManager.getData();
    const modeLabel = leaderboardService.isAwsEnabled() ? 'Global scores enabled' : 'Local play';
    this.headerSubtitle.setText(
      `${save.volunteerName}  ·  Personal best on this device   ${save.bestScore} pts  ·  ${modeLabel}`,
    );
  }

  private async loadLeaderboardData(forceRefresh: boolean): Promise<void> {
    const { leaderboardService } = getAppServices();
    const request = ++this.request;
    this.isLoading = true;
    this.refreshBtn.setButtonEnabled(false);
    this.statusMessage = leaderboardService.isAwsEnabled()
      ? 'Fetching top 10 volunteer scores from AWS...'
      : 'Loading scores from this device...';
    this.renderRows();

    const res = await leaderboardService.fetchGlobalLeaderboard(forceRefresh);
    if (this.request !== request) return;

    this.isLoading = false;
    this.refreshBtn.setButtonEnabled(true);
    this.entries = res.entries;
    this.sourceLabel = res.source === 'aws' ? 'GLOBAL TOP 10' : 'LOCAL TOP 10';
    this.tableHeading.setText(this.sourceLabel);

    if (res.error) {
      this.statusMessage = res.error;
      this.statusText.setColor(PALETTE_CSS.CORAL);
    } else if (res.source === 'aws') {
      this.statusMessage = res.fromCache
        ? 'Recent standings   ·   Refresh for the latest scores.'
        : 'Global standings updated.';
      this.statusText.setColor(PALETTE_CSS.MINT);
    } else {
      this.statusMessage = 'Best mission scores on this device.';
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
          'Loading standings...',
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
            ? 'No scores yet.\nFinish a mission to earn the first spot.'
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
      // A filter hides rows without changing the rank each player earned.
      const place = this.entries.indexOf(entry) + 1;
      const own = playerKey(entry.volunteerName) === this.currentPlayer;
      const y = 240 + idx * 38;
      const medal = ['#ffd166', '#c4dcea', '#eea572'][place - 1] ?? PALETTE_CSS.MUTED;
      const bg = this.add.rectangle(412, y, 656, 34, own ? 0x183e44 : idx % 2 ? 0x101a30 : 0x172440)
        .setStrokeStyle(1, own ? 0x66d9a3 : place === 1 ? 0xffd166 : 0x233553);
      this.listContainer.add(bg);
      const cell = (x: number, value: string, max: number, color: string, size: number, align = 0) => {
        const label = this.add.text(x, y, value, pixelTextStyle('hudTitle', {
          color, fontSize: size + 'px',
        })).setOrigin(align, 0.5);
        if (label.width > max) label.setScale(max / label.width);
        this.listContainer.add(label);
      };
      cell(114, '#' + place, 48, medal, 20, 0.5);
      cell(161, entry.volunteerName, 186, own ? PALETTE_CSS.MINT : '#f4efe6', 21);
      const title = typeof entry.missionTitle === 'string' ? entry.missionTitle : '';
      cell(365, title.replace(/^M\d+:\s*/, ''), 168, '#adc8da', 16);
      cell(578, entry.warmthPercent + '%', 70, PALETTE_CSS.MINT, 17, 0.5);
      cell(721, entry.score.toLocaleString('en-US'), 100, PALETTE_CSS.GOLD, 22, 1);
    });
  }
}
