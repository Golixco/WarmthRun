import { createDefaultStarterLoadout } from '../data/supplies';
import { getCampaignMissionById } from '../data/missions';
import type {
  AchievementId,
  AudioSettings,
  CampaignResumeState,
  SaveData,
  SatchelLoadout,
  ShiftResult,
} from '../types';
import { STORAGE_KEYS } from '../../utils/constants';
import { clamp } from '../../utils/math';
import { playerKey, validateNickname } from '../../../shared/players';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const SAVE_VERSION = 2;

export function createDefaultAudioSettings(): AudioSettings {
  return {
    masterVolume: 0.85,
    musicVolume: 0.72,
    sfxVolume: 0.8,
    muted: false,
  };
}

function sanitizeLoadout(raw?: Partial<SatchelLoadout> | null): SatchelLoadout {
  const defaults = createDefaultStarterLoadout();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    blanket: Math.max(0, Math.min(6, Math.floor(Number(raw.blanket ?? defaults.blanket) || 0))),
    khichdi: Math.max(0, Math.min(6, Math.floor(Number(raw.khichdi ?? defaults.khichdi) || 0))),
    chai: Math.max(0, Math.min(6, Math.floor(Number(raw.chai ?? defaults.chai) || 0))),
    warmer: Math.max(0, Math.min(6, Math.floor(Number(raw.warmer ?? defaults.warmer) || 0))),
    emergency_kit: Math.max(
      0,
      Math.min(6, Math.floor(Number(raw.emergency_kit ?? defaults.emergency_kit) || 0)),
    ),
  };
}

function detectSystemReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function createDefaultSaveData(): SaveData {
  return {
    version: SAVE_VERSION,
    introSeen: false,
    volunteerName: '',
    reducedMotion: detectSystemReducedMotion(),
    bestScore: 0,
    bestWarmthPercent: 0,
    shiftsCompleted: 0,
    totalDeliveriesLifetime: 0,
    unlockedMissionIds: ['mission_1_first_light'],
    completedMissionIds: [],
    completedObjectiveIds: [],
    missionBestScores: {},
    unlockedAchievements: [],
    audioSettings: createDefaultAudioSettings(),
    lastLoadout: createDefaultStarterLoadout(),
    activeCampaign: null,
    lastShiftResult: null,
  };
}

export class SaveManager {
  private readonly storage: StorageLike | null;
  private cached: SaveData;
  private confirmed = false;

  constructor(
    storage: StorageLike | null = typeof window !== 'undefined' ? window.localStorage : null,
  ) {
    this.storage = storage;
    this.cached = this.load();
  }

  public hasConfirmedPlayer(): boolean {
    return this.confirmed;
  }

  /** A different guest on the same device must never take over the previous run. */
  public selectPlayer(raw: string): boolean {
    const name = validateNickname(raw);
    if (!name.ok) return false;
    const key = playerKey(name.value);
    const previous = this.cached;
    if (previous.volunteerName && playerKey(previous.volunteerName) !== key) {
      this.persist();
      const existing = this.load(this.profileKey(key));
      this.cached = playerKey(existing.volunteerName) === key ? existing : {
        ...createDefaultSaveData(),
        audioSettings: { ...previous.audioSettings },
        reducedMotion: previous.reducedMotion,
      };
    }
    this.cached.volunteerName = name.value;
    this.confirmed = true;
    this.persist();
    return true;
  }

  private profileKey(name: string): string {
    return STORAGE_KEYS.SAVE_V1 + ':' + playerKey(name);
  }

  public getData(): SaveData {
    return {
      ...this.cached,
      unlockedMissionIds: [...this.cached.unlockedMissionIds],
      completedMissionIds: [...this.cached.completedMissionIds],
      completedObjectiveIds: [...this.cached.completedObjectiveIds],
      missionBestScores: { ...this.cached.missionBestScores },
      unlockedAchievements: [...this.cached.unlockedAchievements],
      audioSettings: { ...this.cached.audioSettings },
      lastLoadout: { ...this.cached.lastLoadout },
      activeCampaign: this.cached.activeCampaign
        ? {
            ...this.cached.activeCampaign,
            loadout: { ...this.cached.activeCampaign.loadout },
            completedObjectiveIds: [...this.cached.activeCampaign.completedObjectiveIds],
            collectedPickupIds: [...this.cached.activeCampaign.collectedPickupIds],
            litBeaconIds: [...this.cached.activeCampaign.litBeaconIds],
          }
        : null,
      lastShiftResult: this.cached.lastShiftResult ? { ...this.cached.lastShiftResult } : null,
    };
  }

  public hasSavedCampaign(): boolean {
    return (
      this.cached.activeCampaign !== null ||
      this.cached.completedMissionIds.length > 0 ||
      this.cached.unlockedMissionIds.length > 1
    );
  }

