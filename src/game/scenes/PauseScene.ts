import Phaser from 'phaser';
import type { HUDScene } from './HUDScene';
import { getCampaignMissionById } from '../data/missions';
import { DISTRICTS, DISTRICT_ORDER } from '../data/districts';
import type { DistrictId } from '../types';
import { PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';
import { publishTelemetry } from '../../utils/telemetry';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle } from '../ui/TextStyles';

interface PauseData {
  missionId?: string;
  missionTitle?: string;
  weatherLabel?: string;
  districtWarmth?: Record<DistrictId, number>;
  deliveriesCompleted?: number;
  totalDeliveries?: number;
  warmthPercent?: number;
}

export class PauseScene extends Phaser.Scene {
  private pauseData: PauseData = {};
  private audioLabels!: {
    master: Phaser.GameObjects.Text;
    music: Phaser.GameObjects.Text;
    sfx: Phaser.GameObjects.Text;
    muteBtn: PixelButton;
    reducedMotionBtn: PixelButton;
  };

  constructor() {
    super(SCENE_KEYS.PAUSE);
  }

  public init(data?: PauseData): void {
    this.pauseData = data ?? {};
  }

  public create(): void {
    const { width, height } = this.scale;
    const { audioManager, saveManager } = getAppServices();
    publishTelemetry({ scene: SCENE_KEYS.PAUSE });

    this.add.rectangle(width / 2, height / 2, width, height, 0x090e1a, 0.8);
    createPixelPanel(this, width / 2, height / 2, 650, 512);

    this.add
      .text(
        width / 2,
        height / 2 - 216,
        'SHIFT PAUSED',
        pixelTextStyle('heading', {
          fontSize: '28px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);

    const warmth = this.pauseData.warmthPercent ?? 0;
    const done = this.pauseData.deliveriesCompleted ?? 0;
    const total = this.pauseData.totalDeliveries ?? 2;
    const weather = this.pauseData.weatherLabel ?? 'Cold Winter Night';
    this.add
      .text(
        width / 2,
        height / 2 - 178,
        `${this.pauseData.missionTitle ?? 'Active Shift'}  ·  ${weather}\nWarmth: ${warmth}%   ·   Core Objectives: ${done} / ${total}`,
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: PALETTE_CSS.FROST_BLUE,
          align: 'center',
        }),
      )
      .setOrigin(0.5);

    // Neighbourhood Overview
    DISTRICT_ORDER.forEach((id, idx) => {
      const y = height / 2 - 122 + idx * 28;
      const pct = this.pauseData.districtWarmth?.[id] ?? 0;
      this.add.text(
        width / 2 - 235,
        y,
        DISTRICTS[id].name,
        pixelTextStyle('hudTitle', {
          fontSize: '17px',
          color: DISTRICTS[id].accentCss,
        }),
      );
      this.add.rectangle(width / 2 + 10, y + 7, 220, 10, 0x090e1a).setStrokeStyle(1, 0x374863);
      this.add
        .rectangle(width / 2 - 99, y + 7, Math.max(2, (218 * pct) / 100), 6, DISTRICTS[id].accentColor)
        .setOrigin(0, 0.5);
      this.add.text(
        width / 2 + 142,
        y,
        `${pct}%`,
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: '#f4efe6',
        }),
      );
    });

    // Audio Mixer
    const master = this.add.text(
      width / 2 - 235,
      height / 2 - 14,
      '',
      pixelTextStyle('hudBody', { fontSize: '17px', color: '#f4efe6' }),
    );
    const music = this.add.text(
      width / 2 - 235,
      height / 2 + 24,
      '',
      pixelTextStyle('hudBody', { fontSize: '17px', color: '#f4efe6' }),
    );
    const sfx = this.add.text(
      width / 2 - 235,
      height / 2 + 62,
      '',
      pixelTextStyle('hudBody', { fontSize: '17px', color: '#f4efe6' }),
    );

    const mkStep = (y: number, cb: (d: number) => void) => [
      new PixelButton({
        scene: this,
        x: width / 2 + 35,
        y: y + 8,
        width: 34,
        height: 28,
        label: '-',
        audioManager,
        onClick: () => {
          cb(-0.1);
          this.refreshAudioText();
        },
      }),
      new PixelButton({
        scene: this,
        x: width / 2 + 82,
        y: y + 8,
        width: 34,
        height: 28,
        label: '+',
        primary: true,
        audioManager,
        onClick: () => {
          cb(0.1);
          this.refreshAudioText();
        },
      }),
    ];

    mkStep(height / 2 - 14, (d) => audioManager.setMasterVolume(audioManager.getSettings().masterVolume + d));
    mkStep(height / 2 + 24, (d) => audioManager.setMusicVolume(audioManager.getSettings().musicVolume + d));
    mkStep(height / 2 + 62, (d) => audioManager.setSfxVolume(audioManager.getSettings().sfxVolume + d));

