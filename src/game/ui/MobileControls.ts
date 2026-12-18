import Phaser from 'phaser';
import { PALETTE_CSS } from '../../utils/constants';
import { pixelTextStyle } from './TextStyles';

export interface MobileControlState {
  moveX: number;
  moveY: number;
  sprint: boolean;
}

export class MobileControls extends Phaser.GameObjects.Container {
  private readonly stickX: number;
  private readonly stickY: number;
  private readonly stickRadius = 52;
  private readonly knob: Phaser.GameObjects.Arc;
  private readonly interactRing: Phaser.GameObjects.Arc;
  private readonly interactLabel: Phaser.GameObjects.Text;
  private readonly sprintRing: Phaser.GameObjects.Arc;

  private activeStickPointerId: number | null = null;
  private moveX = 0;
  private moveY = 0;
  private sprintHeld = false;
  private enabledVisible = false;

  constructor(params: {
    scene: Phaser.Scene;
    width: number;
    height: number;
    onInteract: () => void;
    onPause: () => void;
  }) {
    super(params.scene, 0, 0);
    const { scene, width, height, onInteract, onPause } = params;

    scene.input.addPointer(2);

    // Bottom-Left: Responsive Analog Virtual Joystick
    this.stickX = 114;
    this.stickY = height - 112;
    const baseRing = scene.add
      .circle(this.stickX, this.stickY, this.stickRadius, 0x0d1326, 0.55)
      .setStrokeStyle(2, 0x8ec4db, 0.8);
    const crossH = scene.add.rectangle(this.stickX, this.stickY, 44, 2, 0x8ec4db, 0.25);
    const crossV = scene.add.rectangle(this.stickX, this.stickY, 2, 44, 0x8ec4db, 0.25);
    this.knob = scene.add
      .circle(this.stickX, this.stickY, 22, 0xffd166, 0.82)
      .setStrokeStyle(2, 0xfff2bd, 0.95);

    const stickZone = scene.add
      .zone(this.stickX, this.stickY, 176, 176)
      .setInteractive({ useHandCursor: true });

    stickZone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.activeStickPointerId = pointer.id;
      this.updateStickFromPointer(pointer);
    });

    const onSceneMove = (pointer: Phaser.Input.Pointer) => {
      if (this.activeStickPointerId === pointer.id && pointer.isDown) {
        this.updateStickFromPointer(pointer);
      }
    };
    const onSceneUp = (pointer: Phaser.Input.Pointer) => {
      if (this.activeStickPointerId === pointer.id) {
        this.resetStick();
      }
    };

    scene.input.on(Phaser.Input.Events.POINTER_MOVE, onSceneMove);
    scene.input.on(Phaser.Input.Events.POINTER_UP, onSceneUp);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onSceneUp);

    // Bottom-Right: Interact & Sprint Buttons (zero overlap with Satchel Belt at center)
    const interactX = width - 92;
    const interactY = height - 102;
    this.interactRing = scene.add
      .circle(interactX, interactY, 40, 0xb85e16, 0.85)
      .setStrokeStyle(2.5, 0xffd166, 0.95)
      .setInteractive({ useHandCursor: true });
    this.interactLabel = scene.add
      .text(
        interactX,
        interactY,
        'ACT',
        pixelTextStyle('hudTitle', {
          fontSize: '18px',
          color: PALETTE_CSS.CREAM,
        }),
      )
      .setOrigin(0.5);

    this.interactRing.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.interactRing.setScale(0.92);
      onInteract();
    });
    this.interactRing.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      this.interactRing.setScale(1);
    });
    this.interactRing.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      this.interactRing.setScale(1);
    });

    const sprintX = width - 190;
    const sprintY = height - 76;
    this.sprintRing = scene.add
      .circle(sprintX, sprintY, 28, 0x162240, 0.82)
      .setStrokeStyle(2, 0x8ec4db, 0.9)
      .setInteractive({ useHandCursor: true });
    const sprintLabel = scene.add
      .text(
        sprintX,
        sprintY,
        'RUN',
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    this.sprintRing.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.sprintHeld = true;
      this.sprintRing.setFillStyle(0x2d4b7a, 0.95);
    });
    const releaseSprint = () => {
      this.sprintHeld = false;
      this.sprintRing.setFillStyle(0x162240, 0.82);
    };
    this.sprintRing.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, releaseSprint);
    this.sprintRing.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, releaseSprint);

    // Quick touch Pause button right above Interact for ergonomic one-thumb reach
    const touchPause = scene.add
      .circle(width - 42, height - 166, 20, 0x162240, 0.82)
      .setStrokeStyle(1.5, 0x8ec4db, 0.85)
      .setInteractive({ useHandCursor: true });
    const touchPauseLbl = scene.add
      .text(
        width - 42,
        height - 166,
        '||',
        pixelTextStyle('button', {
          fontSize: '16px',
          color: '#f4efe6',
        }),
      )
      .setOrigin(0.5);
    touchPause.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => onPause());

    this.add([
      baseRing,
      crossH,
      crossV,
      this.knob,
      stickZone,
      this.interactRing,
      this.interactLabel,
      this.sprintRing,
      sprintLabel,
      touchPause,
      touchPauseLbl,
    ]);

    this.setDepth(40);
    scene.add.existing(this);

    const isTouchCapable =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches);
    this.setEnabledVisible(isTouchCapable);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, onSceneMove);
      scene.input.off(Phaser.Input.Events.POINTER_UP, onSceneUp);
      scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, onSceneUp);
    });
  }

  public isEnabledVisible(): boolean {
    return this.enabledVisible;
  }

  public setEnabledVisible(visible: boolean): void {
    this.enabledVisible = visible;
    this.setVisible(visible);
    if (!visible) {
      this.resetStick();
      this.sprintHeld = false;
    }
  }

  public setTemporarilyHidden(hidden: boolean): void {
    this.setVisible(this.enabledVisible && !hidden);
    if (hidden) {
      this.resetStick();
      this.sprintHeld = false;
    }
  }

  public setPromptActive(hasTarget: boolean): void {
    this.interactRing.setFillStyle(hasTarget ? 0xe68a2e : 0x1e2c50, 0.9);
    this.interactRing.setStrokeStyle(2.5, hasTarget ? 0xfff2bd : 0x8ec4db, 0.95);
    this.interactLabel.setText(hasTarget ? 'USE' : 'ACT');
  }

  public getState(): MobileControlState {
    return {
      moveX: this.moveX,
      moveY: this.moveY,
      sprint: this.sprintHeld,
    };
  }

  private updateStickFromPointer(pointer: Phaser.Input.Pointer): void {
    const dx = pointer.x - this.stickX;
    const dy = pointer.y - this.stickY;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      this.moveX = 0;
      this.moveY = 0;
      this.knob.setPosition(this.stickX, this.stickY);
      return;
    }
    const clamped = Math.min(this.stickRadius, dist);
    const nx = dx / dist;
    const ny = dy / dist;
    this.moveX = nx * (clamped / this.stickRadius);
    this.moveY = ny * (clamped / this.stickRadius);
    this.knob.setPosition(this.stickX + nx * clamped, this.stickY + ny * clamped);
  }

  private resetStick(): void {
    this.activeStickPointerId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.knob.setPosition(this.stickX, this.stickY);
  }
}
