import { playerKey, rankPlayers } from '../../shared/players.js';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import type {
  LeaderboardEntryRecord,
  SessionRecord,
  WarmthStore,
} from './types.js';

export class DuplicateSubmissionError extends Error {
  constructor() {
    super('Score has already been submitted for this run.');
    this.name = 'DuplicateSubmissionError';
  }
}

export class SessionConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionConflictError';
  }
}

function conditionFailed(error: unknown, item: number): boolean {
  const err = error as { name?: string; CancellationReasons?: Array<{ Code?: string }> };
  return err.name === 'TransactionCanceledException' &&
    err.CancellationReasons?.[item]?.Code === 'ConditionalCheckFailed';
}

function profileKey(name: string) {
  return { PK: 'PLAYER#' + playerKey(name), SK: 'PROFILE' };
}

export class DynamoWarmthStore implements WarmthStore {
  private readonly tableName: string;
  private readonly docClient: DynamoDBDocumentClient;

  constructor(tableName: string, docClient?: DynamoDBDocumentClient) {
    this.tableName = tableName;
    if (docClient) {
      this.docClient = docClient;
    } else {
      const lowLevel = new DynamoDBClient({});
      this.docClient = DynamoDBDocumentClient.from(lowLevel, {
        marshallOptions: { removeUndefinedValues: true },
      });
    }
  }

  public async createSession(record: SessionRecord): Promise<void> {
    try {
      await this.docClient.send(new TransactWriteCommand({
        TransactItems: [
          { Put: {
            TableName: this.tableName,
            Item: record,
            ConditionExpression: 'attribute_not_exists(PK)',
          } },
          { Update: {
            TableName: this.tableName,
            Key: profileKey(record.volunteerName),
            UpdateExpression: 'SET createdAtIso = if_not_exists(createdAtIso, :now), lastStartedAtIso = :now, volunteerName = :name',
            ExpressionAttributeValues: { ':now': record.startedAtIso, ':name': record.volunteerName },
          } },
        ],
      }));
    } catch (err) {
      if (conditionFailed(err, 0)) {
        throw new SessionConflictError('Run ID already exists.');
      }
      throw err;
    }
  }

  public async getSession(runId: string): Promise<SessionRecord | null> {
    const res = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `RUN#${runId}`, SK: 'META' },
        ConsistentRead: true,
      }),
    );
    return (res.Item as SessionRecord | undefined) ?? null;
  }

  public async consumeSessionAndSaveScore(params: {
    session: SessionRecord;
    entry: LeaderboardEntryRecord;
  }): Promise<void> {
    const { session, entry } = params;
    const commit = async (improves: boolean) => {
      // Consume the run and store its score together. A failed write leaves a retryable session.
      await this.docClient.send(new TransactWriteCommand({
        TransactItems: [
          { Update: {
            TableName: this.tableName,
            Key: { PK: session.PK, SK: 'META' },
            UpdateExpression: 'SET submitted = :yes, submittedAtIso = :now, finalScore = :score',
            ConditionExpression: 'attribute_exists(PK) AND submitted = :no',
            ExpressionAttributeValues: {
              ':yes': true, ':no': false, ':now': entry.recordedAtIso, ':score': entry.score,
            },
          } },
          { Put: {
            TableName: this.tableName,
            Item: entry,
            ConditionExpression: 'attribute_not_exists(PK)',
          } },
          { Update: {
            TableName: this.tableName,
            Key: profileKey(session.volunteerName),
            UpdateExpression: 'SET lastScore = :score, lastPlayedAtIso = :now' +
              (improves ? ', bestScore = :score, bestWarmth = :warmth, bestMission = :mission' : '') +
              ' ADD runsPlayed :one',
            ConditionExpression: improves
              ? 'attribute_not_exists(bestScore) OR bestScore < :score OR (bestScore = :score AND bestWarmth < :warmth)'
              : undefined,
            ExpressionAttributeValues: {
              ':score': entry.score, ':now': entry.recordedAtIso, ':one': 1,
              ...(improves ? { ':warmth': entry.warmthPercent, ':mission': entry.missionId } : {}),
            },
          } },
        ],
      }));
    };

    try {
      try {
        await commit(true);
      } catch (err) {
        if (!conditionFailed(err, 2) || conditionFailed(err, 0)) throw err;
        // Personal bests only increase. A lower run still counts toward the player's history.
        await commit(false);
      }
    } catch (err) {
      if (conditionFailed(err, 0)) throw new DuplicateSubmissionError();
      throw err;
    }
  }

  public async getTopLeaderboard(limit: number): Promise<LeaderboardEntryRecord[]> {
    const size = Math.max(1, Math.min(20, limit));
    let leaders: LeaderboardEntryRecord[] = [];
    let cursor: Record<string, unknown> | undefined;
    // Existing tables contain one row per run. Read through repeats and score ties at the cutoff.
    do {
      const page = await this.docClient.send(new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
        ExpressionAttributeValues: { ':pk': 'LEADERBOARD#GLOBAL', ':prefix': 'SCORE#' },
        ScanIndexForward: false,
        ConsistentRead: true,
        ExclusiveStartKey: cursor,
        Limit: Math.max(12, size),
      }));
      const rows = (page.Items ?? []) as LeaderboardEntryRecord[];
      leaders = rankPlayers([...leaders, ...rows], size);
      if (leaders.length === size && rows.length && rows[rows.length - 1].score < leaders[size - 1].score) break;
      cursor = page.LastEvaluatedKey;
    } while (cursor);
    return leaders;
  }
}
