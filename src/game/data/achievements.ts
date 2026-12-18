import type { AchievementDefinition, AchievementId } from '../types';

export const ACHIEVEMENTS: Record<AchievementId, AchievementDefinition> = {
  first_delivery: {
    id: 'first_delivery',
    title: 'First Delivery',
    description: 'Complete your first winter supply delivery in Suryanagar.',
    iconFrame: 17,
  },
  helping_hand: {
    id: 'helping_hand',
    title: 'Helping Hand',
    description: 'Complete an optional assistance objective for a neighbourhood.',
    iconFrame: 18,
  },
  fog_navigator: {
    id: 'fog_navigator',
    title: 'Fog Navigator',
    description: 'Master the alternate ghat route and clear Mission 2: Through the Fogline.',
    iconFrame: 19,
  },
  warmth_keeper: {
    id: 'warmth_keeper',
    title: 'Warmth Keeper',
    description: 'Raise Suryanagar’s Community Warmth meter to 75% or higher.',
    iconFrame: 20,
  },
  city_guardian: {
    id: 'city_guardian',
    title: 'City Guardian',
    description: 'Complete all three campaign missions and ignite Nayi Roshni’s bonfire.',
    iconFrame: 21,
  },
};

export const ACHIEVEMENT_ORDER: AchievementId[] = [
  'first_delivery',
  'helping_hand',
  'fog_navigator',
  'warmth_keeper',
  'city_guardian',
];
