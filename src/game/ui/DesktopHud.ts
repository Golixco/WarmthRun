import Phaser from 'phaser';
import { PALETTE_CSS } from '../../utils/constants';
import { formatClock } from '../../utils/math';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { getAppServices } from '../managers/ServiceLocator';
import type { GameplayScene, HudSnapshot } from '../scenes/GameplayScene';
import { createPixelPanel, PixelButton } from './PixelPanel';
import { fitLabel, pixelTextStyle } from './TextStyles';

/** The checklist and the minimap use the same tracked objective. */
export class DesktopHud extends Phaser.GameObjects.Container {
  private readonly target: Phaser.GameObjects.Text;
  private readonly distance: Phaser.GameObjects.Text;
  private readonly warmth: Phaser.GameObjects.Text;
  private readonly progress: Phaser.GameObjects.Text;
  private readonly clock: Phaser.GameObjects.Text;
  private readonly score: Phaser.GameObjects.Text;
  private readonly relay: Phaser.GameObjects.Text;
  private readonly stamina: Phaser.GameObjects.Rectangle;
  private readonly staminaTrack: Phaser.GameObjects.Rectangle;
  private readonly rows: Array<{
    hit: Phaser.GameObjects.Rectangle;
    marker: Phaser.GameObjects.Graphics;
    title: Phaser.GameObjects.Text;
    state?: 'done' | 'tracked' | 'open';
  }>;

  constructor(scene: Phaser.Scene, game: GameplayScene, mission: HudSnapshot) {
    super(scene, 0, 0);
    scene.add.existing(this);
    const { width } = scene.scale;
    const { audioManager } = getAppServices();
    const label = (x: number, y: number, size: number, color: string, right = false) => {
      const text = scene.add.text(x, y, '', pixelTextStyle('hudBody', {
        fontSize: size + 'px', color, fontStyle: 'bold',
      })).setOrigin(right ? 1 : 0, 0.5);
      this.add(text);
      return text;
    };

    this.add(createPixelPanel(scene, 162, 54, 292, 76, false, 0xe6b45c));
    this.target = label(32, 39, 19, PALETTE_CSS.GOLD);
    this.distance = label(292, 39, 17, PALETTE_CSS.CREAM, true);
    this.add(scene.add.sprite(39, 69, ASSET_KEYS.UI_ICONS, 4).setScale(0.8));
    this.warmth = label(55, 69, 15, '#f4efe6');
    this.progress = label(292, 69, 15, '#c5e2f7', true);
    this.add(scene.add.zone(162, 54, 292, 76).setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => game.cycleTrackedMission()));
    this.staminaTrack = scene.add.rectangle(162, 90, 280, 4, 0x0b1021);
    this.stamina = scene.add.rectangle(22, 90, 280, 4, 0x8ec4db).setOrigin(0, 0.5);
    this.add([this.staminaTrack, this.stamina]);

