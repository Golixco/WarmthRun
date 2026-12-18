import type { AchievementId } from '../types';
import { ACHIEVEMENT_ORDER } from '../data/achievements';

export interface AchievementCheckContext {
  deliveriesCompleted: number;
  optionalCompleted: number;
  missionId: string;
  missionSucceeded: boolean;
  warmthPercent: number;
  alreadyUnlocked: AchievementId[];
}

export class AchievementManager {
  public static evaluateNewUnlocks(ctx: AchievementCheckContext): AchievementId[] {
    const unlockedSet = new Set<AchievementId>(ctx.alreadyUnlocked);
    const newlyUnlocked: AchievementId[] = [];

    const check = (id: AchievementId, condition: boolean): void => {
      if (condition && !unlockedSet.has(id)) {
        unlockedSet.add(id);
        newlyUnlocked.push(id);
      }
    };

    check('first_delivery', ctx.deliveriesCompleted >= 1);
    check('helping_hand', ctx.optionalCompleted >= 1);
    check('fog_navigator', ctx.missionSucceeded && ctx.missionId === 'mission_2_fogline');
    check('warmth_keeper', ctx.warmthPercent >= 75);
    check('city_guardian', ctx.missionSucceeded && ctx.missionId === 'mission_3_last_shelter');

    return newlyUnlocked.sort(
      (a, b) => ACHIEVEMENT_ORDER.indexOf(a) - ACHIEVEMENT_ORDER.indexOf(b),
    );
  }
}
