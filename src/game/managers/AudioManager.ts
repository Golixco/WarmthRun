import Phaser from 'phaser';
import type { AudioSettings } from '../types';
import { clamp } from '../../utils/math';
import { ASSET_KEYS } from './AssetManifest';
import { createDefaultAudioSettings, SaveManager } from './SaveManager';

type VolumeCapableSound = Phaser.Sound.BaseSound & {
  setVolume?: (value: number) => unknown;
  volume?: number;
};

interface MusicStem {
  key: string;
  sound: VolumeCapableSound;
  targetGain: number;
}

export class AudioManager {
  private settings: AudioSettings;
  private readonly saveManager: SaveManager;
  private soundManager: Phaser.Sound.BaseSoundManager | null = null;
  private stems: MusicStem[] = [];
  private townTheme: VolumeCapableSound | null = null;
  private windLoop: VolumeCapableSound | null = null;
  private warmthRatio = 0;
  private activeMode: 'menu' | 'gameplay' = 'menu';
  private musicStarted = false;
  private stepIndex = 0;

  constructor(saveManager: SaveManager) {
    this.saveManager = saveManager;
    this.settings = saveManager.getData().audioSettings ?? createDefaultAudioSettings();
  }

  public bindSoundManager(soundManager: Phaser.Sound.BaseSoundManager): void {
    this.soundManager = soundManager;
    this.applyGlobalSettings();
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public restorePreferences(): void {
    this.settings = this.saveManager.getData().audioSettings;
    this.applyGlobalSettings();
    this.applyStemVolumes();
  }

  public setMasterVolume(value: number): void {
    this.settings.masterVolume = clamp(value, 0, 1);
    this.persistAndApply();
  }

  public setMusicVolume(value: number): void {
    this.settings.musicVolume = clamp(value, 0, 1);
    this.persistAndApply();
  }

  public setSfxVolume(value: number): void {
    this.settings.sfxVolume = clamp(value, 0, 1);
    this.persistAndApply();
  }

  public toggleMute(): boolean {
    this.settings.muted = !this.settings.muted;
    this.persistAndApply();
    return this.settings.muted;
  }

  public startMenuAmbience(): void {
    this.activeMode = 'menu';
    this.ensureAudioInitialized();
    this.applyStemVolumes();
  }

  public startAdaptiveMusic(): void {
    this.activeMode = 'gameplay';
    this.ensureAudioInitialized();
    this.setWarmthMix(this.warmthRatio);
  }

  private ensureAudioInitialized(): void {
    if (!this.soundManager) return;
    if (!this.soundManager.game.cache.audio.exists(ASSET_KEYS.MUSIC_WIND)) return;

    const existing = this.soundManager.get(ASSET_KEYS.MUSIC_WIND);
    if (!existing || this.stems.length !== 4) {
      const keys = [
        ASSET_KEYS.MUSIC_WIND,
        ASSET_KEYS.MUSIC_PULSE,
        ASSET_KEYS.MUSIC_STRINGS,
        ASSET_KEYS.MUSIC_MELODY,
      ];
      this.stems = keys.map((key) => {
        const reused = this.soundManager!.get(key) as VolumeCapableSound | null;
        const sound =
          reused ??
          (this.soundManager!.add(key, { loop: true, volume: 0 }) as VolumeCapableSound);
        return { key, sound, targetGain: 0 };
      });
    }

    if (!this.windLoop && this.soundManager.game.cache.audio.exists(ASSET_KEYS.MUSIC_WIND_AMBIENT)) {
      this.windLoop =
        (this.soundManager.get(ASSET_KEYS.MUSIC_WIND_AMBIENT) as VolumeCapableSound | null) ??
        (this.soundManager.add(ASSET_KEYS.MUSIC_WIND_AMBIENT, {
          loop: true,
          volume: 0,
        }) as VolumeCapableSound);
    }

    if (!this.townTheme && this.soundManager.game.cache.audio.exists(ASSET_KEYS.MUSIC_TOWN_THEME)) {
      this.townTheme =
        (this.soundManager.get(ASSET_KEYS.MUSIC_TOWN_THEME) as VolumeCapableSound | null) ??
        (this.soundManager.add(ASSET_KEYS.MUSIC_TOWN_THEME, {
          loop: true,
          volume: 0,
        }) as VolumeCapableSound);
    }

    if (this.soundManager.locked) {
      this.soundManager.once(Phaser.Sound.Events.UNLOCKED, () => {
        this.playAllTracksAligned();
      });
    } else {
      this.playAllTracksAligned();
    }
  }

  private playAllTracksAligned(): void {
    if (!this.musicStarted) {
      this.musicStarted = true;
    }
    for (const stem of this.stems) {
      if (!stem.sound.isPlaying) {
        stem.sound.play({ loop: true, volume: 0 });
      }
    }
    if (this.windLoop && !this.windLoop.isPlaying) {
      this.windLoop.play({ loop: true, volume: 0 });
    }
    if (this.townTheme && !this.townTheme.isPlaying) {
      this.townTheme.play({ loop: true, volume: 0 });
    }
    this.applyStemVolumes();
  }

  public setWarmthMix(warmthRatio: number): void {
    this.warmthRatio = clamp(warmthRatio, 0, 1);
    const gains = AudioManager.computeStemGains(this.warmthRatio);
    this.stems.forEach((stem, idx) => {
      stem.targetGain = gains[idx] ?? 0;
    });
    this.applyStemVolumes();
  }

  public static computeStemGains(warmthRatio: number): [number, number, number, number] {
    const r = clamp(warmthRatio, 0, 1);
    const windGain = 0.56 - r * 0.28;
    const pulseGain = clamp((r - 0.08) / 0.26, 0, 1) * 0.46;
    const stringsGain = clamp((r - 0.34) / 0.28, 0, 1) * 0.44;
    const melodyGain = clamp((r - 0.64) / 0.3, 0, 1) * 0.52;
    return [windGain, pulseGain, stringsGain, melodyGain];
  }

  public playFootstep(): void {
    const keys = [
      ASSET_KEYS.SFX_STEP_0,
      ASSET_KEYS.SFX_STEP_1,
      ASSET_KEYS.SFX_STEP_2,
      ASSET_KEYS.SFX_STEP_3,
    ];
    this.stepIndex = (this.stepIndex + 1) % keys.length;
    this.playSfx(keys[this.stepIndex], 0.28);
  }

  public playSfx(key: string, volumeScale = 1): void {
    if (!this.soundManager || this.settings.muted) return;
    if (!this.soundManager.game.cache.audio.exists(key)) return;
    const vol = clamp(this.settings.sfxVolume * volumeScale, 0, 1);
    if (vol <= 0.001) return;
    this.soundManager.play(key, { volume: vol });
  }

  private persistAndApply(): void {
    this.saveManager.update({ audioSettings: { ...this.settings } });
    this.applyGlobalSettings();
    this.applyStemVolumes();
  }

  private applyGlobalSettings(): void {
    if (!this.soundManager) return;
    this.soundManager.mute = this.settings.muted;
    this.soundManager.volume = this.settings.masterVolume;
  }

  private applyStemVolumes(): void {
    const musicScale = this.settings.muted ? 0 : this.settings.musicVolume;
    const isMenu = this.activeMode === 'menu';

    for (const stem of this.stems) {
      const modeGain = isMenu ? 0 : stem.targetGain;
      const effective = clamp(modeGain * musicScale, 0, 1);
      stem.sound.setVolume?.(effective);
    }

    if (this.windLoop) {
      const windLevel = isMenu ? 0.14 : (0.24 - this.warmthRatio * 0.16);
      this.windLoop.setVolume?.(clamp(windLevel * musicScale, 0, 1));
    }

    if (this.townTheme) {
      const themeLevel = isMenu ? 0.34 : 0;
      this.townTheme.setVolume?.(clamp(themeLevel * musicScale, 0, 1));
    }
  }
}
