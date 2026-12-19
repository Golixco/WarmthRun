export type MissionId =
  | 'mission_1_first_light'
  | 'mission_2_fogline'
  | 'mission_3_last_shelter';

export interface SessionRecord {
  PK: string;
  SK: 'META';
  volunteerName: string;
  runId: string;
  missionId: MissionId;
  startedAtIso: string;
  startedAtMs: number;
  submitted: boolean;
  submittedAtIso?: string;
  finalScore?: number;
  ttl: number;
}

export interface LeaderboardEntryRecord {
  PK: 'LEADERBOARD#GLOBAL';
  SK: string;
  runId: string;
  volunteerName: string;
  missionId: MissionId;
  missionTitle: string;
  score: number;
  warmthPercent: number;
  achievementsCount: number;
  rank: string;
  recordedAtIso: string;
}

export interface PublicLeaderboardEntry {
  id: string;
  volunteerName: string;
  missionId: MissionId;
  missionTitle: string;
  score: number;
  warmthPercent: number;
  achievementsCount: number;
  rank: string;
  recordedAtIso: string;
  source: 'aws';
}

export interface SubmitScoreInput {
  runId: string;
  nickname: string;
  missionId: MissionId;
  score: number;
  warmthPercent: number;
  deliveriesCompleted: number;
  elapsedSec: number;
  achievementsCount: number;
  rank: string;
}

export interface HandlerConfig {
  tableName: string;
  allowedOrigins: string[];
  minRunDurationMs: number;
  maxSessionAgeMs: number;
  sessionTtlSeconds: number;
  corsManagedByUrl: boolean;
}

export interface WarmthStore {
  createSession(record: SessionRecord): Promise<void>;
  getSession(runId: string): Promise<SessionRecord | null>;
  consumeSessionAndSaveScore(params: {
    session: SessionRecord;
    entry: LeaderboardEntryRecord;
  }): Promise<void>;
  getTopLeaderboard(limit: number): Promise<LeaderboardEntryRecord[]>;
}
