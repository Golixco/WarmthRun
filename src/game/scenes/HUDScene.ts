import Phaser from 'phaser';
import { DISTRICTS } from '../data/districts';
import { SUPPLY_LIST } from '../data/supplies';
import type {
  AchievementDefinition,
  DistrictDefinition,
  SupplyType,
} from '../types';
import { GAME_EVENTS, PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { InventoryManager } from '../managers/InventoryManager';
import { getAppServices } from '../managers/ServiceLocator';
import { DesktopHud } from '../ui/DesktopHud';
import { DepotModal } from '../ui/DepotModal';
import { DialogueBox, type DialoguePayload } from '../ui/DialogueBox';
import { MobileControls } from '../ui/MobileControls';
import { Minimap } from '../ui/Minimap';
import { TouchHud } from '../ui/TouchHud';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle } from '../ui/TextStyles';
import type { GameplayScene, HudSnapshot } from './GameplayScene';

export class HUDScene extends Phaser.Scene {
  private gameplay!: GameplayScene;
  private latestSnapshot: HudSnapshot | null = null;

  private lastPrompt = '';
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
  private desktopHud!: DesktopHud;
  private goalsHint!: Phaser.GameObjects.Text;
  private minimap!: Minimap;
  private touchHud!: TouchHud;

  constructor() {
    super(SCENE_KEYS.HUD);
  }

