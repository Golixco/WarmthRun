import Phaser from 'phaser';
import { drawWinterSky } from '../effects/WinterSky';
import { CAMPAIGN_MISSIONS, getCampaignMissionById } from '../data/missions';
import { SUPPLIES, SUPPLY_LIST } from '../data/supplies';
import type { CampaignMissionDefinition, SupplyType } from '../types';
import { PALETTE_CSS, REGISTRY_KEYS, SCENE_KEYS } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { InventoryManager } from '../managers/InventoryManager';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';
import { publishTelemetry } from '../../utils/telemetry';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle } from '../ui/TextStyles';

export class HubScene extends Phaser.Scene {
  private inventory!: InventoryManager;
  private selectedMissionId = 'mission_1_first_light';
  private weightLabel!: Phaser.GameObjects.Text;
  private briefingTitle!: Phaser.GameObjects.Text;
  private briefingBody!: Phaser.GameObjects.Text;
  private objectivesPreview!: Phaser.GameObjects.Text;
  private relayLabel!: Phaser.GameObjects.Text;
  private launchBtn!: PixelButton;
  private missionCardContainers: Map<string, Phaser.GameObjects.Rectangle> = new Map();
  private qtyTexts: Record<SupplyType, Phaser.GameObjects.Text> = {} as Record<
    SupplyType,
    Phaser.GameObjects.Text
  >;

  constructor() {
    super(SCENE_KEYS.HUB);
  }

  public init(data?: { missionId?: string }): void {
    const save = getAppServices().saveManager.getData();
    if (data?.missionId && save.unlockedMissionIds.includes(data.missionId)) {
      this.selectedMissionId = data.missionId;
    } else {
      const latestUnlocked = save.unlockedMissionIds[save.unlockedMissionIds.length - 1];
      this.selectedMissionId = latestUnlocked ?? 'mission_1_first_light';
    }
  }

