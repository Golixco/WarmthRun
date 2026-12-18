import Phaser from 'phaser';
import { REGISTRY_KEYS, SCENE_KEYS } from '../../utils/constants';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  public create(): void {
    const { saveManager, audioManager } = getAppServices();
    audioManager.bindSoundManager(this.sound);
    SceneTransitionManager.resetLock();

    const save = saveManager.getData();
    this.registry.set(REGISTRY_KEYS.SAVE_DATA, save);
    this.registry.set(REGISTRY_KEYS.LAST_LOADOUT, save.lastLoadout);
    this.registry.set(REGISTRY_KEYS.AUDIO_SETTINGS, save.audioSettings);

    this.scene.start(SCENE_KEYS.PRELOAD);
  }
}
