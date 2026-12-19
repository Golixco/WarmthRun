import Phaser from 'phaser';
import { formatClock } from '../../utils/math';
import type { HudSnapshot } from '../scenes/GameplayScene';
import type { MobileControlState } from './MobileControls';

interface TouchActions {
  interact(): void;
  pause(): void;
  cycle(): void;
  bag(): void;
  layout(): void;
}

/** Larger touch targets in portrait, leaving the playfield unobstructed. */
export class PortraitControls {
  private readonly root = document.querySelector<HTMLElement>('#portrait-pad')!;
  private readonly media = window.matchMedia('(pointer: coarse) and (max-aspect-ratio: 2/3) and (min-height: 680px)');
  private readonly stick = this.root.querySelector<HTMLElement>('#touch-stick')!;
  private readonly knob = this.stick.querySelector('span')!;
  private readonly input: MobileControlState = { moveX: 0, moveY: 0, sprint: false };
  private pointer: number | null = null;
  private modal = false;

  constructor(scene: Phaser.Scene, actions: TouchActions) {
    const events = new AbortController();
    const options = { signal: events.signal };
    const reset = () => {
      this.releaseStick();
      this.input.sprint = false;
    };
    const hide = () => {
      this.root.hidden = true;
      reset();
    };
    const layout = () => {
      reset();
      this.root.hidden = !this.media.matches || scene.scene.isPaused();
      actions.layout();
    };
    this.root.hidden = !this.media.matches;
    this.media.addEventListener('change', layout, options);
    window.addEventListener('blur', reset, options);
    scene.events.on(Phaser.Scenes.Events.PAUSE, hide);
    scene.events.on(Phaser.Scenes.Events.RESUME, layout);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.PAUSE, hide);
      scene.events.off(Phaser.Scenes.Events.RESUME, layout);
      events.abort();
      hide();
    });

    const move = (event: PointerEvent) => {
      if (this.pointer !== event.pointerId) return;
      const rect = this.stick.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      const radius = rect.width * 0.3;
      const length = Math.max(radius, Math.hypot(dx, dy));
      this.input.moveX = dx / length;
      this.input.moveY = dy / length;
      this.knob.style.transform = 'translate(' + dx * radius / length + 'px,' + dy * radius / length + 'px)';
    };
    this.stick.addEventListener('pointerdown', e => {
      if (this.modal || this.pointer !== null) return;
      this.pointer = e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      move(e);
    }, options);
    this.stick.addEventListener('pointermove', move, options);
    this.stick.addEventListener('lostpointercapture', e => {
      if (this.pointer === e.pointerId) this.releaseStick();
    }, options);
    const run = this.root.querySelector<HTMLButtonElement>('#touch-run')!;
    run.addEventListener('pointerdown', e => {
      run.setPointerCapture(e.pointerId);
      this.input.sprint = true;
    }, options);
    run.addEventListener('lostpointercapture', () => { this.input.sprint = false; }, options);
    this.root.querySelector('#touch-act')!.addEventListener('click', actions.interact, options);
    this.root.querySelector('#touch-pause')!.addEventListener('click', actions.pause, options);
    this.root.querySelector('#touch-target')!.addEventListener('click', actions.cycle, options);
    this.root.querySelector('#touch-bag')!.addEventListener('click', actions.bag, options);
  }

  public get active(): boolean { return !this.root.hidden; }

  public getState(): MobileControlState { return this.input; }

  public render(snap: HudSnapshot, modal: boolean): void {
    if (!this.active) return;
    if (modal && !this.modal) {
      this.releaseStick();
      this.input.sprint = false;
    }
    this.modal = modal;
    const set = (id: string, value: string) => {
      const element = this.root.querySelector('#' + id)!;
      if (element.textContent !== value) element.textContent = value;
    };
    set('route-stats', formatClock(snap.remainingSec) + '   ·   ' + snap.warmthPercent + '% warmth   ·   ' + snap.score + ' pts');
    set('route-title', snap.trackedObjective?.title ?? snap.missionTitle);
    set('route-detail', snap.trackedObjective?.description ?? snap.weatherLabel);
    set('touch-hint', modal ? 'Use the panel above or tap Continue.' :
      snap.promptLabel.replace(/^\[E\] /, '') || 'Follow the amber trail');
    set('touch-act', modal ? 'Continue' : 'Interact');
    set('touch-pause', modal ? 'Close' : 'Pause');
    for (const id of ['touch-run', 'touch-bag', 'touch-target']) {
      this.root.querySelector<HTMLButtonElement>('#' + id)!.disabled = modal;
    }
  }

  private releaseStick(): void {
    this.input.moveX = this.input.moveY = 0;
    this.pointer = null;
    this.knob.style.transform = '';
  }
}
