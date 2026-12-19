/** A guest name identifies a public score, never an authenticated account. */
export function playerKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

const reserved = new Set(['admin', 'moderator', 'system', 'null', 'undefined']);

export function validateNickname(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const value = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (value.length < 2 || value.length > 18) {
    return { ok: false, error: 'Enter a name with 2 to 18 characters.' };
  }
  // Keep guest nicknames clean and free of HTML/control characters.
  if (!/^[A-Za-z0-9][A-Za-z0-9 _.-]+$/.test(value)) {
    return { ok: false, error: 'Start with a letter or number. Only spaces, dots, _ and - are also allowed.' };
  }
  if (reserved.has(playerKey(value))) {
    return { ok: false, error: 'That name is reserved. Choose another.' };
  }
  return { ok: true, value };
}

interface Standing {
  volunteerName: string;
  score: number;
  warmthPercent: number;
  recordedAtIso: string;
}

function compare(a: Standing, b: Standing): number {
  return b.score - a.score || b.warmthPercent - a.warmthPercent ||
    a.recordedAtIso.localeCompare(b.recordedAtIso) ||
    playerKey(a.volunteerName).localeCompare(playerKey(b.volunteerName), 'en');
}

/** Rank distinct names before applying the limit, including legacy run history. */
export function rankPlayers<T extends Standing>(rows: readonly T[], limit = 10): T[] {
  const best = new Map<string, T>();
  for (const row of rows) {
    if (!row || !Number.isSafeInteger(row.score) || row.score < 0 ||
        !Number.isFinite(row.warmthPercent) || row.warmthPercent < 0 || row.warmthPercent > 100 ||
        typeof row.recordedAtIso !== 'string') continue;
    const name = validateNickname(row.volunteerName);
    if (!name.ok) continue;
    const key = playerKey(name.value);
    const previous = best.get(key);
    if (!previous || compare(row, previous) < 0) {
      best.set(key, { ...row, volunteerName: name.value });
    }
  }
  return [...best.values()].sort(compare).slice(0, limit);
}