    const top = 102;
    const rowHeight = 26;
    const panelHeight = 46 + mission.objectives.length * rowHeight;
    this.add(createPixelPanel(scene, 162, top + panelHeight / 2, 292, panelHeight, false, 0xe6b45c));
    const heading = label(30, top + 20, 16, PALETTE_CSS.GOLD);
    heading.setText(`M${mission.missionNumber}: ${mission.missionTitle.toUpperCase()}`);
    fitLabel(heading, 228);
    label(294, top + 20, 14, PALETTE_CSS.FROST_BLUE, true).setText('[Q]')
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => game.cycleTrackedMission());

    this.rows = mission.objectives.map(({ def }, index) => {
      const y = top + 48 + index * rowHeight;
      const hit = scene.add.rectangle(162, y, 276, rowHeight - 2, 0x68422a, 0)
        .setInteractive({ useHandCursor: true })
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => game.setTrackedObjectiveId(def.id));
      const marker = scene.add.graphics().setPosition(36, y);
      this.add([hit, marker]);
      const title = scene.add.text(50, y, def.title.replace(' (Optional)', ''), pixelTextStyle('hudBody'))
        .setOrigin(0, 0.5);
      fitLabel(title, def.optional ? 208 : 244);
      this.add(title);
      if (def.optional) label(293, y, 13, PALETTE_CSS.FROST_BLUE, true).setText('Opt');
      return { hit, marker, title };
    });

    this.add(createPixelPanel(scene, width - 137, 54, 242, 76, false, 0x8ec4db));
    this.add(scene.add.sprite(width - 235, 37, ASSET_KEYS.UI_ICONS, 5));
    this.clock = label(width - 216, 37, 20, PALETTE_CSS.CREAM);
    this.score = label(width - 31, 37, 17, PALETTE_CSS.GOLD, true);
    const button = (x: number, title: string, action: () => void) => this.add(new PixelButton({
      scene, x: width - x, y: 69, width: 68, height: 28, label: title,
      fontSize: '14px', audioManager, onClick: action,
    }));
    button(211, 'Bag', () => game.toggleInventoryDrawer());
    button(137, 'Goals', () => game.toggleObjectivesDrawer());
    button(63, 'Pause', () => game.openPauseMenu());

    this.relay = scene.add.text(16, top + panelHeight + 10, '', pixelTextStyle('hudBody', {
      color: PALETTE_CSS.GOLD, fontSize: '16px', backgroundColor: '#101830',
      padding: { x: 12, y: 7 },
    }));
    this.add(this.relay);
  }

  public renderState(snap: HudSnapshot): void {
    this.target.setText(snap.targetName || 'Mission complete');
    this.distance.setText(snap.routeDistance === undefined ? '' : snap.routeDistance + ' m');
    this.warmth.setText(`${snap.warmthPercent}% warmth`);
    this.progress.setText(`Goals  ${snap.requiredCompleted}/${snap.totalRequired}`);
    this.rows.forEach((row, index) => {
      const { def, completed } = snap.objectives[index];
      const tracked = def.id === snap.trackedObjective?.id;
      const state = completed ? 'done' : tracked ? 'tracked' : 'open';
      if (row.state === state) return;
      row.state = state;
      row.hit.setFillStyle(0x68422a, tracked ? 0.68 : 0);
      row.marker.clear();
      if (completed) {
        row.hit.disableInteractive();
        row.title.setColor(PALETTE_CSS.MINT);
        row.marker.lineStyle(3, 0x66e4b3).lineBetween(-5, 0, -1, 4).lineBetween(-1, 4, 6, -5);
      } else if (tracked) {
        row.title.setColor(PALETTE_CSS.GOLD);
        row.marker.fillStyle(0xffd166).fillTriangle(-4, -6, 5, 0, -4, 6);
      } else {
        row.title.setColor(def.optional ? '#b8cde6' : '#f4efe6');
        row.marker.lineStyle(2, 0x8ec4db).strokeCircle(0, 0, 5);
      }
    });
    this.clock.setText(formatClock(snap.remainingSec));
    const color = snap.remainingSec <= 30 ? '#ff816b' : PALETTE_CSS.CREAM;
    if (this.clock.style.color !== color) this.clock.setColor(color);
    this.score.setText(snap.score + ' pts');
    const boost = snap.chaiBoostSec > 0;
    this.staminaTrack.setVisible(boost || snap.stamina < 100);
    this.stamina.setVisible(this.staminaTrack.visible).setFillStyle(boost ? 0xffb74d : 0x8ec4db);
    this.stamina.width = Math.round(snap.stamina * 2.8);
    const trackingRelay = snap.relay.target && snap.relay.target === snap.trackedObjective?.id;
    this.relay.setVisible(Boolean(snap.relay.active || trackingRelay));
    if (this.relay.visible) this.relay.setText(snap.relay.label);
  }
}
