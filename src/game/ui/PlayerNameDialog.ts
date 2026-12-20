import Phaser from 'phaser';
import { validateNickname } from '../../../shared/players';
import { getAppServices } from '../managers/ServiceLocator';
import { REGISTRY_KEYS, SCENE_KEYS } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';

/** Native controls provide a soft keyboard, paste, selection and screen-reader labels. */
export function presentPlayerName(scene: Phaser.Scene): void {
  const { saveManager, audioManager, leaderboardService } = getAppServices();
  const dialog = document.querySelector<HTMLDialogElement>('#player-dialog')!;
  if (dialog.open) return;
  const form = dialog.querySelector('form')!;
  const input = form.querySelector('input')!;
  const error = form.querySelector<HTMLElement>('#player-error')!;
  const cancel = form.querySelector<HTMLButtonElement>('#player-cancel')!;
  const changing = saveManager.hasConfirmedPlayer();
  const events = new AbortController();
  const options = { signal: events.signal };
  const keyboard = scene.input.keyboard;
  const keyboardEnabled = keyboard?.enabled;
  if (keyboard) keyboard.enabled = false;
  scene.input.enabled = false;
  input.value = saveManager.getData().volunteerName;
  input.removeAttribute('aria-invalid');
  error.textContent = '';
  cancel.hidden = !changing;
  form.querySelector('h1')!.textContent = changing ? 'Switch player' : 'Warmth Run';
  form.querySelector('#player-submit')!.textContent = changing ? 'Switch player' : 'Enter city  ›';
  form.querySelector('#player-note')!.textContent = leaderboardService.isAwsEnabled()
    ? 'Use a nickname. Your best score appears publicly. Matching names share one spot.'
    : 'Use 2–18 characters. Your progress and best score stay on this device.';

  const close = () => {
    events.abort();
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, close);
    dialog.close();
    scene.input.enabled = true;
    if (keyboard) keyboard.enabled = keyboardEnabled ?? true;
  };
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (changing) close();
  }, options);
  cancel.addEventListener('click', close, options);
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  }, options);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = validateNickname(input.value);
    if (!name.ok) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = name.error;
      input.focus();
      return;
    }
    if (!changing && matchMedia('(pointer: coarse)').matches) void enterLandscape();
    saveManager.selectPlayer(name.value);
    const profile = saveManager.getData();
    scene.registry.set(REGISTRY_KEYS.SAVE_DATA, profile);
    scene.registry.set(REGISTRY_KEYS.LAST_LOADOUT, profile.lastLoadout);
    scene.registry.set(REGISTRY_KEYS.LAST_RESULT, profile.lastShiftResult);
    scene.registry.set(REGISTRY_KEYS.AUDIO_SETTINGS, profile.audioSettings);
    audioManager.restorePreferences();
    audioManager.playSfx(ASSET_KEYS.SFX_UI_CLICK, 0.7);
    close();
    // Recreate menu actions against this player's unlocks, never the previous owner's save.
    if (scene.scene.key === SCENE_KEYS.MAIN_MENU) scene.scene.restart();
    else scene.scene.start(SCENE_KEYS.MAIN_MENU);
  }, options);
  dialog.showModal();
  input.focus({ preventScroll: true });
  input.select();
}

// Keep the keyboard upright for name entry. Unsupported browsers use CSS rotation.
async function enterLandscape(): Promise<void> {
  try {
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
    const orientation = screen.orientation as ScreenOrientation & { lock?(mode: 'landscape'): Promise<void> };
    await orientation?.lock?.('landscape');
  } catch {
    // Embedded browsers can deny both requests.
  }
}
