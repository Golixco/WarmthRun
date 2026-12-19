import { randomUUID } from 'node:crypto';
import { playerKey } from '../../shared/players.js';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import {
  DuplicateSubmissionError,
  DynamoWarmthStore,
  SessionConflictError,
} from './store.js';
import type {
  HandlerConfig,
  LeaderboardEntryRecord,
  PublicLeaderboardEntry,
  SessionRecord,
  WarmthStore,
} from './types.js';
import {
  buildLeaderboardSortKey,
  isOriginAllowed,
  MAX_PAYLOAD_BYTES,
  MISSION_CATALOG,
  validateStartSessionBody,
  validateSubmitScoreBody,
} from './validation.js';

function loadConfig(override?: Partial<HandlerConfig>): HandlerConfig {
  const rawOrigins = process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173';
  const parsedOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o !== '*');

  return {
    tableName: override?.tableName ?? process.env.TABLE_NAME ?? 'WarmthRunData',
    allowedOrigins: override?.allowedOrigins ?? parsedOrigins,
    minRunDurationMs:
      override?.minRunDurationMs ?? Math.max(0, Number(process.env.MIN_RUN_DURATION_MS ?? 5000)),
    maxSessionAgeMs:
      override?.maxSessionAgeMs ?? Math.max(60_000, Number(process.env.MAX_SESSION_AGE_MS ?? 7_200_000)),
    sessionTtlSeconds:
      override?.sessionTtlSeconds ?? Math.max(300, Number(process.env.SESSION_TTL_SECONDS ?? 86_400)),
    corsManagedByUrl:
      override?.corsManagedByUrl ?? process.env.CORS_MANAGED_BY_URL === 'true',
  };
}

let defaultStore: WarmthStore | null = null;
function getDefaultStore(tableName: string): WarmthStore {
  if (!defaultStore) {
    defaultStore = new DynamoWarmthStore(tableName);
  }
  return defaultStore;
}

function normalizeHeaders(
  headers: Record<string, string | undefined> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  for (const [k, v] of Object.entries(headers)) {
    if (typeof v === 'string') {
      out[k.toLowerCase()] = v;
    }
  }
  return out;
}

function jsonResponse(
  statusCode: number,
  body: unknown,
  origin: string | undefined,
  cfg: HandlerConfig,
): APIGatewayProxyStructuredResultV2 {
  const headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  };

  if (!cfg.corsManagedByUrl && origin && isOriginAllowed(origin, cfg.allowedOrigins)) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-methods'] = 'GET,POST,OPTIONS';
    headers['access-control-allow-headers'] = 'content-type';
    headers['vary'] = 'Origin';
  }

  return {
    statusCode,
    headers,
    body: JSON.stringify(body),
  };
}

function parseJsonBody(
  event: APIGatewayProxyEventV2,
): { ok: true; data: unknown } | { ok: false; statusCode: number; error: string } {
  const raw = event.body ?? '';
  const decoded = event.isBase64Encoded
    ? Buffer.from(raw, 'base64').toString('utf8')
    : raw;

  if (Buffer.byteLength(decoded, 'utf8') > MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      statusCode: 413,
      error: `Request payload exceeds ${MAX_PAYLOAD_BYTES} bytes.`,
    };
  }
  if (!decoded.trim()) {
    return { ok: false, statusCode: 400, error: 'Missing JSON request body.' };
  }
  try {
    return { ok: true, data: JSON.parse(decoded) };
  } catch {
    return { ok: false, statusCode: 400, error: 'Malformed JSON body.' };
  }
}