  public load(storageKey: string = STORAGE_KEYS.SAVE_V1): SaveData {
    const defaults = createDefaultSaveData();
    if (!this.storage) return defaults;
    try {
      const raw = this.storage.getItem(storageKey);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (!parsed || typeof parsed !== 'object') return defaults;

      const audio = parsed.audioSettings;
      const validMissionIds = new Set([
        'mission_1_first_light',
        'mission_2_fogline',
        'mission_3_last_shelter',
      ]);

      const unlocked = Array.isArray(parsed.unlockedMissionIds)
        ? parsed.unlockedMissionIds.filter((id) => typeof id === 'string' && validMissionIds.has(id))
        : defaults.unlockedMissionIds;
      if (!unlocked.includes('mission_1_first_light')) unlocked.unshift('mission_1_first_light');

      const completedMissions = Array.isArray(parsed.completedMissionIds)
        ? parsed.completedMissionIds.filter((id) => typeof id === 'string' && validMissionIds.has(id))
        : [];

      const completedObjs = Array.isArray(parsed.completedObjectiveIds)
        ? parsed.completedObjectiveIds.filter((id) => typeof id === 'string')
        : [];

      const achievements = Array.isArray(parsed.unlockedAchievements)
        ? (parsed.unlockedAchievements.filter((id) => typeof id === 'string') as AchievementId[])
        : [];

      const activeCampaign = this.sanitizeResumeState(parsed.activeCampaign);
      const name = validateNickname(parsed.volunteerName);
      // Before name entry existed, all new saves were assigned Aarav automatically.
      const legacy = !('namedProfile' in parsed);
      if (legacy && activeCampaign) activeCampaign.activeRunId = null;

      return {
        version: SAVE_VERSION,
        introSeen: Boolean(parsed.introSeen),
        volunteerName: name.ok && !(legacy && name.value === 'Aarav') ? name.value : '',
        reducedMotion:
          typeof parsed.reducedMotion === 'boolean'
            ? parsed.reducedMotion
            : defaults.reducedMotion,
        bestScore: Math.max(0, Number(parsed.bestScore) || 0),
        bestWarmthPercent: clamp(Number(parsed.bestWarmthPercent) || 0, 0, 100),
        shiftsCompleted: Math.max(0, Number(parsed.shiftsCompleted) || 0),
        totalDeliveriesLifetime: Math.max(0, Number(parsed.totalDeliveriesLifetime) || 0),
        unlockedMissionIds: [...new Set(unlocked)],
        completedMissionIds: [...new Set(completedMissions)],
        completedObjectiveIds: [...new Set(completedObjs)],
        missionBestScores:
          parsed.missionBestScores && typeof parsed.missionBestScores === 'object'
            ? { ...parsed.missionBestScores }
            : {},
        unlockedAchievements: [...new Set(achievements)],
        audioSettings: {
          masterVolume: clamp(Number(audio?.masterVolume ?? defaults.audioSettings.masterVolume), 0, 1),
          musicVolume: clamp(Number(audio?.musicVolume ?? defaults.audioSettings.musicVolume), 0, 1),
          sfxVolume: clamp(Number(audio?.sfxVolume ?? defaults.audioSettings.sfxVolume), 0, 1),
          muted: Boolean(audio?.muted),
        },
        lastLoadout: sanitizeLoadout(parsed.lastLoadout),
        activeCampaign,
        lastShiftResult: parsed.lastShiftResult ?? null,
      };
    } catch {
      return defaults;
    }
  }

  private sanitizeResumeState(raw: unknown): CampaignResumeState | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Partial<CampaignResumeState>;
    if (typeof obj.missionId !== 'string') return null;
    const mission = getCampaignMissionById(obj.missionId);
    if (mission.id !== obj.missionId) return null;

    const remaining = Number(obj.remainingSec);
    if (!Number.isFinite(remaining) || remaining <= 1) return null;

