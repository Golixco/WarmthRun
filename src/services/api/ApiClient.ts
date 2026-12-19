import type { LeaderboardEntry, SaveData, ShiftResult } from '../../game/types';

export interface StartedGameSession {
  runId: string;
  missionId: string;
  startedAtIso: string;
}

export interface SubmitScoreResult {
  entry: LeaderboardEntry;
  cloudSubmitted: boolean;
  duplicate?: boolean;
  message: string;
}

export interface FetchLeaderboardResult {
  entries: LeaderboardEntry[];
  source: 'local' | 'aws';
  fromCache: boolean;
  cachedAtIso?: string;
  error?: string;
}

/**
 * Clean service contract decoupling local stub mode from AWS Lambda Function URL + DynamoDB.
 */
export interface ApiClient {
  readonly mode: 'local-stub' | 'aws-remote';
  checkHealth(): Promise<boolean>;
  startGameSession(missionId: string, nickname: string): Promise<StartedGameSession | null>;
  submitShiftResult(
    result: ShiftResult,
    volunteerName: string,
    achievementsCount?: number,
    runId?: string | null,
  ): Promise<SubmitScoreResult>;
  fetchLeaderboard(limit?: number): Promise<{ entries: LeaderboardEntry[]; error?: string }>;
  syncVolunteerSave(save: SaveData): Promise<{ syncedAtIso: string }>;
}

export class LocalStubApiClient implements ApiClient {
  public readonly mode = 'local-stub' as const;

  public async checkHealth(): Promise<boolean> {
    return true;
  }

  public async startGameSession(): Promise<StartedGameSession | null> {
    return null;
  }

  public async submitShiftResult(
    result: ShiftResult,
    volunteerName: string,
    achievementsCount = 0,
  ): Promise<SubmitScoreResult> {
    return {
      cloudSubmitted: false,
      message: 'Saved locally (offline volunteer mode).',
      entry: {
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        volunteerName,
        missionId: result.missionId,
        missionTitle: `M${result.missionNumber}: ${result.missionTitle}`,
        score: result.score,
        warmthPercent: result.warmthPercent,
        achievementsCount,
        rank: result.rank,
        recordedAtIso: result.timestampIso,
        source: 'local',
      },
    };
  }

  public async fetchLeaderboard(): Promise<{ entries: LeaderboardEntry[]; error?: string }> {
    return { entries: [] };
  }

  public async syncVolunteerSave(): Promise<{ syncedAtIso: string }> {
    return { syncedAtIso: new Date().toISOString() };
  }
}
