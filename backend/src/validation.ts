import type { MissionId, SubmitScoreInput } from './types.js';

export const MAX_PAYLOAD_BYTES = 4096;

export const MISSION_CATALOG: Record<
  MissionId,
  { title: string; maxSaneScore: number }
> = {
  mission_1_first_light: { title: 'M1: First Light', maxSaneScore: 4500 },
  mission_2_fogline: { title: 'M2: Through the Fogline', maxSaneScore: 5800 },
  mission_3_last_shelter: { title: 'M3: The Last Shelter', maxSaneScore: 7200 },
};

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Keep guest nicknames clean and free of HTML/control characters
const NICKNAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,17}$/;

const BLOCKED_TERMS = ['admin', 'moderator', 'system', 'null', 'undefined'];

export function isValidMissionId(value: unknown): value is MissionId {
  return typeof value === 'string' && value in MISSION_CATALOG;
}

export function validateNickname(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Nickname must be a string.' };
  }
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 18) {
    return { ok: false, error: 'Nickname must be 2 to 18 characters long.' };
  }
  if (!NICKNAME_RE.test(trimmed)) {
    return {
      ok: false,
      error: 'Nickname may use letters, digits, spaces, underscores, dots, or hyphens.',
    };
  }
  if (BLOCKED_TERMS.includes(trimmed.toLowerCase())) {
    return { ok: false, error: 'Please choose a volunteer nickname.' };
  }
  return { ok: true, value: trimmed };
}

export function validateStartSessionBody(
  body: unknown,
): { ok: true; missionId: MissionId } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const missionId = (body as { missionId?: unknown }).missionId;
  if (!isValidMissionId(missionId)) {
    return { ok: false, error: 'Invalid missionId.' };
  }
  return { ok: true, missionId };
}

export function validateSubmitScoreBody(
  body: unknown,
): { ok: true; data: SubmitScoreInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const b = body as Record<string, unknown>;

  if (typeof b.runId !== 'string' || !UUID_V4_RE.test(b.runId)) {
    return { ok: false, error: 'Invalid runId format.' };
  }

  const nickCheck = validateNickname(b.nickname);
  if (!nickCheck.ok) {
    return { ok: false, error: nickCheck.error };
  }

  if (!isValidMissionId(b.missionId)) {
    return { ok: false, error: 'Invalid missionId.' };
  }

  const score = Number(b.score);
  const maxSane = MISSION_CATALOG[b.missionId].maxSaneScore;
  if (!Number.isInteger(score) || score < 0 || score > maxSane) {
    return {
      ok: false,
      error: `Score must be an integer between 0 and ${maxSane} for this mission.`,
    };
  }

  const warmthPercent = Number(b.warmthPercent);
  if (!Number.isFinite(warmthPercent) || warmthPercent < 0 || warmthPercent > 100) {
    return { ok: false, error: 'warmthPercent must be between 0 and 100.' };
  }

  const deliveriesCompleted = Number(b.deliveriesCompleted ?? 0);
  if (!Number.isInteger(deliveriesCompleted) || deliveriesCompleted < 0 || deliveriesCompleted > 12) {
    return { ok: false, error: 'deliveriesCompleted is out of valid bounds.' };
  }

  const elapsedSec = Number(b.elapsedSec ?? 0);
  if (!Number.isFinite(elapsedSec) || elapsedSec < 0 || elapsedSec > 7200) {
    return { ok: false, error: 'elapsedSec is out of valid bounds.' };
  }

  const achievementsCount = Number(b.achievementsCount ?? 0);
  if (!Number.isInteger(achievementsCount) || achievementsCount < 0 || achievementsCount > 5) {
    return { ok: false, error: 'achievementsCount is out of valid bounds.' };
  }

  const rawRank = typeof b.rank === 'string' ? b.rank.trim() : 'Night Volunteer';
  const safeRank = rawRank.length > 0 && rawRank.length <= 32 ? rawRank : 'Night Volunteer';

  return {
    ok: true,
    data: {
      runId: b.runId,
      nickname: nickCheck.value,
      missionId: b.missionId,
      score,
      warmthPercent: Math.round(warmthPercent),
      deliveriesCompleted,
      elapsedSec: Math.round(elapsedSec),
      achievementsCount,
      rank: safeRank,
    },
  };
}

export function buildLeaderboardSortKey(
  score: number,
  recordedAtIso: string,
  runId: string,
): string {
  const paddedScore = String(Math.max(0, Math.min(9_999_999, Math.round(score)))).padStart(7, '0');
  return `SCORE#${paddedScore}#${recordedAtIso}#${runId.slice(0, 8)}`;
}

export function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]): boolean {
  if (!origin) return true; // Non-browser clients (e.g. curl health checks) do not send Origin
  return allowedOrigins.includes(origin);
}
