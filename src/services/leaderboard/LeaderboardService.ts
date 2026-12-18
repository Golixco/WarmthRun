import type { LeaderboardEntry, ShiftResult } from '../../game/types';
import { STORAGE_KEYS } from '../../utils/constants';
import {
  LocalStubApiClient,
  type ApiClient,
  type FetchLeaderboardResult,
} from '../api/ApiClient';
import type { StorageLike } from '../../game/managers/SaveManager';

const CACHE_TTL_MS = 30_000;

export class LeaderboardService {
  private readonly storage: StorageLike | null;
  private readonly client: ApiClient;
  private cachedRemote: { entries: LeaderboardEntry[]; fetchedAtMs: number; fetchedAtIso: string } | null =
    null;
  private readonly submittedRunIds = new Set<string>();

  constructor(
    storage: StorageLike | null = typeof window !== 'undefined' ? window.localStorage : null,
    client: ApiClient = new LocalStubApiClient(),
  ) {
    this.storage = storage;
    this.client = client;
  }

  public getApiMode(): string {
    return this.client.mode;
  }

  public isAwsEnabled(): boolean {
    return this.client.mode === 'aws-remote';
  }

  public async startRunSession(missionId: string): Promise<string | null> {
    const session = await this.client.startGameSession(missionId);
    return session?.runId ?? null;
  }

  public async recordShift(
    result: ShiftResult,
    volunteerName = 'Aarav',
    achievementsCount = 0,
    runId?: string | null,
  ): Promise<{ entries: LeaderboardEntry[]; cloudStatusMessage: string; duplicate: boolean }> {
    if (runId && this.submittedRunIds.has(runId)) {
      return {
        entries: this.getLocalEntries(),
        cloudStatusMessage: 'Run already recorded locally (duplicate skipped).',
        duplicate: true,
      };
    }

    const submitOut = await this.client.submitShiftResult(
      result,
      volunteerName,
      achievementsCount,
      runId,
    );

    if (runId && (submitOut.cloudSubmitted || submitOut.duplicate)) {
      this.submittedRunIds.add(runId);
    }
    if (submitOut.cloudSubmitted) {
      this.cachedRemote = null; // Invalidate brief remote cache after a valid new cloud post
    }

    const existing = this.getLocalEntries();
    const updated = [...existing, submitOut.entry]
      .sort((a, b) => b.score - a.score || b.warmthPercent - a.warmthPercent)
      .slice(0, 12);

    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEYS.LEADERBOARD_V1, JSON.stringify(updated));
      } catch {
        // Ignore storage quota failures cleanly
      }
    }

    return {
      entries: updated,
      cloudStatusMessage: submitOut.message,
      duplicate: Boolean(submitOut.duplicate),
    };
  }

  public async fetchGlobalLeaderboard(forceRefresh = false): Promise<FetchLeaderboardResult> {
    const localEntries = this.getLocalEntries();

    if (this.client.mode !== 'aws-remote') {
      return {
        entries: localEntries.slice(0, 10),
        source: 'local',
        fromCache: false,
      };
    }

    const now = Date.now();
    if (!forceRefresh && this.cachedRemote && now - this.cachedRemote.fetchedAtMs < CACHE_TTL_MS) {
      return {
        entries: this.cachedRemote.entries,
        source: 'aws',
        fromCache: true,
        cachedAtIso: this.cachedRemote.fetchedAtIso,
      };
    }

    const remote = await this.client.fetchLeaderboard(10);
    if (remote.error) {
      return {
        entries: localEntries.slice(0, 10),
        source: 'local',
        fromCache: false,
        error: remote.error,
      };
    }

    const fetchedAtIso = new Date(now).toISOString();
    this.cachedRemote = {
      entries: remote.entries,
      fetchedAtMs: now,
      fetchedAtIso,
    };
    return {
      entries: remote.entries,
      source: 'aws',
      fromCache: false,
      cachedAtIso: fetchedAtIso,
    };
  }

  public getLocalEntries(): LeaderboardEntry[] {
    if (!this.storage) return [];
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.LEADERBOARD_V1);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as LeaderboardEntry[]) : [];
    } catch {
      return [];
    }
  }
}