  public create(): void {
    const { width, height } = this.scale;
    const { audioManager } = getAppServices();
    this.gameplay = this.scene.get<GameplayScene>(SCENE_KEYS.GAMEPLAY);
    this.lastPrompt = '';

    // Lightweight zero-FBO winter vignette behind all HUD panels
    this.add
      .image(width / 2, height / 2, ASSET_KEYS.VIGNETTE)
      .setDisplaySize(width, height)
      .setDepth(-5);

    const initial = this.gameplay.getHudSnapshot();
    this.desktopHud = new DesktopHud(this, this.gameplay, initial);

    // Top-Center District Arrival Banner & Achievement Toast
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

    // Floating Interaction Prompt & Event Toast
    this.promptPill = this.add.container(width / 2, height - 48).setVisible(false);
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

    // Modals & Drawers
    this.dialogueBox = new DialogueBox(this, audioManager);
    this.depotModal = new DepotModal(this, audioManager);
    this.buildInventoryDrawer(width, height);
    this.buildObjectivesDrawer(width, height);

    // Responsive Virtual Mobile Controls
    this.mobileControls = new MobileControls({
      scene: this,
      width,
      height,
      onInteract: () => this.gameplay.triggerInteract(),
      onPause: () => this.gameplay.openPauseMenu(),
    });
    this.minimap = new Minimap(this, this.gameplay.getMinimapLayers());
    this.touchHud = new TouchHud(this, initial, {
      interact: () => this.gameplay.triggerInteract(),
      pause: () => {
        if (this.isAnyModalOpen()) this.gameplay.events.emit(GAME_EVENTS.DIALOGUE_CLOSE);
        else this.gameplay.openPauseMenu();
      },
      track: id => this.gameplay.setTrackedObjectiveId(id),
      goals: () => this.toggleObjectivesDrawer(),
      relay: () => this.trackRelay(),
      bag: () => this.toggleInventoryDrawer(),
      layout: () => this.refreshDrawerState(),
    });
    this.latestSnapshot = null;
    this.refreshDrawerState();

    // Sync events from GameplayScene
    const onStateSync = (snap: HudSnapshot) => this.applySnapshot(snap);
    const onPromptUpdate = (label: string) => {
      if (this.touchHud.active) return;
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
      const snap = this.gameplay.getHudSnapshot();
      const delivery = snap.trackedObjective?.requirements ? snap.trackedObjective :
        snap.objectives.find(entry => !entry.completed && entry.def.requirements)?.def;
      this.depotModal.open(cfg.inventory, delivery, cfg.onChanged, () => {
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

    this.applySnapshot(initial);
    onDistrictChanged(DISTRICTS[initial.currentDistrict]);
  }

  public update(): void {
    if (!this.gameplay || !this.mobileControls) return;
    const state = this.touchHud.active ? this.touchHud.getState() : this.mobileControls.getState();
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
        'VOLUNTEER SATCHEL',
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
      label: 'Close',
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
        'MISSION OBJECTIVES',
        pixelTextStyle('heading', {
          fontSize: '20px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);
    this.goalsHint = this.add
      .text(
        0,
        -148,
        'Choose Track to show a route to your next stop.',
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
      label: 'Close',
      primary: true,
      audioManager,
      onClick: () => this.closeDrawers(),
    });

    this.objectivesDrawer.add([dim, panel, title, this.goalsHint, this.objectivesListContainer, closeBtn]);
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
    if (next) this.refreshObjectivesRows();
    this.refreshDrawerState();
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

  private trackRelay(): void {
    const id = this.latestSnapshot?.relay.target;
    if (id && !this.isAnyModalOpen()) this.gameplay.setTrackedObjectiveId(id);
  }

  private refreshDrawerState(): void {
    const anyOpen = this.isAnyModalOpen();
    this.gameplay.setModalOpen(anyOpen);
    const touch = this.touchHud.active;
    this.minimap.setLayout(anyOpen, this.mobileControls.isEnabledVisible() && !touch);
    this.desktopHud.setVisible(!touch && !anyOpen);
    this.inventoryDrawer.setScale(touch ? 1.53 : 1);
    this.objectivesDrawer.setScale(touch ? 1.5 : 1);
    this.depotModal.setScale(touch ? 1.38 : 1);
    this.dialogueBox.setScale(touch ? 1.25 : 1).setY(touch ? 440 : 602);
    this.districtBanner.setY(touch ? 155 : 54);
    if (touch) {
      for (const panel of [this.inventoryDrawer, this.objectivesDrawer, this.depotModal, this.dialogueBox]) {
        if (panel.visible) this.sharpenPanel(panel);
      }
    }
    this.toastText.setY(touch ? 225 : 116).setScale(touch ? 1.28 : 1);
    this.mobileControls.setTemporarilyHidden(anyOpen || this.touchHud.active);
    if (this.latestSnapshot) this.touchHud.render(this.latestSnapshot, anyOpen, this.dialogueBox.primaryLabel);
    if (anyOpen || touch) this.promptPill.setVisible(false);
  }

  // Fractional enlargement with nearest filtering makes some stems twice as thick.
  // Only allocate larger text textures when a touch panel is actually opened.
  private sharpenPanel(panel: Phaser.GameObjects.Container): void {
    for (const child of panel.list) {
      if (child instanceof Phaser.GameObjects.Container) this.sharpenPanel(child);
      if (child instanceof Phaser.GameObjects.Text && child.style.resolution === 1) {
        child.setResolution(2);
        child.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }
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
            fontSize: '20px',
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
            fontSize: '16px',
            color: qty > 0 ? PALETTE_CSS.GOLD : PALETTE_CSS.MUTED,
          }),
        )
        .setOrigin(0, 0.5);

      this.inventoryRowsContainer.add([rowBg, icon, name, desc]);

      if (item.id === 'chai' && qty > 0) {
        const sipBtn = new PixelButton({
          scene: this,
          x: 110,
          y,
          width: 92,
          height: 40,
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
          width: 78,
          height: 40,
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
    if (this.touchHud.active) this.sharpenPanel(this.inventoryRowsContainer);
  }

  private refreshObjectivesRows(): void {
    this.objectivesListContainer.removeAll(true);
    const snap = this.latestSnapshot ?? this.gameplay.getHudSnapshot();
    const { audioManager } = getAppServices();

    this.goalsHint.setText(snap.relay.target ? 'Ember relay  /  ' + snap.relay.label :
      snap.relay.won ? snap.relay.label : 'Choose Track to show a route to your next stop.');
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
          `${statusTag} ${o.title.replace(' (Optional)', '')}`,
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
          height: 40,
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

  public isPadEnabled(): boolean {
    return this.mobileControls.isEnabledVisible();
  }

  public togglePad(): void {
    this.mobileControls.setEnabledVisible(!this.isPadEnabled());
    this.refreshDrawerState();
  }

  private applySnapshot(snap: HudSnapshot): void {
    this.latestSnapshot = snap;
    this.minimap.render(snap);
    this.touchHud.render(snap, this.isAnyModalOpen(), this.dialogueBox.primaryLabel);
    if (!this.touchHud.active) this.desktopHud.renderState(snap);
  }
}