export function createHandler(
  storeOverride?: WarmthStore,
  configOverride?: Partial<HandlerConfig>,
) {
  return async (
    event: APIGatewayProxyEventV2,
  ): Promise<APIGatewayProxyStructuredResultV2> => {
    const cfg = loadConfig(configOverride);
    const store = storeOverride ?? getDefaultStore(cfg.tableName);
    const reqHeaders = normalizeHeaders(event.headers);
    const origin = reqHeaders.origin;
    const method = (event.requestContext?.http?.method ?? 'GET').toUpperCase();
    const path = event.rawPath ?? '/';

    // Reject untrusted browser origins cleanly
    if (!isOriginAllowed(origin, cfg.allowedOrigins)) {
      console.warn(JSON.stringify({ msg: 'origin_rejected', path, method }));
      return {
        statusCode: 403,
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ error: 'Origin not allowed.' }),
      };
    }

    if (method === 'OPTIONS') {
      return jsonResponse(204, {}, origin, cfg);
    }

    try {
      if (method === 'GET' && path === '/health') {
        return jsonResponse(
          200,
          {
            status: 'ok',
            service: 'warmth-run-api',
            runtime: 'nodejs22.x',
            timestampIso: new Date().toISOString(),
          },
          origin,
          cfg,
        );
      }

      if (method === 'POST' && path === '/session/start') {
        const parsed = parseJsonBody(event);
        if (!parsed.ok) {
          return jsonResponse(parsed.statusCode, { error: parsed.error }, origin, cfg);
        }

        const check = validateStartSessionBody(parsed.data);
        if (!check.ok) {
          return jsonResponse(400, { error: check.error }, origin, cfg);
        }

        const nowMs = Date.now();
        const startedAtIso = new Date(nowMs).toISOString();
        const runId = randomUUID();
        const ttl = Math.floor(nowMs / 1000) + cfg.sessionTtlSeconds;

        const session: SessionRecord = {
          PK: `RUN#${runId}`,
          SK: 'META',
          volunteerName: check.nickname,
          runId,
          missionId: check.missionId,
          startedAtIso,
          startedAtMs: nowMs,
          submitted: false,
          ttl,
        };

        await store.createSession(session);
        console.info(JSON.stringify({ msg: 'session_started', missionId: check.missionId }));

        return jsonResponse(
          201,
          {
            runId,
            missionId: check.missionId,
            missionTitle: MISSION_CATALOG[check.missionId].title,
            startedAtIso,
            expiresInSec: cfg.sessionTtlSeconds,
          },
          origin,
          cfg,
        );
      }

      if (method === 'POST' && path === '/score/submit') {
        const parsed = parseJsonBody(event);
        if (!parsed.ok) {
          return jsonResponse(parsed.statusCode, { error: parsed.error }, origin, cfg);
        }

        const check = validateSubmitScoreBody(parsed.data);
        if (!check.ok) {
          return jsonResponse(400, { error: check.error }, origin, cfg);
        }

        const input = check.data;
        const session = await store.getSession(input.runId);
        if (!session) {
          return jsonResponse(
            404,
            { error: 'Session not found or expired.' },
            origin,
            cfg,
          );
        }

        if (!session.volunteerName || playerKey(session.volunteerName) !== playerKey(input.nickname)) {
          return jsonResponse(400, { error: 'Player name does not match this run.' }, origin, cfg);
        }

        if (session.missionId !== input.missionId) {
          return jsonResponse(
            400,
            { error: 'Submitted missionId does not match the started run session.' },
            origin,
            cfg,
          );
        }

        if (session.submitted) {
          return jsonResponse(
            409,
            { error: 'Score has already been submitted for this run.' },
            origin,
            cfg,
          );
        }

        const nowMs = Date.now();
        const runAgeMs = nowMs - session.startedAtMs;
        if (runAgeMs < cfg.minRunDurationMs) {
          return jsonResponse(
            400,
            { error: 'Run completed too quickly to be valid.' },
            origin,
            cfg,
          );
        }
        if (runAgeMs > cfg.maxSessionAgeMs) {
          return jsonResponse(
            410,
            { error: 'Run session has exceeded maximum validity duration.' },
            origin,
            cfg,
          );
        }

        const recordedAtIso = new Date(nowMs).toISOString();
        const missionTitle = MISSION_CATALOG[input.missionId].title;
        const entryRecord: LeaderboardEntryRecord = {
          PK: 'LEADERBOARD#GLOBAL',
          SK: buildLeaderboardSortKey(input.score, recordedAtIso, input.runId),
          runId: input.runId,
          volunteerName: session.volunteerName,
          missionId: input.missionId,
          missionTitle,
          score: input.score,
          warmthPercent: input.warmthPercent,
          achievementsCount: input.achievementsCount,
          rank: input.rank,
          recordedAtIso,
        };

        await store.consumeSessionAndSaveScore({ session, entry: entryRecord });
        console.info(
          JSON.stringify({
            msg: 'score_submitted',
            missionId: input.missionId,
            score: input.score,
          }),
        );

        const publicEntry: PublicLeaderboardEntry = {
          id: input.runId,
          volunteerName: entryRecord.volunteerName,
          missionId: entryRecord.missionId,
          missionTitle: entryRecord.missionTitle,
          score: entryRecord.score,
          warmthPercent: entryRecord.warmthPercent,
          achievementsCount: entryRecord.achievementsCount,
          rank: entryRecord.rank,
          recordedAtIso: entryRecord.recordedAtIso,
          source: 'aws',
        };

        return jsonResponse(201, { accepted: true, entry: publicEntry }, origin, cfg);
      }

      if (method === 'GET' && path === '/leaderboard') {
        const items = await store.getTopLeaderboard(10);
        const entries: PublicLeaderboardEntry[] = items.map((item) => ({
          id: item.runId,
          volunteerName: item.volunteerName,
          missionId: item.missionId,
          missionTitle: item.missionTitle,
          score: item.score,
          warmthPercent: item.warmthPercent,
          achievementsCount: item.achievementsCount,
          rank: item.rank,
          recordedAtIso: item.recordedAtIso,
          source: 'aws',
        }));

        return jsonResponse(
          200,
          {
            entries,
            count: entries.length,
            source: 'aws-dynamodb',
            fetchedAtIso: new Date().toISOString(),
          },
          origin,
          cfg,
        );
      }

      return jsonResponse(404, { error: 'Endpoint not found.' }, origin, cfg);
    } catch (err) {
      if (err instanceof DuplicateSubmissionError || err instanceof SessionConflictError) {
        return jsonResponse(409, { error: err.message }, origin, cfg);
      }
      console.error(
        JSON.stringify({
          msg: 'unhandled_error',
          path,
          method,
          errorName: (err as Error)?.name ?? 'Error',
        }),
      );
      return jsonResponse(500, { error: 'Internal service error.' }, origin, cfg);
    }
  };
}

export const handler = createHandler();
