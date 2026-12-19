import Phaser from 'phaser';
import { DISTRICTS, DISTRICT_ORDER } from '../data/districts';
import { SUPPLY_LIST } from '../data/supplies';
import type {
  AchievementDefinition,
  DistrictDefinition,
  DistrictId,
  SupplyType,
} from '../types';
import { GAME_EVENTS, PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { formatClock } from '../../utils/math';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { InventoryManager } from '../managers/InventoryManager';
import { getAppServices } from '../managers/ServiceLocator';
import { CompassIndicator } from '../ui/CompassIndicator';
import { DepotModal } from '../ui/DepotModal';
import { DialogueBox, type DialoguePayload } from '../ui/DialogueBox';
import { MobileControls } from '../ui/MobileControls';
import { PortraitControls } from '../ui/PortraitControls';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle } from '../ui/TextStyles';
import type { GameplayScene, HudSnapshot } from './GameplayScene';

interface ChecklistRowUi {
  active: Phaser.GameObjects.Rectangle;
  bullet: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

export class HUDScene extends Phaser.Scene {
  private gameplay!: GameplayScene;
  private latestSnapshot: HudSnapshot | null = null;

  private warmthFill!: Phaser.GameObjects.Rectangle;
  private warmthHighlight!: Phaser.GameObjects.Rectangle;
  private warmthPctText!: Phaser.GameObjects.Text;
  private districtPips: Record<DistrictId, Phaser.GameObjects.Rectangle> = {} as Record<
    DistrictId,
    Phaser.GameObjects.Rectangle
  >;
  private staminaFill!: Phaser.GameObjects.Rectangle;
  private chaiBadge!: Phaser.GameObjects.Text;
  private weatherText!: Phaser.GameObjects.Text;

  private clockText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private scoreCoin!: Phaser.GameObjects.Graphics;
  private deliveryText!: Phaser.GameObjects.Text;
  private lastRenderedScore = -1;
  private lastChecklistSig = '';
  private lastWarmthPct = -1;
  private lastChaiText = '';
  private lastWeatherText = '';
  private lastClockText = '';
  private lastClockColor = '';
  private lastDeliveryText = '';
  private lastWeightText = '';
  private lastWeightColor = '';
  private lastPrompt = '';
  private lastDistrictState: Record<string, number> = {};
  private lastStaminaKey = '';
  private lastSatchelCounts: Record<string, number> = {};
  private muteBtn!: PixelButton;
  private padBtn!: PixelButton;

  private checklistTitle!: Phaser.GameObjects.Text;
  private checklistRows: ChecklistRowUi[] = [];

  private satchelCountTexts: Record<string, Phaser.GameObjects.Text> = {};
  private weightText!: Phaser.GameObjects.Text;
  private compass!: CompassIndicator;
  private bottomHudObjects: Phaser.GameObjects.Components.Visible[] = [];

  private promptPill!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;
  private districtBanner!: Phaser.GameObjects.Container;
  private districtTitle!: Phaser.GameObjects.Text;
  private districtSub!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;

  private dialogueBox!: DialogueBox;
  private depotModal!: DepotModal;
  private inventoryDrawer!: Phaser.GameObjects.Container;
  private inventoryRowsContainer!: Phaser.GameObjects.Container;
  private inventoryWeightHeader!: Phaser.GameObjects.Text;
  private objectivesDrawer!: Phaser.GameObjects.Container;
  private objectivesListContainer!: Phaser.GameObjects.Container;
  private mobileControls!: MobileControls;
  private portrait!: PortraitControls;

  constructor() {
    super(SCENE_KEYS.HUD);
  }