    return {
      missionId: obj.missionId,
      activeRunId: typeof obj.activeRunId === 'string' ? obj.activeRunId : null,
      playerX: Number.isFinite(obj.playerX) ? obj.playerX : undefined,
      playerY: Number.isFinite(obj.playerY) ? obj.playerY : undefined,
      optionalBonusScore: Math.max(0, Number(obj.optionalBonusScore) || 0),
      relayDeadline: Number.isFinite(obj.relayDeadline) ? obj.relayDeadline : undefined,
      relayWon: obj.relayWon === true,
      elapsedSec: Math.max(0, Number(obj.elapsedSec) || 0),
      remainingSec: clamp(remaining, 1, mission.timeLimitSec + 120),
      score: Math.max(0, Number(obj.score) || 0),
      streak: Math.max(0, Number(obj.streak) || 0),
      bestStreak: Math.max(0, Number(obj.bestStreak) || 0),
      distanceWalkedPx: Math.max(0, Number(obj.distanceWalkedPx) || 0),
      loadout: sanitizeLoadout(obj.loadout),
      completedObjectiveIds: Array.isArray(obj.completedObjectiveIds)
        ? obj.completedObjectiveIds.filter((s): s is string => typeof s === 'string')
        : [],
      collectedPickupIds: Array.isArray(obj.collectedPickupIds)
        ? obj.collectedPickupIds.filter((s): s is string => typeof s === 'string')
        : [],
      litBeaconIds: Array.isArray(obj.litBeaconIds)
        ? obj.litBeaconIds.filter((s): s is string => typeof s === 'string')
        : [],
    };
  }

  public update(patch: Partial<SaveData>): SaveData {
    this.cached = {
      ...this.cached,
      ...patch,
      unlockedMissionIds: patch.unlockedMissionIds
        ? [...new Set(patch.unlockedMissionIds)]
        : this.cached.unlockedMissionIds,
      completedMissionIds: patch.completedMissionIds
        ? [...new Set(patch.completedMissionIds)]
        : this.cached.completedMissionIds,
      completedObjectiveIds: patch.completedObjectiveIds
        ? [...new Set(patch.completedObjectiveIds)]
        : this.cached.completedObjectiveIds,
      unlockedAchievements: patch.unlockedAchievements
        ? [...new Set(patch.unlockedAchievements)]
        : this.cached.unlockedAchievements,
      audioSettings: patch.audioSettings ? { ...patch.audioSettings } : this.cached.audioSettings,
      lastLoadout: patch.lastLoadout ? sanitizeLoadout(patch.lastLoadout) : this.cached.lastLoadout,
    };
    this.persist();
    return this.getData();
  }

  public saveCampaignCheckpoint(checkpoint: CampaignResumeState | null): SaveData {
    this.cached.activeCampaign = checkpoint
      ? {
          ...checkpoint,
          loadout: { ...checkpoint.loadout },
          completedObjectiveIds: [...checkpoint.completedObjectiveIds],
          collectedPickupIds: [...checkpoint.collectedPickupIds],
          litBeaconIds: [...checkpoint.litBeaconIds],
        }
      : null;
    this.persist();
    return this.getData();
  }

  public unlockAchievement(id: AchievementId): boolean {
    if (this.cached.unlockedAchievements.includes(id)) return false;
    this.cached.unlockedAchievements.push(id);
    this.persist();
    return true;
  }

  public recordShiftResult(
    result: ShiftResult,
    completedObjIds: string[] = [],
    nextUnlockedMissionId: string | null = null,
  ): SaveData {
    const succeeded = result.outcome === 'mission_complete' || result.outcome === 'campaign_complete';
    const nextUnlocked = new Set(this.cached.unlockedMissionIds);
    const completedMissions = new Set(this.cached.completedMissionIds);
    const completedObjectives = new Set([...this.cached.completedObjectiveIds, ...completedObjIds]);
    const unlockedAchievements = new Set<AchievementId>([
      ...this.cached.unlockedAchievements,
      ...result.newlyUnlockedAchievements,
    ]);

    if (succeeded) {
      completedMissions.add(result.missionId);
      if (nextUnlockedMissionId) {
        nextUnlocked.add(nextUnlockedMissionId);
      }
    }
    // A finished run, including a timeout, can no longer accept another submission.
    this.cached.activeCampaign = null;

    const prevMissionBest = this.cached.missionBestScores[result.missionId] ?? 0;

    this.cached = {
      ...this.cached,
      bestScore: Math.max(this.cached.bestScore, result.score),
      bestWarmthPercent: Math.max(this.cached.bestWarmthPercent, result.warmthPercent),
      shiftsCompleted: this.cached.shiftsCompleted + (succeeded ? 1 : 0),
      totalDeliveriesLifetime: this.cached.totalDeliveriesLifetime + result.deliveriesCompleted,
      unlockedMissionIds: [...nextUnlocked],
      completedMissionIds: [...completedMissions],
      completedObjectiveIds: [...completedObjectives],
      missionBestScores: {
        ...this.cached.missionBestScores,
        [result.missionId]: Math.max(prevMissionBest, result.score),
      },
      unlockedAchievements: [...unlockedAchievements],
      lastShiftResult: { ...result },
    };
    this.persist();
    return this.getData();
  }

  public isReducedMotion(): boolean {
    return this.cached.reducedMotion;
  }

  public setReducedMotion(value: boolean): boolean {
    this.cached.reducedMotion = Boolean(value);
    this.persist();
    return this.cached.reducedMotion;
  }

  public resetCampaignKeepingPreferences(): SaveData {
    const audio = { ...this.cached.audioSettings };
    const name = this.cached.volunteerName;
    const bestScore = this.cached.bestScore;
    const reducedMotion = this.cached.reducedMotion;
    this.cached = {
      ...createDefaultSaveData(),
      volunteerName: name,
      reducedMotion,
      bestScore,
      audioSettings: audio,
      introSeen: true,
    };
    this.persist();
    return this.getData();
  }

  public reset(): SaveData {
    this.cached = createDefaultSaveData();
    this.confirmed = false;
    this.persist();
    return this.getData();
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      const serialized = JSON.stringify({ ...this.cached, namedProfile: true });
      this.storage.setItem(STORAGE_KEYS.SAVE_V1, serialized);
      if (this.cached.volunteerName) {
        this.storage.setItem(this.profileKey(this.cached.volunteerName), serialized);
      }
    } catch {
      // Ignore storage quota exceptions cleanly
    }
  }
}
