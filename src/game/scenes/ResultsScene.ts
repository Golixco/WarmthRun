import Phaser from 'phaser';
import { drawWinterSky } from '../effects/WinterSky';
import { ACHIEVEMENTS } from '../data/achievements';
import { DISTRICTS, DISTRICT_ORDER } from '../data/districts';
import { getCampaignMissionById } from '../data/missions';
import type { ShiftResult } from '../types';
import { PALETTE_CSS, REGISTRY_KEYS, SCENE_KEYS } from '../../utils/constants';
import { formatClock } from '../../utils/math';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';
import { publishTelemetry } from '../../utils/telemetry';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle } from '../ui/TextStyles';

export class ResultsScene extends Phaser.Scene {
  private result: ShiftResult | null = null;

  constructor() {
    super(SCENE_KEYS.RESULTS);
  }

  public init(data?: ShiftResult): void {
    this.result =
      data && typeof data.score === 'number'
        ? data
        : (this.registry.get(REGISTRY_KEYS.LAST_RESULT) as ShiftResult | null) ?? null;
  }

  public create(): void {
    SceneTransitionManager.fadeIn(this, 440);
    const { width, height } = this.scale;
    const { audioManager, saveManager } = getAppServices();
    const player = saveManager.getData().volunteerName;

    const missionFallback = getCampaignMissionById('mission_1_first_light');
    const res: ShiftResult = this.result ?? {
      missionId: missionFallback.id,
      missionNumber: missionFallback.number,
      missionTitle: missionFallback.title,
      outcome: 'dawn_reached',
      score: 0,
      deliveryScore: 0,
      optionalBonusScore: 0,
      efficiencyBonusScore: 0,
      timeBonusScore: 0,
      deliveriesCompleted: 0,
      totalDeliveries: 2,
      optionalCompleted: 0,
      totalOptional: 2,
      warmthPercent: 0,
      elapsedSec: 0,
      remainingSec: 0,
      bestStreak: 0,
      distanceWalkedPx: 0,
      routeEfficiencyPercent: 0,
      newlyUnlockedAchievements: [],
      rank: 'Night Volunteer',
      districtWarmth: { old_bazaar: 0, fogline: 0, last_shelter: 0 },
      timestampIso: new Date().toISOString(),
    };

    const missionDef = getCampaignMissionById(res.missionId);
    const isCampaignComplete = res.outcome === 'campaign_complete';
    const isMissionComplete = res.outcome === 'mission_complete' || isCampaignComplete;
    const nextMission = missionDef.nextMissionId
      ? getCampaignMissionById(missionDef.nextMissionId)
      : null;

    audioManager.startMenuAmbience();
    publishTelemetry({
      scene: SCENE_KEYS.RESULTS,
      missionId: res.missionId,
      score: res.score,
      warmthPercent: res.warmthPercent,
      outcome: res.outcome,
    });

    drawWinterSky(this, 0.38);
    for (const x of [88, width - 88]) {
      this.add.image(x, height - 39, ASSET_KEYS.WINTER_SCENERY, 0).setOrigin(0.5, 1).setScale(4);
    }
    createPixelPanel(this, width / 2, height / 2 - 12, 920, 580, true, isCampaignComplete ? 0xffd166 : 0xe6b45c);

    const headline = isCampaignComplete
      ? 'CAMPAIGN COMPLETE · SURYANAGAR WARMED'
      : isMissionComplete
        ? `MISSION ${res.missionNumber} COMPLETE · ${res.missionTitle.toUpperCase()}`
        : `DAWN REACHED · ${res.missionTitle.toUpperCase()}`;

    const epilogue = isMissionComplete
      ? missionDef.completionSummary
      : 'First dawn light touches Suryanagar. Re-pack your satchel or refine your route to restore full warmth.';

    this.add
      .text(
        width / 2,
        92,
        headline,
        pixelTextStyle('heading', {
          fontSize: '26px',
          color: isMissionComplete ? PALETTE_CSS.GOLD : PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        134,
        epilogue,
        pixelTextStyle('hudBody', {
          fontSize: '17px',
          color: PALETTE_CSS.CREAM,
          wordWrap: { width: 780 },
          align: 'center',
        }),
      )
      .setOrigin(0.5);

    // Top Metric Summary Row
    const metrics = [
      { label: 'TOTAL SCORE', value: `${res.score} pts`, color: PALETTE_CSS.GOLD },
      { label: 'CITY WARMTH', value: `${res.warmthPercent}%`, color: PALETTE_CSS.AMBER },
      { label: 'ROUTE EFFICIENCY', value: `${res.routeEfficiencyPercent}%`, color: PALETTE_CSS.MINT },
      { label: 'PLAYER', value: player, color: PALETTE_CSS.FROST_BLUE },
    ];

    metrics.forEach((m, idx) => {
      const cx = width / 2 - 300 + idx * 200;
      this.add.rectangle(cx, 212, 184, 76, 0x16203a).setStrokeStyle(1, 0x3b6e82);
      this.add
        .text(
          cx,
          190,
          m.label,
          pixelTextStyle('hudBody', {
            fontSize: '14px',
            color: PALETTE_CSS.MUTED,
          }),
        )
        .setOrigin(0.5);
      const value = this.add
        .text(
          cx,
          220,
          m.value,
          pixelTextStyle('hudValue', {
            fontSize: idx === 3 ? '17px' : '24px',
            color: m.color,
            align: 'center',
          }),
        )
        .setOrigin(0.5);
      if (value.width > 170) value.setScale(170 / value.width);
    });

    // Left Column: Score Factor Breakdown & District Impact
    this.add.text(
      width / 2 - 392,
      274,
      'SCORE BREAKDOWN',
      pixelTextStyle('hudTitle', {
        fontSize: '18px',
        color: PALETTE_CSS.AMBER,
      }),
    );
    const breakdownLines = [
      `Core Supplies & Deliveries (${res.deliveriesCompleted}/${res.totalDeliveries}):  +${res.deliveryScore} pts`,
      `Optional Assistance (${res.optionalCompleted}/${res.totalOptional}):  +${res.optionalBonusScore} pts`,
      `Efficiency Bonus (${res.routeEfficiencyPercent}% par path):  +${res.efficiencyBonusScore} pts`,
      `Time Remaining (${formatClock(res.remainingSec)}):  +${res.timeBonusScore} pts`,
      `Community Warmth (${res.warmthPercent}%):  +${res.warmthBonusScore ?? Math.round(res.warmthPercent * 3)} pts`,
    ];
    this.add.text(
      width / 2 - 392,
      300,
      breakdownLines.join('\n'),
      pixelTextStyle('hudBody', {
        fontSize: '15px',
        color: '#dce6f5',
        lineSpacing: 5,
      }),
    );

    this.add.text(
      width / 2 - 392,
      420,
      'NEIGHBOURHOOD WARMTH',
      pixelTextStyle('hudTitle', {
        fontSize: '17px',
        color: PALETTE_CSS.FROST_BLUE,
      }),
    );
    DISTRICT_ORDER.forEach((id, idx) => {
      const y = 449 + idx * 30;
      const pct = res.districtWarmth[id] ?? 0;
      this.add.text(
        width / 2 - 392,
        y,
        DISTRICTS[id].name,
        pixelTextStyle('hudTitle', {
          fontSize: '16px',
          color: '#f4efe6',
        }),
      );
      this.add.rectangle(width / 2 - 172, y + 7, 196, 10, 0x090e1a).setStrokeStyle(1, 0x374863);
      this.add
        .rectangle(width / 2 - 269, y + 7, Math.max(2, (194 * pct) / 100), 6, DISTRICTS[id].accentColor)
        .setOrigin(0, 0.5);
      this.add.text(
        width / 2 - 64,
        y,
        `${pct}%`,
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: DISTRICTS[id].accentCss,
        }),
      );
    });

    // Right Column: Unlocked Achievements & Shift Stats
    this.add.text(
      width / 2 + 44,
      274,
      'ACHIEVEMENTS EARNED THIS RUN',
      pixelTextStyle('hudTitle', {
        fontSize: '18px',
        color: PALETTE_CSS.GOLD,
      }),
    );

    if (res.newlyUnlockedAchievements.length === 0) {
      this.add.text(
        width / 2 + 44,
        306,
        'No new badges unlocked on this run.\nCheck the Leaderboard Trophy Case to track all 5 honours!',
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: PALETTE_CSS.MUTED,
          wordWrap: { width: 345 },
          lineSpacing: 5,
        }),
      );
    } else {
      res.newlyUnlockedAchievements.slice(0, 3).forEach((achId, idx) => {
        const ach = ACHIEVEMENTS[achId];
        const ay = 330 + idx * 62;
        this.add.rectangle(width / 2 + 216, ay, 344, 56, 0x1a2a47, 0.94).setStrokeStyle(1, 0xffd166);
        this.add.sprite(width / 2 + 68, ay, ASSET_KEYS.UI_ICONS, ach.iconFrame).setScale(1);
        this.add.text(
          width / 2 + 94,
          ay - 20,
          ach.title,
          pixelTextStyle('hudTitle', {
            fontSize: '17px',
            color: PALETTE_CSS.GOLD,
          }),
        );
        this.add.text(
          width / 2 + 94,
          ay - 1,
          ach.description,
          pixelTextStyle('hudBody', {
            fontSize: '14px',
            color: PALETTE_CSS.CREAM,
            wordWrap: { width: 290 },
          }),
        );
      });
    }

    this.add.text(
      width / 2 + 44,
      490,
      `Elapsed: ${formatClock(res.elapsedSec)}  ·  Distance: ${Math.round(res.distanceWalkedPx / 16)}m  ·  Streak: ${res.bestStreak}x`,
      pixelTextStyle('hudBody', {
        fontSize: '15px',
        color: PALETTE_CSS.MUTED,
      }),
    );

    if (res.cloudStatusMessage) {
      this.add.text(
        width / 2 + 44,
        516,
        res.cloudStatusMessage,
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: PALETTE_CSS.FROST_BLUE,
          wordWrap: { width: 350 },
        }),
      );
    }

    this.add.text(width / 2, 570, res.rank.toUpperCase(), pixelTextStyle('hudTitle', {
      color: PALETTE_CSS.GOLD, fontSize: '22px', letterSpacing: 2,
    })).setOrigin(0.5);

    // Bottom Navigation Row
    new PixelButton({
      scene: this,
      x: width / 2 - 332,
      y: height - 96,
      width: 152,
      height: 44,
      label: 'Main Menu',
      fontSize: '13px',
      audioManager,
      onClick: () => SceneTransitionManager.transitionTo(this, SCENE_KEYS.MAIN_MENU),
    });

    new PixelButton({
      scene: this,
      x: width / 2 - 166,
      y: height - 96,
      width: 152,
      height: 44,
      label: 'Mission Select',
      fontSize: '13px',
      audioManager,
      onClick: () => SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB),
    });

    new PixelButton({
      scene: this,
      x: width / 2,
      y: height - 96,
      width: 152,
      height: 44,
      label: 'Leaderboard',
      fontSize: '13px',
      audioManager,
      onClick: () =>
        SceneTransitionManager.transitionTo(this, SCENE_KEYS.LEADERBOARD, {
          returnTo: SCENE_KEYS.RESULTS,
        }),
    });

    new PixelButton({
      scene: this,
      x: width / 2 + 166,
      y: height - 96,
      width: 152,
      height: 44,
      label: 'Replay Mission',
      fontSize: '13px',
      audioManager,
      onClick: () =>
        SceneTransitionManager.transitionTo(this, SCENE_KEYS.GAMEPLAY, {
          missionId: res.missionId,
          loadout: missionDef.recommendedLoadout,
        }),
    });

    if (isMissionComplete && nextMission) {
      new PixelButton({
        scene: this,
        x: width / 2 + 344,
        y: height - 96,
        width: 178,
        height: 46,
        label: `Mission ${nextMission.number} >>`,
        primary: true,
        fontSize: '14px',
        audioManager,
        onClick: () =>
          SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB, {
            missionId: nextMission.id,
          }),
      });
    } else {
      new PixelButton({
        scene: this,
        x: width / 2 + 344,
        y: height - 96,
        width: 178,
        height: 46,
        label: isCampaignComplete ? 'Play Again >>' : 'Retry Mission >>',
        primary: true,
        fontSize: '14px',
        audioManager,
        onClick: () =>
          SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB, {
            missionId: isCampaignComplete ? 'mission_1_first_light' : res.missionId,
          }),
      });
    }
  }
}