  public create(): void {
    SceneTransitionManager.fadeIn(this, 360);
    const touch = matchMedia('(pointer: coarse)').matches;
    const { width, height } = this.scale;
    const { saveManager, audioManager } = getAppServices();
    const save = saveManager.getData();

    audioManager.startMenuAmbience();
    publishTelemetry({ scene: SCENE_KEYS.HUB, missionId: this.selectedMissionId });

    const activeMission = getCampaignMissionById(this.selectedMissionId);
    this.inventory = new InventoryManager(activeMission.recommendedLoadout);

    drawWinterSky(this, 0.55);
    this.add.image(width - 135, 105, ASSET_KEYS.WINTER_SCENERY, 7).setOrigin(0.5, 1).setScale(2);
    this.add.sprite(width - 193, 81, ASSET_KEYS.PLAYER_SHEET, 20).setScale(2);
    this.add.text(
      46,
      20,
      'SEVA KENDRA · MISSION SELECT & SATCHEL PREP',
      pixelTextStyle('hudTitle', {
        fontSize: '28px',
        color: PALETTE_CSS.GOLD,
        stroke: '#090e1a',
        strokeThickness: 3,
      }),
    );
    this.add.text(
      46,
      58,
      'Choose a mission and pack up to 6 weight units.',
      pixelTextStyle('hudBody', {
        fontSize: touch ? '21px' : '16px',
        color: PALETTE_CSS.FROST_BLUE,
      }),
    );

    // Left Panel: Campaign Missions & Briefing
    createPixelPanel(this, 336, 366, 592, 520);
    this.add.text(
      64,
      126,
      'SURYANAGAR NIGHT CAMPAIGN',
      pixelTextStyle('hudTitle', {
        fontSize: '19px',
        color: PALETTE_CSS.AMBER,
      }),
    );

    this.missionCardContainers.clear();
    CAMPAIGN_MISSIONS.forEach((m, idx) => {
      const y = 186 + idx * 80;
      const unlocked = save.unlockedMissionIds.includes(m.id);
      const completed = save.completedMissionIds.includes(m.id);
      const best = save.missionBestScores[m.id] ?? 0;

      const cardBg = this.add
        .rectangle(336, y, 540, 70, unlocked ? 0x162240 : 0x101729, 0.94)
        .setStrokeStyle(2, 0x2b3e66);
      this.missionCardContainers.set(m.id, cardBg);

      if (unlocked) {
        cardBg.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
          audioManager.playSfx(ASSET_KEYS.SFX_UI_SWITCH, 0.7);
          this.selectMission(m);
        });
      }

      const statusBadge = completed ? 'DONE' : unlocked ? 'OPEN' : 'LOCKED';
      const statusColor = completed
        ? PALETTE_CSS.MINT
        : unlocked
          ? PALETTE_CSS.GOLD
          : '#a1b6cd';
      this.add.image(102, y - 10, ASSET_KEYS.WINTER_SCENERY, [6, 8, 2][idx])
        .setAlpha(unlocked ? 1 : 0.6);

      this.add.text(
        136,
        y - 25,
        `MISSION ${m.number}: ${m.title.toUpperCase()}`,
        pixelTextStyle('hudTitle', {
          fontSize: touch ? '23px' : '18px',
          color: unlocked ? '#f4efe6' : '#a1b6cd',
        }),
      );
      this.add
        .text(
          588,
          y - 24,
          statusBadge,
          pixelTextStyle('hudBody', {
            fontSize: touch ? '18px' : '15px',
            color: statusColor,
          }),
        )
        .setOrigin(1, 0);

      if (touch) {
        const progress = !unlocked ? 'Finish mission ' + (m.number - 1) : best ? 'Best ' + best + ' pts' : 'Ready';
        this.add.text(136, y + 3, m.weatherLabel + '   /   ' + progress,
          pixelTextStyle('hudBody', { fontSize: '20px', color: '#cee7fa' }));
        return;
      }
      this.add.text(
        136,
        y - 2,
        m.subtitle,
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: unlocked ? PALETTE_CSS.FROST_BLUE : '#93abc5',
        }),
      );

      this.add.text(
        136,
        y + 16,
        unlocked
          ? best > 0
            ? `Best Mission Score: ${best} pts`
            : 'Ready for volunteer dispatch'
          : `Complete Mission ${m.number - 1} to unlock`,
        pixelTextStyle('hudBody', {
          fontSize: '14px',
          color: PALETTE_CSS.MUTED,
        }),
      );
    });

    // Selected Mission Briefing & Objective Breakdown Box
    this.add.rectangle(336, 502, 540, 212, 0x111930, 0.94).setStrokeStyle(1, 0x374863);
    this.briefingTitle = this.add.text(
      80,
      406,
      '',
      pixelTextStyle('hudTitle', {
        fontSize: '17px',
        color: PALETTE_CSS.GOLD,
      }),
    );
    this.briefingBody = this.add.text(
      80,
      428,
      '',
      pixelTextStyle('hudBody', {
        fontSize: '15px',
        color: '#dce6f5',
        wordWrap: { width: 512 },
        lineSpacing: 2,
      }),
    );
    this.objectivesPreview = this.add.text(
      80,
      484,
      '',
      pixelTextStyle('hudBody', {
        fontSize: '15px',
        color: PALETTE_CSS.CREAM,
        wordWrap: { width: 512 },
        lineSpacing: 1,
      }),
    );

    this.relayLabel = this.add.text(80, 578, '', pixelTextStyle('hudTitle'));
    // Right Panel: 5-Supply Volunteer Satchel Bench
    createPixelPanel(this, 948, 366, 568, 520);
    this.add.text(
      694,
      126,
      'VOLUNTEER SATCHEL BENCH',
      pixelTextStyle('hudTitle', {
        fontSize: '19px',
        color: PALETTE_CSS.AMBER,
      }),
    );
    this.weightLabel = this.add
      .text(
        1204,
        126,
        '',
        pixelTextStyle('hudValue', {
          fontSize: '19px',
          color: PALETTE_CSS.CREAM,
        }),
      )
      .setOrigin(1, 0);

    SUPPLY_LIST.forEach((item, idx) => {
      const y = 196 + idx * 72;
      this.add.rectangle(948, y, 514, 62, 0x16203a, 0.92).setStrokeStyle(1, 0x2b3e66);
      this.add.sprite(722, y, ASSET_KEYS.UI_ICONS, item.iconFrame).setScale(1);
      this.add.text(
        756,
        y - 21,
        `${item.name}  (Wt ${item.weight})`,
        pixelTextStyle('hudTitle', {
          fontSize: touch ? '23px' : '18px',
          color: '#f4efe6',
        }),
      );
      this.add.text(
        756,
        y + 1,
        item.description,
        pixelTextStyle('hudBody', {
          fontSize: touch ? '17px' : '15px',
          color: PALETTE_CSS.MUTED,
          wordWrap: { width: 318 },
        }),
      );

      new PixelButton({
        scene: this,
        x: 1106,
        y,
        width: 40,
        height: 46,
        label: '-',
        audioManager,
        onClick: () => {
          if (this.inventory.removeItem(item.id, 1)) {
            audioManager.playSfx(ASSET_KEYS.SFX_PACK, 0.7);
            this.refreshPackUi();
          }
        },
      });

      const qt = this.add
        .text(
          1144,
          y,
          '0',
          pixelTextStyle('hudValue', {
            fontSize: '21px',
            color: PALETTE_CSS.GOLD,
          }),
        )
        .setOrigin(0.5);
      this.qtyTexts[item.id] = qt;

      new PixelButton({
        scene: this,
        x: 1182,
        y,
        width: 40,
        height: 46,
        label: '+',
        primary: true,
        audioManager,
        onClick: () => {
          if (this.inventory.addItem(item.id, 1)) {
            audioManager.playSfx(ASSET_KEYS.SFX_PACK, 0.7);
            this.refreshPackUi();
          }
        },
      });
    });

    new PixelButton({
      scene: this,
      x: 822,
      y: 572,
      width: 242,
      height: touch ? 56 : 38,
      label: 'Recommended Mission Pack',
      fontSize: '12.5px',
      audioManager,
      onClick: () => {
        const m = getCampaignMissionById(this.selectedMissionId);
        this.inventory = new InventoryManager(m.recommendedLoadout);
        audioManager.playSfx(ASSET_KEYS.SFX_PACK, 0.8);
        this.refreshPackUi();
      },
    });

    new PixelButton({
      scene: this,
      x: 1084,
      y: 572,
      width: 196,
      height: touch ? 56 : 38,
      label: 'Clear Satchel',
      fontSize: '12.5px',
      audioManager,
      onClick: () => {
        this.inventory.clear();
        this.refreshPackUi();
      },
    });

    // Bottom Actions
    new PixelButton({
      scene: this,
      x: 140,
      y: height - 46,
      width: 185,
      height: touch ? 64 : 44,
      label: '<< Main Menu',
      audioManager,
      onClick: () => SceneTransitionManager.transitionTo(this, SCENE_KEYS.MAIN_MENU),
    });

    new PixelButton({
      scene: this,
      x: 344,
      y: height - 46,
      width: 180,
      height: touch ? 64 : 44,
      label: 'Leaderboard',
      audioManager,
      onClick: () =>
        SceneTransitionManager.transitionTo(this, SCENE_KEYS.LEADERBOARD, {
          returnTo: SCENE_KEYS.HUB,
        }),
    });

    this.launchBtn = new PixelButton({
      scene: this,
      x: width - 208,
      y: height - 46,
      width: 316,
      height: touch ? 68 : 48,
      label: 'Launch Mission >>',
      primary: true,
      fontSize: '16px',
      audioManager,
      onClick: () => this.launchSelectedMission(),
    });

    this.selectMission(activeMission, false);
    this.refreshPackUi();
  }

  private selectMission(m: CampaignMissionDefinition, resetSatchel = true): void {
    this.selectedMissionId = m.id;
    for (const [id, rect] of this.missionCardContainers.entries()) {
      rect.setStrokeStyle(2, id === m.id ? 0xffd166 : 0x2b3e66);
      rect.setFillStyle(id === m.id ? 0x1e2e54 : 0x162240, 0.95);
    }
    this.briefingTitle.setText(`MISSION ${m.number} BRIEFING · ${m.weatherLabel.toUpperCase()}`);
    const touch = matchMedia('(pointer: coarse)').matches;
    this.briefingBody.setFontSize(touch ? 20 : 16).setText(m.introBriefing);
    if (this.briefingBody.height > 54) this.briefingBody.setText(m.weatherAdvisory);
    this.objectivesPreview.setFontSize(touch ? 20 : 16);
    const { start, finish, seconds, points } = m.relay;
    const marker = (id: string) => m.objectives.find(o => o.id === id)!.markerLabel;
    this.relayLabel.setText(`Ember relay   ${marker(start)} \u2192 ${marker(finish)} in ${seconds}s   +${points} pts`);

    const objLines = m.objectives.map((o) => {
      const reqStr = o.requirements
        ? ` [${o.requirements.map((r) => `${r.quantity}x ${SUPPLIES[r.type].shortName}`).join(' + ')}]`
        : '';
      if (touch || o.requirements) return (o.optional ? 'Bonus  ' : '') + o.markerLabel + reqStr;
      return (o.optional ? 'Bonus  ' : '') + o.title.replace(' (Optional)', '');
    });
    this.objectivesPreview.setText(objLines.join('\n'));
    if (this.objectivesPreview.height > 94) this.objectivesPreview.setFontSize(16);
    this.launchBtn.setLabel(`Launch Mission ${m.number} >>`);

    if (resetSatchel) {
      this.inventory = new InventoryManager(m.recommendedLoadout);
      this.refreshPackUi();
    }
  }

  private refreshPackUi(): void {
    this.weightLabel.setText(
      `Capacity: ${this.inventory.getUsedWeight()} / ${this.inventory.getMaxWeight()}`,
    );
    for (const item of SUPPLY_LIST) {
      this.qtyTexts[item.id].setText(String(this.inventory.getCount(item.id)));
    }
  }

  private launchSelectedMission(): void {
    const loadout = this.inventory.getSnapshot();
    const { saveManager } = getAppServices();
    saveManager.update({ lastLoadout: loadout });
    saveManager.saveCampaignCheckpoint(null);
    this.registry.set(REGISTRY_KEYS.LAST_LOADOUT, loadout);
    SceneTransitionManager.transitionTo(
      this,
      SCENE_KEYS.GAMEPLAY,
      { missionId: this.selectedMissionId, loadout, fromHub: true },
      400,
    );
  }
}