    const muteBtn = new PixelButton({
      scene: this,
      x: width / 2 + 188,
      y: height / 2 + 10,
      width: 124,
      height: 34,
      label: 'SOUND ON',
      fontSize: '12px',
      audioManager,
      onClick: () => {
        audioManager.toggleMute();
        this.refreshAudioText();
      },
    });

    const reducedMotionBtn = new PixelButton({
      scene: this,
      x: width / 2 + 188,
      y: height / 2 + 54,
      width: 124,
      height: 34,
      label: 'Motion: Std',
      fontSize: '11px',
      audioManager,
      onClick: () => {
        saveManager.setReducedMotion(!saveManager.isReducedMotion());
        this.refreshAudioText();
      },
    });

    this.audioLabels = { master, music, sfx, muteBtn, reducedMotionBtn };
    this.refreshAudioText();

    if (!matchMedia('(pointer: coarse)').matches) {
      const hud = this.scene.get<HUDScene>(SCENE_KEYS.HUD);
      const label = () => hud.isPadEnabled() ? 'On-screen pad: On' : 'On-screen pad: Off';
      const pad = new PixelButton({
        scene: this, x: width / 2, y: height / 2 + 230, width: 200, height: 28,
        label: label(), fontSize: '14px', audioManager,
        onClick: () => {
          hud.togglePad();
          pad.setLabel(label());
        },
      });
    }

    // Navigation Actions
    new PixelButton({
      scene: this,
      x: width / 2 - 125,
      y: height / 2 + 132,
      width: 224,
      height: 42,
      label: 'Resume Shift [Esc]',
      primary: true,
      fontSize: '15px',
      audioManager,
      onClick: () => this.resumeGameplay(),
    });

    new PixelButton({
      scene: this,
      x: width / 2 + 125,
      y: height / 2 + 132,
      width: 224,
      height: 42,
      label: 'Restart Mission',
      fontSize: '15px',
      audioManager,
      onClick: () => this.restartMission(),
    });

    new PixelButton({
      scene: this,
      x: width / 2 - 125,
      y: height / 2 + 188,
      width: 224,
      height: 38,
      label: 'Mission Select (Hub)',
      fontSize: '13px',
      audioManager,
      onClick: () => this.leaveToScene(SCENE_KEYS.HUB),
    });

    new PixelButton({
      scene: this,
      x: width / 2 + 125,
      y: height / 2 + 188,
      width: 224,
      height: 38,
      label: 'Main Menu',
      fontSize: '13px',
      audioManager,
      onClick: () => this.leaveToScene(SCENE_KEYS.MAIN_MENU),
    });

    const onEsc = (e: KeyboardEvent) => {
      if (!e.repeat) this.resumeGameplay();
    };
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', onEsc);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'P', onEsc);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', onEsc);
      this.input.keyboard?.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'P', onEsc);
    });
  }

  private refreshAudioText(): void {
    const { audioManager, saveManager } = getAppServices();
    const s = audioManager.getSettings();
    this.audioLabels.master.setText(`Master Volume:  ${Math.round(s.masterVolume * 100)}%`);
    this.audioLabels.music.setText(`Music Layers:   ${Math.round(s.musicVolume * 100)}%`);
    this.audioLabels.sfx.setText(`Sound Effects:  ${Math.round(s.sfxVolume * 100)}%`);
    this.audioLabels.muteBtn.setLabel(s.muted ? 'MUTED' : 'SOUND ON');
    this.audioLabels.reducedMotionBtn.setLabel(
      saveManager.isReducedMotion() ? 'Motion: Calm' : 'Motion: Std',
    );
  }

  private resumeGameplay(): void {
    publishTelemetry({ scene: SCENE_KEYS.GAMEPLAY });
    this.scene.resume(SCENE_KEYS.GAMEPLAY);
    this.scene.resume(SCENE_KEYS.HUD);
    this.scene.stop();
  }

  private restartMission(): void {
    const missionId = this.pauseData.missionId ?? 'mission_1_first_light';
    const mission = getCampaignMissionById(missionId);
    getAppServices().saveManager.saveCampaignCheckpoint(null);
    this.scene.stop(SCENE_KEYS.HUD);
    this.scene.stop(SCENE_KEYS.GAMEPLAY);
    SceneTransitionManager.transitionTo(
      this,
      SCENE_KEYS.GAMEPLAY,
      { missionId: mission.id, loadout: mission.recommendedLoadout },
      360,
    );
  }

  private leaveToScene(target: string): void {
    this.scene.stop(SCENE_KEYS.HUD);
    this.scene.stop(SCENE_KEYS.GAMEPLAY);
    SceneTransitionManager.transitionTo(this, target);
  }
}
