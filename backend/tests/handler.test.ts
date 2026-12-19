import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import { createHandler } from '../src/handler.js';
import { rankPlayers } from '../../shared/players.js';
import { DuplicateSubmissionError } from '../src/store.js';
import type { LeaderboardEntryRecord, SessionRecord, WarmthStore } from '../src/types.js';

class InMemoryWarmthStore implements WarmthStore {
  public sessions = new Map<string, SessionRecord>();
  public entries: LeaderboardEntryRecord[] = [];

  public async createSession(record: SessionRecord): Promise<void> {
    this.sessions.set(record.runId, record);
  }

  public async getSession(runId: string): Promise<SessionRecord | null> {
    return this.sessions.get(runId) ?? null;
  }

  public async consumeSessionAndSaveScore(params: {
    session: SessionRecord;
    entry: LeaderboardEntryRecord;
  }): Promise<void> {
    const existing = this.sessions.get(params.session.runId);
    if (!existing || existing.submitted) {
      throw new DuplicateSubmissionError();
    }
    existing.submitted = true;
    existing.submittedAtIso = params.entry.recordedAtIso;
    existing.finalScore = params.entry.score;
    this.entries.push(params.entry);
  }

  public async getTopLeaderboard(limit: number): Promise<LeaderboardEntryRecord[]> {
    return rankPlayers(this.entries, limit);
  }
}

function makeEvent(params: {
  method: string;
  path: string;
  body?: unknown;
  rawBody?: string;
  origin?: string;
}): APIGatewayProxyEventV2 {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (params.origin) {
    headers.origin = params.origin;
  }
  return {
    version: '2.0',
    routeKey: '$default',
    rawPath: params.path,
    rawQueryString: '',
    headers,
    requestContext: {
      accountId: '000000000000',
      apiId: 'lambda-url',
      domainName: 'example.lambda-url.ap-south-1.on.aws',
      domainPrefix: 'example',
      http: {
        method: params.method,
        path: params.path,
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: 'vitest',
      },
      requestId: 'req-1',
      routeKey: '$default',
      stage: '$default',
      time: '',
      timeEpoch: Date.now(),
    },
    isBase64Encoded: false,
    body: params.rawBody ?? (params.body !== undefined ? JSON.stringify(params.body) : undefined),
  };
}

const TEST_ORIGIN = 'https://warmth-run.example';