  public create(): void {
    const { width, height } = this.scale;
    const { audioManager } = getAppServices();
    this.gameplay = this.scene.get<GameplayScene>(SCENE_KEYS.GAMEPLAY);
    this.lastRenderedScore = -1;
    this.lastChecklistSig = '';
    this.lastWarmthPct = -1;
    this.lastChaiText = '';
    this.lastWeatherText = '';
    this.lastClockText = '';
    this.lastClockColor = '';
    this.lastDeliveryText = '';
    this.lastWeightText = '';
    this.lastWeightColor = '';
    this.lastPrompt = '';
    this.lastDistrictState = {};
    this.lastStaminaKey = '';
    this.lastSatchelCounts = {};

    // Lightweight zero-FBO winter vignette behind all HUD panels
    this.add
      .image(width / 2, height / 2, ASSET_KEYS.VIGNETTE)
      .setDisplaySize(width, height)
      .setDepth(-5);

    // 1. Top-Left: Community Warmth Meter, District Pips, Pace & Weather
    createPixelPanel(this, 184, 72, 344, 122, false, 0x8ec4db);
    this.add.sprite(38, 32, ASSET_KEYS.UI_ICONS, 4).setScale(1);
    this.add.text(
      58,
      19,
      'COMMUNITY WARMTH',
      pixelTextStyle('hudTitle', {
        fontSize: '20px',
        color: PALETTE_CSS.GOLD,
      }),
    );
    this.warmthPctText = this.add
      .text(
        338,
        18,
        '0%',
        pixelTextStyle('hudValue', {
          fontSize: '20px',
          color: PALETTE_CSS.CREAM,
        }),
      )
      .setOrigin(1, 0);

    this.add.rectangle(198, 46, 276, 12, 0x070c18).setStrokeStyle(1, 0x4b5c80);
    this.warmthFill = this.add.rectangle(61, 46, 2, 8, 0xe68a2e).setOrigin(0, 0.5);
    this.warmthHighlight = this.add.rectangle(61, 43, 2, 3, 0xffd166).setOrigin(0, 0.5);

    DISTRICT_ORDER.forEach((id, idx) => {
      const px = 62 + idx * 96;
      const pip = this.add.rectangle(px, 66, 10, 10, 0x1e2c4d).setStrokeStyle(1, 0x8ec4db);
      this.districtPips[id] = pip;
      this.add
        .text(
          px + 10,
          66,
          DISTRICTS[id].name,
          pixelTextStyle('hudBody', {
            fontSize: '16px',
            color: '#d4e0f0',
          }),
        )
        .setOrigin(0, 0.5);
    });

    this.add.text(
      28,
      76,
      'PACE',
      pixelTextStyle('hudBody', {
        fontSize: '15px',
        color: PALETTE_CSS.FROST_BLUE,
      }),
    );
    this.add.rectangle(128, 85, 128, 8, 0x070c18).setStrokeStyle(1, 0x3b6e82);
    this.staminaFill = this.add.rectangle(65, 85, 124, 4, 0x76c7ea).setOrigin(0, 0.5);
    this.chaiBadge = this.add
      .text(
        200,
        85,
        '',
        pixelTextStyle('hudBody', {
          fontSize: '14px',
          color: PALETTE_CSS.AMBER,
        }),
      )
      .setOrigin(0, 0.5);

    this.add.sprite(34, 107, ASSET_KEYS.UI_ICONS, 22).setScale(0.5);
    this.weatherText = this.add
      .text(
        48,
        107,
        'Weather: Clear Winter Night',
        pixelTextStyle('hudBody', {
          fontSize: '17px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0, 0.5);

    // 2. Upper-Left Rail: Active Mission Objectives Checklist Card
    createPixelPanel(this, 184, 214, 344, 134, false, 0xe6b45c);
    this.checklistTitle = this.add.text(
      28,
      157,
      'MISSION OBJECTIVES',
      pixelTextStyle('hudTitle', {
        fontSize: '20px',
        color: PALETTE_CSS.GOLD,
      }),
    );
    this.add
      .text(
        338,
        158,
        '[Q] Target',
        pixelTextStyle('hudBody', {
          fontSize: '14px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.gameplay.cycleTrackedMission());

    this.checklistRows = [];
    for (let i = 0; i < 4; i++) {
      const ry = 188 + i * 22;
      const active = this.add.rectangle(184, ry, 324, 21, 0x68422a, 0.5).setVisible(false);
      const bullet = this.add.graphics();
      const label = this.add
        .text(
          44,
          ry,
          '',
          pixelTextStyle('hudBody', {
            fontSize: '17px',
            color: '#e8effa',
          }),
        )
        .setOrigin(0, 0.5);
      label.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        const entry = this.latestSnapshot?.objectives[i];
        if (entry && !entry.completed && !this.isAnyModalOpen()) {
          this.gameplay.setTrackedObjectiveId(entry.def.id);
        }
      });
      this.checklistRows.push({ active, bullet, label });
    }

    // 3. Top-Right: Clock, Score, Deliveries, Bag/Obj Drawers, Pad Toggle, Mute, Pause
    createPixelPanel(this, width - 190, 58, 356, 98, false, 0x8ec4db);
    this.add.sprite(width - 342, 34, ASSET_KEYS.UI_ICONS, 5).setScale(1);
    this.clockText = this.add.text(
      width - 318,
      15,
      '03:00',
      pixelTextStyle('hudValue', {
        fontSize: '26px',
        color: PALETTE_CSS.CREAM,
      }),
    );
    this.deliveryText = this.add.text(
      width - 318,
      46,
      'Core: 0/2 · Opt: 0/2',
      pixelTextStyle('hudBody', {
        fontSize: '17px',
        color: PALETTE_CSS.FROST_BLUE,
      }),
    );
    this.scoreCoin = this.add.graphics();
    this.scoreText = this.add
      .text(
        width - 28,
        19,
        '0 pts',
        pixelTextStyle('hudValue', {
          fontSize: '21px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(1, 0);

    new PixelButton({
      scene: this,
      x: width - 322,
      y: 84,
      width: 66,
      height: 26,
      label: '[I] Bag',
      fontSize: '13px',
      audioManager,
      onClick: () => this.toggleInventoryDrawer(),
    });
    new PixelButton({
      scene: this,
      x: width - 250,
      y: 84,
      width: 68,
      height: 26,
      label: '[O] Goals',
      fontSize: '13px',
      audioManager,
      onClick: () => this.toggleObjectivesDrawer(),
    });
    this.padBtn = new PixelButton({
      scene: this,
      x: width - 182,
      y: 84,
      width: 56,
      height: 26,
      label: 'Pad',
      fontSize: '13px',
      audioManager,
      onClick: () => {
        this.mobileControls.setEnabledVisible(!this.mobileControls.isEnabledVisible());
        this.padBtn.setLabel(this.mobileControls.isEnabledVisible() ? 'Pad:ON' : 'Pad');
        this.refreshDrawerState();
      },
    });
    this.muteBtn = new PixelButton({
      scene: this,
      x: width - 116,
      y: 84,
      width: 58,
      height: 26,
      label: audioManager.getSettings().muted ? 'Mute' : 'Snd',
      fontSize: '13px',
      audioManager,
      onClick: () => {
        const muted = audioManager.toggleMute();
        this.muteBtn.setLabel(muted ? 'Mute' : 'Snd');
      },
    });
    new PixelButton({
      scene: this,
      x: width - 52,
      y: 84,
      width: 52,
      height: 26,
      label: '||',
      fontSize: '14px',
      audioManager,
      onClick: () => this.gameplay.openPauseMenu(),
    });

    // 4. Bottom-Center: Compact Compass + 5-Supply Satchel Belt
    const beltPanel = createPixelPanel(this, width / 2, height - 38, 464, 58, false, 0xe6b45c);
    this.compass = new CompassIndicator(this, width / 2, height - 94);

    this.weightText = this.add
      .text(
        width / 2 + 214,
        height - 38,
        '0/6',
        pixelTextStyle('hudValue', {
          fontSize: '18px',
          color: PALETTE_CSS.CREAM,
        }),
      )
      .setOrigin(1, 0.5);

    this.bottomHudObjects = [beltPanel, this.compass, this.weightText];

    SUPPLY_LIST.forEach((item, idx) => {
      const sx = width / 2 - 186 + idx * 72;
      const sy = height - 38;
      const slot = this.add.rectangle(sx + 10, sy, 64, 38, 0x1b2745, 0.86)
        .setStrokeStyle(1, 0x354e6e);
      const icon = this.add
        .sprite(sx, sy, ASSET_KEYS.UI_ICONS, item.iconFrame)
        .setScale(1)
        .setInteractive({ useHandCursor: true });
      icon.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.toggleInventoryDrawer());
      const txt = this.add
        .text(
          sx + 19,
          sy,
          '0',
          pixelTextStyle('hudValue', {
            fontSize: '19px',
            color: '#f4efe6',
          }),
        )
        .setOrigin(0, 0.5);
      this.satchelCountTexts[item.id] = txt;
      this.bottomHudObjects.push(slot, icon, txt);
    });

    // 5. Top-Center District Arrival Banner & Achievement Toast
    this.districtBanner = this.add.container(width / 2, 54).setAlpha(0);
    this.districtBanner.add(createPixelPanel(this, 0, 0, 350, 58, true, 0xffd166));
    this.districtTitle = this.add
      .text(
        0,
        -11,
        '',
        pixelTextStyle('heading', {
          fontSize: '18px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);
    this.districtSub = this.add
      .text(
        0,
        12,
        '',
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);
    this.districtBanner.add([this.districtTitle, this.districtSub]);

    // 6. Floating Interaction Prompt & Event Toast
    this.promptPill = this.add.container(width / 2, height - 134).setVisible(false);
    const pillFrame = createPixelPanel(this, 0, 0, 416, 36, false, 0xffd166);
    this.promptText = this.add
      .text(
        0,
        0,
        '',
        pixelTextStyle('hudTitle', {
          fontSize: '18px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);
    this.promptPill.add([pillFrame, this.promptText]);

    this.toastText = this.add
      .text(
        width / 2,
        116,
        '',
        pixelTextStyle('hudBody', {
          fontSize: '17px',
          color: PALETTE_CSS.CREAM,
          backgroundColor: '#101830',
          wordWrap: { width: 500 },
          align: 'center',
          padding: { x: 14, y: 7 },
        }),
      )
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(35);

    // 7. Modals & Drawers
    this.dialogueBox = new DialogueBox(this, audioManager);
    this.depotModal = new DepotModal(this, audioManager);
    this.buildInventoryDrawer(width, height);
    this.buildObjectivesDrawer(width, height);

    // 8. Responsive Virtual Mobile Controls
    this.mobileControls = new MobileControls({
      scene: this,
      width,
      height,
      onInteract: () => this.gameplay.triggerInteract(),
      onPause: () => this.gameplay.openPauseMenu(),
    });
    this.portrait = new PortraitControls(this, {
      interact: () => this.gameplay.triggerInteract(),
      pause: () => {
        if (this.isAnyModalOpen()) this.gameplay.events.emit(GAME_EVENTS.DIALOGUE_CLOSE);
        else this.gameplay.openPauseMenu();
      },
      cycle: () => this.gameplay.cycleTrackedMission(),
      bag: () => this.toggleInventoryDrawer(),
      layout: () => this.refreshDrawerState(),
    });
    this.padBtn.setLabel(this.mobileControls.isEnabledVisible() ? 'Pad:ON' : 'Pad');
    this.latestSnapshot = null;
    this.refreshDrawerState();

    // Sync events from GameplayScene
    const onStateSync = (snap: HudSnapshot) => this.applySnapshot(snap);
    const onPromptUpdate = (label: string) => {
      const anyModal = this.isAnyModalOpen();
      this.promptPill.setVisible(!anyModal && Boolean(label));
      if (label !== this.lastPrompt) {
        this.lastPrompt = label;
        this.promptText.setText(label);
      }
      this.mobileControls.setPromptActive(Boolean(label));
    };
    const onDistrictChanged = (dist: DistrictDefinition) => {
      this.districtTitle.setText(dist.name.toUpperCase()).setColor(dist.accentCss);
      this.districtSub.setText(dist.subtitle);
      this.tweens.killTweensOf(this.districtBanner);
      this.districtBanner.setAlpha(0);
      this.tweens.chain({
        targets: this.districtBanner,
        tweens: [
          { alpha: 1, duration: 260, ease: 'Sine.easeOut' },
          { alpha: 1, duration: 1700 },
          { alpha: 0, duration: 500, ease: 'Sine.easeIn' },
        ],
      });
    };
    const onToast = (message: string) => {
      this.toastText.setText(message);
      this.tweens.killTweensOf(this.toastText);
      this.toastText.setAlpha(0);
      this.tweens.chain({
        targets: this.toastText,
        tweens: [
          { alpha: 1, duration: 220 },
          { alpha: 1, duration: 2500 },
          { alpha: 0, duration: 520 },
        ],
      });
    };
    const onAchievement = (ach: AchievementDefinition) => {
      onToast(`Honour unlocked   ·   ${ach.title}`);
    };
    const onDialogueOpen = (payload: DialoguePayload) => {
      this.closeDrawers();
      this.dialogueBox.open({
        ...payload,
        onClose: () => {
          payload.onClose();
          this.refreshDrawerState();
        },
      });
      this.refreshDrawerState();
    };
    const onDialogueClose = (action?: string) => {
      if (this.inventoryDrawer.visible || this.objectivesDrawer.visible) {
        this.closeDrawers();
        return;
      }
      if (this.depotModal.isOpen()) {
        this.depotModal.close();
        this.refreshDrawerState();
        return;
      }
      if (!this.dialogueBox.isOpen()) return;
      if (action === 'advance') {
        this.dialogueBox.triggerPrimaryAction();
      } else {
        this.dialogueBox.close();
      }
      this.refreshDrawerState();
    };
    const onDepotOpen = (cfg: {
      inventory: InventoryManager;
      onChanged: () => void;
      onClose: () => void;
    }) => {
      this.closeDrawers();
      this.depotModal.open(cfg.inventory, cfg.onChanged, () => {
        cfg.onClose();
        this.refreshDrawerState();
      });
      this.refreshDrawerState();
    };
    const onToggleInv = () => this.toggleInventoryDrawer();
    const onToggleObj = () => this.toggleObjectivesDrawer();

    this.gameplay.events.on(GAME_EVENTS.STATE_SYNC, onStateSync);
    this.gameplay.events.on(GAME_EVENTS.PROMPT_UPDATE, onPromptUpdate);
    this.gameplay.events.on(GAME_EVENTS.DISTRICT_CHANGED, onDistrictChanged);
    this.gameplay.events.on(GAME_EVENTS.TOAST, onToast);
    this.gameplay.events.on(GAME_EVENTS.ACHIEVEMENT_UNLOCKED, onAchievement);
    this.gameplay.events.on(GAME_EVENTS.DIALOGUE_OPEN, onDialogueOpen);
    this.gameplay.events.on(GAME_EVENTS.DIALOGUE_CLOSE, onDialogueClose);
    this.gameplay.events.on(GAME_EVENTS.DEPOT_OPEN, onDepotOpen);
    this.gameplay.events.on(GAME_EVENTS.INVENTORY_TOGGLE, onToggleInv);
    this.gameplay.events.on(GAME_EVENTS.OBJECTIVES_TOGGLE, onToggleObj);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameplay.events.off(GAME_EVENTS.STATE_SYNC, onStateSync);
      this.gameplay.events.off(GAME_EVENTS.PROMPT_UPDATE, onPromptUpdate);
      this.gameplay.events.off(GAME_EVENTS.DISTRICT_CHANGED, onDistrictChanged);
      this.gameplay.events.off(GAME_EVENTS.TOAST, onToast);
      this.gameplay.events.off(GAME_EVENTS.ACHIEVEMENT_UNLOCKED, onAchievement);
      this.gameplay.events.off(GAME_EVENTS.DIALOGUE_OPEN, onDialogueOpen);
      this.gameplay.events.off(GAME_EVENTS.DIALOGUE_CLOSE, onDialogueClose);
      this.gameplay.events.off(GAME_EVENTS.DEPOT_OPEN, onDepotOpen);
      this.gameplay.events.off(GAME_EVENTS.INVENTORY_TOGGLE, onToggleInv);
      this.gameplay.events.off(GAME_EVENTS.OBJECTIVES_TOGGLE, onToggleObj);
    });

    const initial = this.gameplay.getHudSnapshot();
    this.applySnapshot(initial);
    onDistrictChanged(DISTRICTS[initial.currentDistrict]);
  }

  public update(): void {
    if (!this.gameplay || !this.mobileControls) return;
    const state = this.portrait.active ? this.portrait.getState() : this.mobileControls.getState();
    this.gameplay.setVirtualInput(state.moveX, state.moveY, state.sprint);
  }

  private buildInventoryDrawer(width: number, height: number): void {
    const { audioManager } = getAppServices();
    this.inventoryDrawer = this.add.container(width / 2, height / 2).setDepth(58).setVisible(false);
    const dim = this.add.rectangle(0, 0, width, height, 0x090e1a, 0.72).setInteractive();
    const panel = createPixelPanel(this, 0, 0, 560, 420, true, 0xffd166);
    const title = this.add
      .text(
        0,
        -172,
        'VOLUNTEER SATCHEL [I]',
        pixelTextStyle('heading', {
          fontSize: '20px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);
    this.inventoryWeightHeader = this.add
      .text(
        0,
        -142,
        'Weight: 0 / 6',
        pixelTextStyle('hudBody', {
          fontSize: '16px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    this.inventoryRowsContainer = this.add.container(0, 0);

    const closeBtn = new PixelButton({
      scene: this,
      x: 0,
      y: 168,
      width: 170,
      height: 36,
      label: 'Close [I]',
      primary: true,
      audioManager,
      onClick: () => this.closeDrawers(),
    });

    this.inventoryDrawer.add([
      dim,
      panel,
      title,
      this.inventoryWeightHeader,
      this.inventoryRowsContainer,
      closeBtn,
    ]);
  }

  private buildObjectivesDrawer(width: number, height: number): void {
    const { audioManager } = getAppServices();
    this.objectivesDrawer = this.add.container(width / 2, height / 2).setDepth(58).setVisible(false);
    const dim = this.add.rectangle(0, 0, width, height, 0x090e1a, 0.72).setInteractive();
    const panel = createPixelPanel(this, 0, 0, 620, 430, true, 0x8ec4db);
    const title = this.add
      .text(
        0,
        -176,
        'MISSION OBJECTIVES [O]',
        pixelTextStyle('heading', {
          fontSize: '20px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);
    const hint = this.add
      .text(
        0,
        -148,
        'Click Track on any active objective to aim your Compass toward it.',
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    this.objectivesListContainer = this.add.container(0, 0);

    const closeBtn = new PixelButton({
      scene: this,
      x: 0,
      y: 172,
      width: 170,
      height: 36,
      label: 'Close [O]',
      primary: true,
      audioManager,
      onClick: () => this.closeDrawers(),
    });

    this.objectivesDrawer.add([dim, panel, title, hint, this.objectivesListContainer, closeBtn]);
  }

  private toggleInventoryDrawer(): void {
    if (this.dialogueBox.isOpen() || this.depotModal.isOpen()) return;
    const next = !this.inventoryDrawer.visible;
    this.objectivesDrawer.setVisible(false);
    this.inventoryDrawer.setVisible(next);
    this.refreshDrawerState();
    if (next) this.refreshInventoryRows();
  }

  private toggleObjectivesDrawer(): void {
    if (this.dialogueBox.isOpen() || this.depotModal.isOpen()) return;
    const next = !this.objectivesDrawer.visible;
    this.inventoryDrawer.setVisible(false);
    this.objectivesDrawer.setVisible(next);
    this.refreshDrawerState();
    if (next) this.refreshObjectivesRows();
  }

  private closeDrawers(): void {
    this.inventoryDrawer.setVisible(false);
    this.objectivesDrawer.setVisible(false);
    this.refreshDrawerState();
  }

  private isAnyModalOpen(): boolean {
    return (
      this.dialogueBox.isOpen() ||
      this.depotModal.isOpen() ||
      this.inventoryDrawer.visible ||
      this.objectivesDrawer.visible
    );
  }

  private refreshDrawerState(): void {
    const anyOpen = this.isAnyModalOpen();
    this.gameplay.setModalOpen(anyOpen);
    this.padBtn.setVisible(!this.portrait.active);
    this.mobileControls.setTemporarilyHidden(anyOpen || this.portrait.active);
    this.bottomHudObjects.forEach((obj) => obj.setVisible(!anyOpen));
    this.compass.setVisible(!anyOpen && Boolean(this.latestSnapshot?.trackedObjective));
    if (this.latestSnapshot) this.portrait.render(this.latestSnapshot, anyOpen);
    if (anyOpen) this.promptPill.setVisible(false);
  }

  private refreshInventoryRows(): void {
    this.inventoryRowsContainer.removeAll(true);
    const snap = this.latestSnapshot ?? this.gameplay.getHudSnapshot();
    const { audioManager } = getAppServices();
    this.inventoryWeightHeader.setText(
      `Carried Weight: ${snap.satchelWeight} / ${snap.satchelMaxWeight} units`,
    );

    SUPPLY_LIST.forEach((item, idx) => {
      const y = -94 + idx * 54;
      const qty = snap.satchel[item.id] ?? 0;

      const rowBg = this.add.rectangle(0, y, 500, 46, 0x16203a, 0.92).setStrokeStyle(1, 0x2b3e66);
      const icon = this.add.sprite(-220, y, ASSET_KEYS.UI_ICONS, item.iconFrame).setScale(1);
      const name = this.add
        .text(
          -190,
          y - 10,
          `${item.name} (Wt ${item.weight})`,
          pixelTextStyle('hudTitle', {
            fontSize: '17px',
            color: '#f4efe6',
          }),
        )
        .setOrigin(0, 0.5);
      const desc = this.add
        .text(
          -190,
          y + 10,
          `Carried: ${qty}`,
          pixelTextStyle('hudBody', {
            fontSize: '14px',
            color: qty > 0 ? PALETTE_CSS.GOLD : PALETTE_CSS.MUTED,
          }),
        )
        .setOrigin(0, 0.5);

      this.inventoryRowsContainer.add([rowBg, icon, name, desc]);

      if (item.id === 'chai' && qty > 0) {
        const sipBtn = new PixelButton({
          scene: this,
          x: 118,
          y,
          width: 96,
          height: 28,
          label: 'Sip Chai',
          primary: true,
          fontSize: '13px',
          audioManager,
          onClick: () => {
            if (this.gameplay.drinkChaiFromSatchel()) {
              this.refreshInventoryRows();
            }
          },
        });
        this.inventoryRowsContainer.add(sipBtn);
      }

      if (qty > 0) {
        const dropBtn = new PixelButton({
          scene: this,
          x: 208,
          y,
          width: 68,
          height: 28,
          label: 'Drop 1',
          fontSize: '13px',
          audioManager,
          onClick: () => {
            if (this.gameplay.dropSupplyFromSatchel(item.id as SupplyType)) {
              this.refreshInventoryRows();
            }
          },
        });
        this.inventoryRowsContainer.add(dropBtn);
      }
    });
  }

  private refreshObjectivesRows(): void {
    this.objectivesListContainer.removeAll(true);
    const snap = this.latestSnapshot ?? this.gameplay.getHudSnapshot();
    const { audioManager } = getAppServices();

    snap.objectives.forEach((entry, idx) => {
      const y = -94 + idx * 66;
      const o = entry.def;
      const done = entry.completed;

      const bg = this.add
        .rectangle(0, y, 560, 56, done ? 0x152b28 : 0x16203a, 0.92)
        .setStrokeStyle(1, done ? 0x66d9a3 : 0x374863);
      const statusTag = done ? '[DONE]' : o.optional ? '[OPT]' : '[CORE]';
      const title = this.add
        .text(
          -264,
          y - 14,
          `${statusTag} ${o.title}`,
          pixelTextStyle('hudTitle', {
            fontSize: '16px',
            color: done ? PALETTE_CSS.MINT : PALETTE_CSS.GOLD,
          }),
        )
        .setOrigin(0, 0.5);
      const desc = this.add
        .text(
          -264,
          y + 10,
          o.description,
          pixelTextStyle('hudBody', {
            fontSize: '14px',
            color: '#dce6f5',
            wordWrap: { width: 416 },
          }),
        )
        .setOrigin(0, 0.5);

      this.objectivesListContainer.add([bg, title, desc]);

      if (!done) {
        const trackBtn = new PixelButton({
          scene: this,
          x: 222,
          y,
          width: 84,
          height: 28,
          label: snap.trackedObjective?.id === o.id ? 'Tracking' : 'Track',
          primary: snap.trackedObjective?.id !== o.id,
          fontSize: '13px',
          audioManager,
          onClick: () => {
            this.gameplay.setTrackedObjectiveId(o.id);
            this.closeDrawers();
          },
        });
        this.objectivesListContainer.add(trackBtn);
      }
    });
  }

  private drawBulletMarker(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    done: boolean,
    optional: boolean,
  ): void {
    g.clear();
    if (done) {
      g.fillStyle(0x66d9a3, 1);
      g.fillCircle(cx, cy, 4);
      g.lineStyle(1.5, 0x091022, 1);
      g.beginPath();
      g.moveTo(cx - 2.5, cy);
      g.lineTo(cx - 0.5, cy + 2);
      g.lineTo(cx + 2.8, cy - 2);
      g.strokePath();
    } else if (optional) {
      g.lineStyle(1.5, 0x8ec4db, 0.95);
      g.strokeCircle(cx, cy, 4);
    } else {
      g.fillStyle(0xffd166, 1);
      g.fillCircle(cx, cy, 3.5);
      g.lineStyle(1, 0xfff2bd, 0.85);
      g.strokeCircle(cx, cy, 4.5);
    }
  }

  private applySnapshot(snap: HudSnapshot): void {
    this.latestSnapshot = snap;
    this.portrait.render(snap, this.isAnyModalOpen());
    if (snap.warmthPercent !== this.lastWarmthPct) {
      this.lastWarmthPct = snap.warmthPercent;
      this.warmthPctText.setText(`${snap.warmthPercent}%`);
      const fillW = Math.max(2, Math.round((274 * snap.warmthPercent) / 100));
      this.warmthFill.width = fillW;
      this.warmthHighlight.width = fillW;
    }

    for (const id of DISTRICT_ORDER) {
      const pct = snap.districtWarmth[id] ?? 0;
      const tier = pct >= 100 ? 2 : pct > 0 ? 1 : 0;
      if (this.lastDistrictState[id] !== tier) {
        this.lastDistrictState[id] = tier;
        const color = tier === 2 ? 0xffd166 : tier === 1 ? 0xe68a2e : 0x1e2c4d;
        this.districtPips[id].setFillStyle(color, 1);
        this.districtPips[id].setStrokeStyle(1, tier === 2 ? 0xfff2bd : 0x8ec4db);
      }
    }

    const staminaW = Math.max(2, Math.round((124 * snap.stamina) / 100));
    const hasChai = snap.chaiBoostSec > 0;
    const staminaKey = `${staminaW}:${hasChai ? 1 : 0}`;
    if (staminaKey !== this.lastStaminaKey) {
      this.lastStaminaKey = staminaKey;
      this.staminaFill.width = staminaW;
      this.staminaFill.setFillStyle(hasChai ? 0xffb74d : 0x76c7ea, 1);
    }

    const chaiStr = hasChai ? `CHAI +${snap.chaiBoostSec}s` : '';
    if (chaiStr !== this.lastChaiText) {
      this.lastChaiText = chaiStr;
      this.chaiBadge.setText(chaiStr);
    }

    const weatherStr = `Weather: ${snap.weatherLabel}`;
    if (weatherStr !== this.lastWeatherText) {
      this.lastWeatherText = weatherStr;
      this.weatherText.setText(weatherStr);
    }

    const clockStr = formatClock(snap.remainingSec);
    const clockCol = snap.remainingSec <= 30 ? '#ff5f56' : PALETTE_CSS.CREAM;
    if (clockStr !== this.lastClockText) {
      this.lastClockText = clockStr;
      this.clockText.setText(clockStr);
    }
    if (clockCol !== this.lastClockColor) {
      this.lastClockColor = clockCol;
      this.clockText.setColor(clockCol);
    }

    if (snap.score !== this.lastRenderedScore) {
      this.lastRenderedScore = snap.score;
      this.scoreText.setText(`${snap.score} pts`);
      const coinX = Math.round(this.scoreText.x - this.scoreText.width - 12);
      const coinY = 30;
      this.scoreCoin.clear();
      this.scoreCoin.fillStyle(0xe68a2e, 1);
      this.scoreCoin.fillCircle(coinX, coinY, 6);
      this.scoreCoin.fillStyle(0xffd166, 1);
      this.scoreCoin.fillCircle(coinX, coinY - 0.5, 4.5);
      this.scoreCoin.fillStyle(0xfff2bd, 1);
      this.scoreCoin.fillRect(coinX - 1, coinY - 2, 2, 4);
    }

    const deliveryStr = `Required  ${snap.requiredCompleted}/${snap.totalRequired}    ·    Optional  ${snap.optionalCompleted}/${snap.totalOptional}`;
    if (deliveryStr !== this.lastDeliveryText) {
      this.lastDeliveryText = deliveryStr;
      this.deliveryText.setText(deliveryStr);
    }

    const checklistSig = `${snap.missionId}:${snap.trackedObjective?.id}:${snap.objectives.map((e) => (e.completed ? '1' : '0')).join('')}`;
    if (checklistSig !== this.lastChecklistSig) {
      this.lastChecklistSig = checklistSig;
      this.checklistTitle.setText(`M${snap.missionNumber}: ${snap.missionTitle.toUpperCase()}`);
      this.checklistRows.forEach((row, idx) => {
        const entry = snap.objectives[idx];
        row.active.setVisible(Boolean(entry && snap.trackedObjective?.id === entry.def.id));
        if (!entry) {
          row.bullet.clear();
          row.label.setVisible(false);
          return;
        }
        const ry = 188 + idx * 22;
        this.drawBulletMarker(row.bullet, 33, ry, entry.completed, entry.def.optional);
        row.label
          .setVisible(true)
          .setText(entry.def.title.replace(' (Optional)', '  ·  Opt'))
          .setColor(entry.completed ? PALETTE_CSS.MINT :
            snap.trackedObjective?.id === entry.def.id ? PALETTE_CSS.GOLD :
              entry.def.optional ? '#b8cde6' : '#f4efe6');
      });
    }

    const weightStr = `Wt ${snap.satchelWeight}/${snap.satchelMaxWeight}`;
    const weightCol =
      snap.satchelWeight >= snap.satchelMaxWeight ? PALETTE_CSS.AMBER : PALETTE_CSS.CREAM;
    if (weightStr !== this.lastWeightText) {
      this.lastWeightText = weightStr;
      this.weightText.setText(weightStr);
    }
    if (weightCol !== this.lastWeightColor) {
      this.lastWeightColor = weightCol;
      this.weightText.setColor(weightCol);
    }
    for (const item of SUPPLY_LIST) {
      const cnt = snap.satchel[item.id] ?? 0;
      if (this.lastSatchelCounts[item.id] !== cnt) {
        this.lastSatchelCounts[item.id] = cnt;
        this.satchelCountTexts[item.id].setText(String(cnt));
      }
    }

    this.compass.updateBearing(
      snap.playerX,
      snap.playerY,
      snap.targetX,
      snap.targetY,
      snap.targetName,
      snap.routeDistance,
    );
    if (this.isAnyModalOpen()) {
      this.compass.setVisible(false);
    }
  }
}
