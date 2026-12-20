import Phaser from 'phaser';
import { formatClock } from '../../utils/math';
import { getAppServices } from '../managers/ServiceLocator';
import type { HudSnapshot } from '../scenes/GameplayScene';
import type { MobileControlState } from './MobileControls';

interface TouchActions {
  interact(): void;
  pause(): void;
  track(id: string): void;
  bag(): void;
  goals(): void;
  relay(): void;
  layout(): void;
}

export class TouchHud {
  private readonly root = document.querySelector<HTMLElement>('#touch-hud')!;
  private readonly media = window.matchMedia('(pointer: coarse)');
  private readonly stick = this.root.querySelector<HTMLElement>('#touch-stick')!;
  private readonly labels = new Map<string, Element>();
  private readonly arrow = this.root.querySelector<SVGElement>('.bearing svg')!;
  private readonly act = this.root.querySelector<HTMLButtonElement>('#touch-act')!;
  private readonly relay = this.root.querySelector<HTMLButtonElement>('#touch-relay')!;
  private readonly target = this.root.querySelector<HTMLButtonElement>('#touch-target')!;
  private readonly objectives = this.root.querySelector<HTMLElement>('#touch-objectives')!;
  private readonly rows: HTMLButtonElement[];
  private readonly knob = this.stick.querySelector('span')!;
  private readonly input: MobileControlState = { moveX: 0, moveY: 0, sprint: false };
  private pointer: number | null = null;
  private modal = false;

  constructor(scene: Phaser.Scene, mission: HudSnapshot, actions: TouchActions) {
    for (const selector of ['touch-pause span', 'touch-act span', 'route-stats', 'route-title', 'touch-hint', 'touch-relay span']) {
      this.labels.set(selector, this.root.querySelector('#' + selector)!);
    }
    const events = new AbortController();
    const options = { signal: events.signal };
    const reset = () => {
      this.showObjectives(false);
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
    window.addEventListener('resize', reset, options);
    window.addEventListener('blur', reset, options);
    scene.events.on(Phaser.Scenes.Events.PAUSE, hide);
    scene.events.on(Phaser.Scenes.Events.RESUME, layout);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.PAUSE, hide);
      scene.events.off(Phaser.Scenes.Events.RESUME, layout);
      events.abort();
      hide();
      this.objectives.replaceChildren();
    });

    const move = (event: PointerEvent) => {
      if (this.pointer !== event.pointerId) return;
      const rect = this.stick.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const [dx, dy] = matchMedia('(orientation: portrait)').matches ? [y, -x] : [x, y];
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
    this.act.addEventListener('click', actions.interact, options);
    this.root.querySelector('#touch-pause')!.addEventListener('click', actions.pause, options);
    const card = this.root.querySelector<HTMLElement>('#touch-mission')!;
    card.querySelector('#touch-mission-title')!.textContent = `M${mission.missionNumber} · ${mission.missionTitle}`;
    this.rows = mission.objectives.map(({ def }) => {
      const row = document.createElement('button');
      row.textContent = def.title.replace(' (Optional)', '');
      if (def.optional) {
        const tag = document.createElement('small');
        tag.textContent = 'Optional';
        row.append(tag);
      }
      row.addEventListener('click', () => {
        actions.track(def.id);
        this.showObjectives(false);
        this.target.focus({ preventScroll: true });
      }, options);
      return row;
    });
    this.objectives.replaceChildren(...this.rows);
    this.target.addEventListener('click', () => this.showObjectives(this.objectives.inert), options);
    document.addEventListener('pointerdown', event => {
      if (!this.objectives.inert && !card.contains(event.target as Node)) this.showObjectives(false);
    }, { ...options, capture: true });
    this.relay.addEventListener('click', actions.relay, options);
    this.root.querySelector('#touch-goals')!.addEventListener('click', actions.goals, options);
    this.root.querySelector('#touch-bag')!.addEventListener('click', actions.bag, options);
  }

  public get active(): boolean { return !this.root.hidden; }

  private showObjectives(open: boolean): void {
    if (open === !this.objectives.inert) return;
    if (open) {
      this.root.classList.toggle('reduced-motion', getAppServices().saveManager.isReducedMotion());
    }
    this.target.setAttribute('aria-expanded', String(open));
    this.objectives.inert = !open;
  }

  public getState(): MobileControlState {
    return {
      ...this.input,
      sprint: this.input.sprint || Math.hypot(this.input.moveX, this.input.moveY) > 0.97,
    };
  }

  public render(snap: HudSnapshot, modal: boolean, dialogueAction: string): void {
    if (!this.active) return;
    if (modal && !this.modal) {
      this.showObjectives(false);
      this.releaseStick();
      this.input.sprint = false;
    }
    this.modal = modal;
    const set = (id: string, value: string) => {
      const element = this.labels.get(id)!;
      if (element.textContent !== value) element.textContent = value;
    };
    this.root.classList.toggle('modal', modal);
    this.root.classList.toggle('talking', Boolean(dialogueAction));
    set('touch-pause span', modal ? 'Close' : 'Pause');
    const prompt = snap.promptLabel.replace(/^\[E\] /, '');
    set('touch-act span', dialogueAction || prompt.split(' ')[0] || 'Interact');
    this.act.classList.toggle('ready', Boolean(prompt || dialogueAction));
    if (modal) return;
    this.stick.style.setProperty('--energy', snap.stamina + '%');
    const clock = formatClock(snap.remainingSec);
    set('route-stats', `${clock}  \u00b7  ${snap.warmthPercent}% warmth  \u00b7  ${snap.score} pts`);
    const distance = snap.routeDistance === undefined ? '' : '  ' + snap.routeDistance + 'm';
    set('route-title', (snap.targetName || snap.missionTitle) + distance + '   \u00b7   ' + snap.requiredCompleted + '/' + snap.totalRequired);
    const ended = !snap.trackedObjective;
    if (this.target.disabled !== ended) this.target.disabled = ended;
    if (ended) this.showObjectives(false);
    this.rows.forEach((row, index) => {
      const { def, completed } = snap.objectives[index];
      if (row.disabled !== completed) row.disabled = completed;
      const current = String(def.id === snap.trackedObjective?.id);
      if (row.getAttribute('aria-current') !== current) row.setAttribute('aria-current', current);
    });
    if (snap.targetX !== null && snap.targetY !== null) {
      const angle = Math.atan2(snap.targetY - snap.playerY, snap.targetX - snap.playerX);
      this.arrow.style.transform = 'rotate(' + (angle + Phaser.Math.PI_OVER_2) + 'rad)';
    }
    set('touch-hint', prompt || (snap.chaiBoostSec ? 'Speed boost  ' + snap.chaiBoostSec + 's' : ''));
    // Keep optional tasks in Goals until the player chooses one or starts its timer.
    this.relay.hidden = !snap.relay.active && !(snap.relay.target && snap.relay.target === snap.trackedObjective?.id);
    set('touch-relay span', snap.relay.label);
    const disabled = !snap.relay.target;
    if (this.relay.disabled !== disabled) this.relay.disabled = disabled;
  }

  private releaseStick(): void {
    this.input.moveX = this.input.moveY = 0;
    this.pointer = null;
    this.knob.style.transform = '';
  }
}