describe('Warmth Run Serverless Lambda Handler', () => {
  it('returns clean health response without exposing internal config', async () => {
    const store = new InMemoryWarmthStore();
    const fn = createHandler(store, {
      allowedOrigins: [TEST_ORIGIN],
      minRunDurationMs: 0,
      corsManagedByUrl: false,
    });

    const res = await fn(makeEvent({ method: 'GET', path: '/health', origin: TEST_ORIGIN }));
    expect(res.statusCode).toBe(200);
    const json = JSON.parse(res.body ?? '{}') as Record<string, unknown>;
    expect(json.status).toBe('ok');
    expect(json.tableName).toBeUndefined();
    expect(json.allowedOrigins).toBeUndefined();
    expect(res.headers?.['access-control-allow-origin']).toBe(TEST_ORIGIN);
  });

  it('rejects untrusted browser origins with 403 and enforces payload size limit (413)', async () => {
    const store = new InMemoryWarmthStore();
    const fn = createHandler(store, {
      allowedOrigins: [TEST_ORIGIN],
      minRunDurationMs: 0,
    });

    const badCors = await fn(
      makeEvent({ method: 'GET', path: '/leaderboard', origin: 'https://evil.example' }),
    );
    expect(badCors.statusCode).toBe(403);

    const oversized = await fn(
      makeEvent({
        method: 'POST',
        path: '/session/start',
        origin: TEST_ORIGIN,
        rawBody: JSON.stringify({ missionId: 'mission_1_first_light', pad: 'x'.repeat(5000) }),
      }),
    );
    expect(oversized.statusCode).toBe(413);
  });

  it('requires a valid name and only accepts a score for the player who started the run', async () => {
    const store = new InMemoryWarmthStore();
    const fn = createHandler(store, { allowedOrigins: [TEST_ORIGIN], minRunDurationMs: 0 });
    const missionId = 'mission_1_first_light';
    const post = (path: string, body: object) =>
      fn(makeEvent({ method: 'POST', origin: TEST_ORIGIN, path, body }));
    for (const nickname of [undefined, '  ', 'ADMIN', '<bad>', '1234567890123456789']) {
      expect((await post('/session/start', { missionId, nickname })).statusCode).toBe(400);
    }
    expect(store.sessions.size).toBe(0);
    const start = await post('/session/start', { missionId, nickname: ' Sky   Runner ' });
    const { runId } = JSON.parse(start.body!);
    const body = {
      runId, missionId, score: 1800, warmthPercent: 90, elapsedSec: 70,
      achievementsCount: 1, deliveriesCompleted: 2, rank: 'Hearthkeeper',
    };
    expect((await post('/score/submit', { ...body, nickname: 'Another' })).statusCode).toBe(400);
    expect(store.sessions.get(runId)?.submitted).toBe(false);
    expect((await post('/score/submit', { ...body, nickname: 'sky runner' })).statusCode).toBe(201);
    expect(store.entries).toMatchObject([{ volunteerName: 'Sky Runner', score: 1800 }]);
  });

  it('creates run sessions, validates & deduplicates score submissions, and sorts top 10 leaderboard', async () => {
    const store = new InMemoryWarmthStore();
    const fn = createHandler(store, {
      allowedOrigins: [TEST_ORIGIN],
      minRunDurationMs: 0,
    });

    const submitScoreFor = async (
      missionId: 'mission_1_first_light' | 'mission_2_fogline',
      nickname: string,
      score: number,
    ) => {
      const startRes = await fn(
        makeEvent({
          method: 'POST',
          path: '/session/start',
          origin: TEST_ORIGIN,
          body: { missionId, nickname },
        }),
      );
      expect(startRes.statusCode).toBe(201);
      const { runId } = JSON.parse(startRes.body ?? '{}') as { runId: string };

      const subRes = await fn(
        makeEvent({
          method: 'POST',
          path: '/score/submit',
          origin: TEST_ORIGIN,
          body: {
            runId,
            nickname,
            missionId,
            score,
            warmthPercent: 95,
            deliveriesCompleted: 2,
            elapsedSec: 120,
            achievementsCount: 2,
            rank: 'Hearthkeeper',
          },
        }),
      );
      return { runId, subRes };
    };

    const r1 = await submitScoreFor('mission_1_first_light', 'Aarav', 1840);
    expect(r1.subRes.statusCode).toBe(201);

    // Duplicate submission with the same runId must fail cleanly with 409 Conflict
    const dupRes = await fn(
      makeEvent({
        method: 'POST',
        path: '/score/submit',
        origin: TEST_ORIGIN,
        body: {
          runId: r1.runId,
          nickname: 'Aarav',
          missionId: 'mission_1_first_light',
          score: 1840,
          warmthPercent: 95,
          deliveriesCompleted: 2,
          elapsedSec: 120,
          achievementsCount: 2,
          rank: 'Hearthkeeper',
        },
      }),
    );
    expect(dupRes.statusCode).toBe(409);
    await submitScoreFor('mission_1_first_light', '  aarav  ', 1200);
    const firstBoard = await fn(makeEvent({ method: 'GET', path: '/leaderboard' }));
    expect(JSON.parse(firstBoard.body!).entries).toMatchObject([{ volunteerName: 'Aarav', score: 1840 }]);

    // Add 11 more runs across scores to test top-10 cap and descending sort
    for (let i = 1; i <= 11; i++) {
      const res = await submitScoreFor('mission_2_fogline', `Runner_${i}`, 2000 + i * 100);
      expect(res.subRes.statusCode).toBe(201);
    }

    const lbRes = await fn(
      makeEvent({ method: 'GET', path: '/leaderboard', origin: TEST_ORIGIN }),
    );
    expect(lbRes.statusCode).toBe(200);
    const lbJson = JSON.parse(lbRes.body ?? '{}') as {
      entries: Array<{ volunteerName: string; score: number }>;
      count: number;
    };
    expect(lbJson.count).toBe(10);
    expect(lbJson.entries[0].score).toBe(3100);
    expect(lbJson.entries[0].volunteerName).toBe('Runner_11');
    expect(lbJson.entries[9].score).toBe(2200);
  });

  it('rejects absurd scores and too-fast session submissions', async () => {
    const store = new InMemoryWarmthStore();
    const fn = createHandler(store, {
      allowedOrigins: [TEST_ORIGIN],
      minRunDurationMs: 5000,
    });

    const startRes = await fn(
      makeEvent({
        method: 'POST',
        path: '/session/start',
        origin: TEST_ORIGIN,
        body: { missionId: 'mission_1_first_light', nickname: 'Speedy' },
      }),
    );
    const { runId } = JSON.parse(startRes.body ?? '{}') as { runId: string };

    const tooFast = await fn(
      makeEvent({
        method: 'POST',
        path: '/score/submit',
        origin: TEST_ORIGIN,
        body: {
          runId,
          nickname: 'Speedy',
          missionId: 'mission_1_first_light',
          score: 1200,
          warmthPercent: 90,
          deliveriesCompleted: 2,
          elapsedSec: 1,
          achievementsCount: 1,
          rank: 'Night Volunteer',
        },
      }),
    );
    expect(tooFast.statusCode).toBe(400);

    const crazyScore = await fn(
      makeEvent({
        method: 'POST',
        path: '/score/submit',
        origin: TEST_ORIGIN,
        body: {
          runId,
          nickname: 'Aarav',
          missionId: 'mission_1_first_light',
          score: 999999,
          warmthPercent: 100,
          deliveriesCompleted: 2,
          elapsedSec: 80,
          achievementsCount: 1,
          rank: 'Hearthkeeper',
        },
      }),
    );
    expect(crazyScore.statusCode).toBe(400);
  });
});
