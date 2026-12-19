import { randomUUID } from 'node:crypto';
import { CreateTableCommand, DeleteTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import { expect, it } from 'vitest';
import { DynamoWarmthStore, DuplicateSubmissionError } from '../src/store.js';
import type { LeaderboardEntryRecord, SessionRecord } from '../src/types.js';
import { buildLeaderboardSortKey } from '../src/validation.js';

// Explicit loopback endpoint and synthetic credentials keep this integration test isolated.
const port = process.env.WARMTH_LOCAL_DYNAMO_PORT;
if (port && /^\d+$/.test(port)) {
  it('persists player records atomically and reads past repeated names across DynamoDB pages', async () => {
    const client = new DynamoDBClient({
      endpoint: 'http://127.0.0.1:' + port,
      region: 'ap-south-1',
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    });
    const db = DynamoDBDocumentClient.from(client);
    const TableName = 'test-warmth-' + randomUUID();
    await client.send(new CreateTableCommand({
      TableName,
      BillingMode: 'PAY_PER_REQUEST',
      KeySchema: [{ AttributeName: 'PK', KeyType: 'HASH' }, { AttributeName: 'SK', KeyType: 'RANGE' }],
      AttributeDefinitions: ['PK', 'SK'].map(AttributeName => ({ AttributeName, AttributeType: 'S' })),
    }));
    const store = new DynamoWarmthStore(TableName, db);
    const record = async (volunteerName: string, score: number, warmthPercent = 90) => {
      const runId = randomUUID();
      const recordedAtIso = new Date().toISOString();
      const session: SessionRecord = {
        PK: 'RUN#' + runId, SK: 'META', runId, volunteerName, missionId: 'mission_1_first_light',
        startedAtIso: recordedAtIso, startedAtMs: Date.now(), submitted: false, ttl: 2000000000,
      };
      await store.createSession(session);
      const entry: LeaderboardEntryRecord = {
        PK: 'LEADERBOARD#GLOBAL', SK: buildLeaderboardSortKey(score, recordedAtIso, runId),
        runId, volunteerName, missionId: session.missionId, missionTitle: 'First Light', score,
        warmthPercent, recordedAtIso, achievementsCount: 1, rank: 'Hearthkeeper',
      };
      await store.consumeSessionAndSaveScore({ session, entry });
      expect((await store.getSession(runId))?.submitted).toBe(true);
      return { session, entry };
    };
    try {
      const first = await record('Asha', 3000);
      await expect(store.consumeSessionAndSaveScore(first)).rejects.toBeInstanceOf(DuplicateSubmissionError);
      // Simulate a collision on the score item. Neither the session nor counters may change.
      const runId = randomUUID();
      const session = { ...first.session, PK: 'RUN#' + runId, runId };
      await store.createSession(session);
      await expect(store.consumeSessionAndSaveScore({
        session, entry: { ...first.entry, runId },
      })).rejects.toMatchObject({ name: 'TransactionCanceledException' });
      expect((await store.getSession(runId))?.submitted).toBe(false);
      await record('ASHA', 3000, 100);
      for (let i = 0; i < 12; i++) await record('Asha', 2500 - i);
      await record('Kavita', 900);
      await record('Meera', 1100);
      const profile = await db.send(new GetCommand({ TableName, Key: { PK: 'PLAYER#asha', SK: 'PROFILE' } }));
      expect(profile.Item).toMatchObject({ bestScore: 3000, bestWarmth: 100, runsPlayed: 14, lastScore: 2489 });
      expect(await store.getTopLeaderboard(10)).toMatchObject([
        { volunteerName: 'ASHA', score: 3000 }, { volunteerName: 'Meera', score: 1100 },
        { volunteerName: 'Kavita', score: 900 },
      ]);
    } finally {
      await client.send(new DeleteTableCommand({ TableName }));
      client.destroy();
    }
  }, 30000);
}

it('propagates storage outages during session creation', async () => {
  const unavailable = { send: async () => { throw new Error('Offline'); } } as unknown as DynamoDBDocumentClient;
  const store = new DynamoWarmthStore('unavailable', unavailable);
  await expect(store.createSession({ volunteerName: 'Asha' } as SessionRecord)).rejects.toThrow('Offline');
});
