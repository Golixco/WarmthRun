import type { AchievementDefinition, AchievementId } from '../types';

export const ACHIEVEMENTS: Record<AchievementId, AchievementDefinition> = {
  first_delivery: {
    id: 'first_delivery',
    title: 'First Delivery',
    description: 'Deliver supplies to your first neighbour.',
    iconFrame: 17,
  },
  helping_hand: {
    id: 'helping_hand',
    title: 'Helping Hand',
    description: 'Complete a neighbourhood side task.',
    iconFrame: 18,
  },
  fog_navigator: {
    id: 'fog_navigator',
    title: 'Fog Navigator',
    description: 'Take the ghat route and finish Mission 2.',
    iconFrame: 19,
  },
  warmth_keeper: {
    id: 'warmth_keeper',
    title: 'Warmth Keeper',
    description: 'Reach 75% Community Warmth.',
    iconFrame: 20,
  },
  city_guardian: {
    id: 'city_guardian',
    title: 'City Guardian',
    description: 'Finish all three missions and light the bonfire.',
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
