import Phaser from 'phaser';
import { getAppServices } from './ServiceLocator';

export class SceneTransitionManager {
  private static isTransitioning = false;

  public static fadeIn(scene: Phaser.Scene, duration = 360): void {
    const reduced = getAppServices().saveManager.isReducedMotion();
    scene.cameras.main.fadeIn(reduced ? 40 : duration, 9, 14, 26);
  }

  public static transitionTo(
    scene: Phaser.Scene,
    targetKey: string,
    data?: object,
    duration = 320,
  ): void {
    if (this.isTransitioning) return;
    this.isTransitioning = true;

    const reduced = getAppServices().saveManager.isReducedMotion();
    if (reduced) {
      this.isTransitioning = false;
      scene.scene.start(targetKey, data);
      return;
    }

    const cam = scene.cameras.main;
    cam.fadeOut(duration, 9, 14, 26);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.isTransitioning = false;
      scene.scene.start(targetKey, data);
    });
  }

  public static resetLock(): void {
    this.isTransitioning = false;
  }
}
