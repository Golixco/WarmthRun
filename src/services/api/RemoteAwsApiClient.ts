import type { LeaderboardEntry, SaveData, ShiftResult } from '../../game/types';
import {
  LocalStubApiClient,
  type ApiClient,
  type StartedGameSession,
  type SubmitScoreResult,
} from './ApiClient';

export class RemoteAwsApiClient implements ApiClient {
  public readonly mode = 'aws-remote' as const;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly localFallback = new LocalStubApiClient();

  constructor(baseUrl: string, timeoutMs = 6000) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public async checkHealth(): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/health`, { method: 'GET' });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async startGameSession(missionId: string, nickname: string): Promise<StartedGameSession | null> {
    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/session/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ missionId, nickname }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as Partial<StartedGameSession>;
      if (typeof data.runId === 'string' && data.missionId === missionId) {
        return {
          runId: data.runId,
          missionId: data.missionId,
          startedAtIso: data.startedAtIso ?? new Date().toISOString(),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  public async submitShiftResult(
    result: ShiftResult,
    volunteerName: string,
    achievementsCount = 0,
    runId?: string | null,
  ): Promise<SubmitScoreResult> {
    const localOut = await this.localFallback.submitShiftResult(
      result,
      volunteerName,
      achievementsCount,
    );

    if (!runId) {
      return {
        ...localOut,
        message: 'Global play was unavailable at the start. Score saved on this device.',
      };
    }

    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/score/submit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          runId,
          nickname: volunteerName,
          missionId: result.missionId,
          score: result.score,
          warmthPercent: result.warmthPercent,
          deliveriesCompleted: result.deliveriesCompleted,
          elapsedSec: result.elapsedSec,
          achievementsCount,
          rank: result.rank,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        entry?: LeaderboardEntry;
        error?: string;
      };

      if (res.status === 201 && json.entry) {
        return {
          entry: json.entry,
          cloudSubmitted: true,
          message: 'Score saved to your global record.',
        };
      }

      if (res.status === 409) {
        return {
          ...localOut,
          duplicate: true,
          message: 'This run is already on the global leaderboard.',
        };
      }

      return {
        ...localOut,
        message: json.error
          ? `Saved locally (AWS declined: ${json.error}).`
          : `Saved locally (AWS status ${res.status}).`,
      };
    } catch {
      return {
        ...localOut,
        message: 'Network unavailable. Score saved on this device.',
      };
    }
  }

  public async fetchLeaderboard(): Promise<{ entries: LeaderboardEntry[]; error?: string }> {
    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/leaderboard`, {
        method: 'GET',
      });
      if (!res.ok) {
        return {
          entries: [],
          error: `Cloud service returned HTTP ${res.status} — showing local records.`,
        };
      }
      const data = (await res.json()) as { entries?: LeaderboardEntry[] };
      if (!Array.isArray(data.entries)) throw new Error('Invalid leaderboard response');
      return { entries: data.entries };
    } catch {
      return {
        entries: [],
        error: 'Global leaderboard unavailable. Showing scores from this device.',
      };
    }
  }

  public async syncVolunteerSave(_save: SaveData): Promise<{ syncedAtIso: string }> {
    return this.localFallback.syncVolunteerSave();
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }
}
