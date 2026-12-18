import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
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
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: record,
          ConditionExpression: 'attribute_not_exists(PK)',
        }),
      );
    } catch (err) {
      if ((err as { name?: string }).name === 'ConditionalCheckFailedException') {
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
        ConsistentRead: false,
      }),
    );
    return (res.Item as SessionRecord | undefined) ?? null;
  }

  public async consumeSessionAndSaveScore(params: {
    session: SessionRecord;
    entry: LeaderboardEntryRecord;
  }): Promise<void> {
    try {
      // Atomic conditional update ensures only ONE score submission succeeds per runId
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { PK: params.session.PK, SK: 'META' },
          UpdateExpression:
            'SET submitted = :true, submittedAtIso = :now, finalScore = :score',
          ConditionExpression: 'attribute_exists(PK) AND submitted = :false',
          ExpressionAttributeValues: {
            ':true': true,
            ':false': false,
            ':now': params.entry.recordedAtIso,
            ':score': params.entry.score,
          },
        }),
      );
    } catch (err) {
      if ((err as { name?: string }).name === 'ConditionalCheckFailedException') {
        throw new DuplicateSubmissionError();
      }
      throw err;
    }

    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: params.entry,
        ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)',
      }),
    );
  }

  public async getTopLeaderboard(limit: number): Promise<LeaderboardEntryRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
        ExpressionAttributeValues: {
          ':pk': 'LEADERBOARD#GLOBAL',
          ':prefix': 'SCORE#',
        },
        ExpressionAttributeNames: {
          '#r': 'rank',
        },
        ProjectionExpression:
          'PK, SK, runId, volunteerName, missionId, missionTitle, score, warmthPercent, achievementsCount, #r, recordedAtIso',
        ScanIndexForward: false,
        Limit: Math.max(1, Math.min(20, limit)),
      }),
    );

    return (res.Items as LeaderboardEntryRecord[] | undefined) ?? [];
  }
}
