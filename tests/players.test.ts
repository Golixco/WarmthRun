import { describe, expect, it } from 'vitest';
import { rankPlayers } from '../shared/players';
import { SaveManager, type StorageLike } from '../src/game/managers/SaveManager';
import { STORAGE_KEYS } from '../src/utils/constants';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
  };
}

describe('Guest profiles', () => {
  it('requires confirmation on every page load and keeps progress separate when switching names', () => {
    const storage = memoryStorage();
    const save = new SaveManager(storage);
    expect(save.selectPlayer('  ')).toBe(false);
    expect(save.hasConfirmedPlayer()).toBe(false);
    expect(save.selectPlayer('  Star   Runner ')).toBe(true);
    expect(save.hasConfirmedPlayer()).toBe(true);
    expect(save.getData().volunteerName).toBe('Star Runner');
    save.update({ bestScore: 1875, unlockedAchievements: ['first_delivery'] });
    save.selectPlayer('Ash');
    expect(save.getData()).toMatchObject({ bestScore: 0, unlockedAchievements: [] });
    save.update({ bestScore: 2500 });
    const next = new SaveManager(storage);
    expect(next.hasConfirmedPlayer()).toBe(false);
    next.selectPlayer('STAR Runner');
    expect(next.getData()).toMatchObject({ bestScore: 1875, unlockedAchievements: ['first_delivery'] });
    next.selectPlayer('ash');
    expect(next.getData().bestScore).toBe(2500);
  });

  it('transfers pre-name-entry progress once and respects a deliberately chosen Aarav', () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEYS.SAVE_V1, JSON.stringify({ volunteerName: 'Aarav', bestScore: 2000 }));
    const legacy = new SaveManager(storage);
    expect(legacy.getData().volunteerName).toBe('');
    legacy.selectPlayer('Sky');
    expect(legacy.getData().bestScore).toBe(2000);
    legacy.selectPlayer('Aarav');
    legacy.update({ bestScore: 1500 });
    const next = new SaveManager(storage);
    expect(next.getData().volunteerName).toBe('Aarav');
    next.selectPlayer('Sky');
    expect(next.getData().bestScore).toBe(2000);
  });

  it('ranks distinct names by score, warmth and earliest submission before truncation', () => {
    const row = (volunteerName: string, score: number, warmthPercent = 100, second = 0) => ({
      volunteerName, score, warmthPercent, recordedAtIso: new Date(second * 1000).toISOString(),
    });
    const results = rankPlayers([
      row('Broken', NaN), row('  ', 5000), row('Runner ONE', 1999),
      row('Second', 1500, 95, 1), row('Third', 1500, 95, 2), row('Fourth', 1500, 90),
      row('Runner   One', 2000, 80), row('runner one', 1990), row('Fifth', 1400),
    ], 4);
    expect(results.map(r => [r.volunteerName, r.score])).toEqual([
      ['Runner One', 2000], ['Second', 1500], ['Third', 1500], ['Fourth', 1500],
    ]);
  });
});
