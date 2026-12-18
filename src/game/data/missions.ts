import type { CampaignMissionDefinition } from '../types';
import { TILE_SIZE } from '../../utils/constants';

const tileCenter = (tx: number, ty: number) => ({
  x: tx * TILE_SIZE + TILE_SIZE / 2,
  y: ty * TILE_SIZE + TILE_SIZE / 2,
});

export const CAMPAIGN_MISSIONS: CampaignMissionDefinition[] = [
  {
    id: 'mission_1_first_light',
    number: 1,
    title: 'First Light',
    subtitle: 'Old Bazaar · Supply Run Training',
    districtFocus: 'old_bazaar',
    introBriefing:
      'Frost just swept across Old Bazaar. Restock at Seva Kendra Depot if needed, reach Dadi Kamla by the flower arcades and watchman Imran Bhai at the Clock-Arch, and assist any stranded bazaar corners along the way.',
    completionSummary:
      'Warm light spills across Old Bazaar! With Dadi Kamla and Imran Bhai sheltered from the freeze, the road toward Fogline Canal is ready.',
    timeLimitSec: 180,
    weather: 'normal_night',
    weatherLabel: 'Cold Winter Night',
    weatherAdvisory: 'Clear chill. Check the Seva Kendra bench and warm the bazaar lanes.',
    parDistancePx: 1450,
    spawnTile: { x: 11, y: 27 },
    recommendedLoadout: {
      blanket: 1,
      khichdi: 1,
      chai: 1,
      warmer: 1,
      emergency_kit: 0,
    },
    blockedObstacleIds: ['north_gate_cart'],
    carryoverWarmedDistricts: [],
    objectives: [
      {
        id: 'obj_m1_dadi',
        title: 'Comfort Dadi Kamla',
        description: 'Deliver 1x Thermal Blanket & 1x Ginger Chai to Dadi Kamla in North Old Bazaar.',
        optional: false,
        type: 'deliver_npc',
        districtId: 'old_bazaar',
        targetNpcId: 'dadi_kamla',
        ...(() => {
          const p = tileCenter(14, 14);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Dadi Kamla',
        requirements: [
          { type: 'blanket', quantity: 1 },
          { type: 'chai', quantity: 1 },
        ],
        warmthGain: 45,
        scoreBonus: 280,
        timeBonusSec: 18,
      },
      {
        id: 'obj_m1_imran',
        title: 'Relieve Watchman Imran',
        description: 'Bring 1x Hot Khichdi & 1x Charcoal Warmer to Imran Bhai near the Clock-Arch.',
        optional: false,
        type: 'deliver_npc',
        districtId: 'old_bazaar',
        targetNpcId: 'imran_bhai',
        ...(() => {
          const p = tileCenter(33, 27);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Imran Bhai',
        requirements: [
          { type: 'khichdi', quantity: 1 },
          { type: 'warmer', quantity: 1 },
        ],
        warmthGain: 45,
        scoreBonus: 280,
        timeBonusSec: 18,
      },
      {
        id: 'obj_m1_opt_parcel',
        title: 'Recover Lost Alley Parcel (Optional)',
        description: 'Collect the misplaced supply crate near South Bazaar Tenements.',
        optional: true,
        type: 'collect_pickup',
        districtId: 'old_bazaar',
        targetPickupId: 'pickup_bazaar_parcel',
        ...(() => {
          const p = tileCenter(11, 42);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'South Parcel',
        warmthGain: 5,
        scoreBonus: 180,
        timeBonusSec: 10,
      },
      {
        id: 'obj_m1_opt_beacon',
        title: 'Light Spice Market Brazier (Optional)',
        description: 'Kindle the frozen watch brazier in Northeast Old Bazaar to guide couriers.',
        optional: true,
        type: 'relight_beacon',
        districtId: 'old_bazaar',
        targetBeaconId: 'beacon_bazaar_east',
        ...(() => {
          const p = tileCenter(32, 16);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Market Brazier',
        warmthGain: 5,
        scoreBonus: 200,
        timeBonusSec: 12,
      },
    ],
    nextMissionId: 'mission_2_fogline',
  },
  {
    id: 'mission_2_fogline',
    number: 2,
    title: 'Through the Fogline',
    subtitle: 'Surya Canal · Blocked Routes & Dense Mist',
    districtFocus: 'fogline',
    introBriefing:
      'Thick river fog has settled over Surya Canal and ice-locked timbers block the Central Stone Bridge! Detour south via the Wooden Plank Footbridge, collect the stranded Emergency Kit, warm Meera & Kabir at the West Ferry Ghat, and reach Harish to clear the North Gate.',
    completionSummary:
      'Canal mist parts in golden bands across the ghats! Meera & Kabir are safe, and Harish hauled the North Gate cart clear toward Last Shelter.',
    timeLimitSec: 210,
    weather: 'dense_fog',
    weatherLabel: 'Dense River Fog',
    weatherAdvisory: 'Central Bridge blocked! Detour via South Footbridge (y=50). Chai helps in wind.',
    parDistancePx: 2700,
    spawnTile: { x: 11, y: 27 },
    recommendedLoadout: {
      blanket: 1,
      khichdi: 2,
      chai: 1,
      warmer: 0,
      emergency_kit: 0,
    },
    blockedObstacleIds: ['central_bridge_barrier', 'north_gate_cart'],
    carryoverWarmedDistricts: ['old_bazaar'],
    objectives: [
      {
        id: 'obj_m2_kit',
        title: 'Recover Canal Emergency Kit',
        description: 'Follow the South Footbridge route to collect the Emergency Kit near South Ghat.',
        optional: false,
        type: 'collect_pickup',
        districtId: 'fogline',
        targetPickupId: 'pickup_fogline_kit',
        ...(() => {
          const p = tileCenter(47, 46);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Emergency Kit',
        warmthGain: 15,
        scoreBonus: 220,
        timeBonusSec: 15,
      },
      {
        id: 'obj_m2_meera',
        title: 'Warm Meera & Little Kabir',
        description: 'Bring 1x Thermal Blanket & 1x Hot Khichdi to Meera & Kabir at the West Ferry Ghat.',
        optional: false,
        type: 'deliver_npc',
        districtId: 'fogline',
        targetNpcId: 'meera_kabir',
        ...(() => {
          const p = tileCenter(46, 17);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Meera & Kabir',
        requirements: [
          { type: 'blanket', quantity: 1 },
          { type: 'khichdi', quantity: 1 },
        ],
        warmthGain: 38,
        scoreBonus: 350,
        timeBonusSec: 22,
      },
      {
        id: 'obj_m2_harish',
        title: 'Aid Harish & Clear Gates',
        description: 'Deliver 1x Hot Khichdi & 1x Ginger Chai to Harish in East Fogline to clear both gate & bridge.',
        optional: false,
        type: 'deliver_npc',
        districtId: 'fogline',
        targetNpcId: 'harish',
        ...(() => {
          const p = tileCenter(69, 24);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Harish',
        requirements: [
          { type: 'khichdi', quantity: 1 },
          { type: 'chai', quantity: 1 },
        ],
        warmthGain: 37,
        scoreBonus: 380,
        timeBonusSec: 24,
        unlocksObstacleIds: ['north_gate_cart', 'central_bridge_barrier'],
      },
      {
        id: 'obj_m2_opt_wharf',
        title: 'Relight West Ghat Beacon (Optional)',
        description: 'Reignite the cold signal brazier overlooking West Ferry Ghat in Fogline.',
        optional: true,
        type: 'relight_beacon',
        districtId: 'fogline',
        targetBeaconId: 'beacon_fogline_wharf',
        ...(() => {
          const p = tileCenter(50, 26);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Ghat Brazier',
        warmthGain: 10,
        scoreBonus: 260,
        timeBonusSec: 15,
      },
    ],
    nextMissionId: 'mission_3_last_shelter',
  },
  {
    id: 'mission_3_last_shelter',
    number: 3,
    title: 'The Last Shelter',
    subtitle: 'Nayi Roshni Courtyard · The Final Mile',
    districtFocus: 'last_shelter',
    introBriefing:
      'Gale-force cold gusts sweep across eastern Suryanagar. Carry blankets and charcoal to Masterji Dev on the East Terrace, pick up the Emergency Warmth Kit along the shelter avenue, and join Sister Asha at Nayi Roshni Courtyard to ignite the community bonfire!',
    completionSummary:
      'The Grand Bonfire roars inside Nayi Roshni Courtyard! Every district from Old Bazaar to Last Shelter glows with shared warmth tonight.',
    timeLimitSec: 240,
    weather: 'strong_cold_wind',
    weatherLabel: 'Strong Cold Wind',
    weatherAdvisory: 'Headwinds slow exposed lanes; drink Ginger Chai at Raju’s or from your satchel!',
    parDistancePx: 2950,
    spawnTile: { x: 11, y: 27 },
    recommendedLoadout: {
      blanket: 2,
      khichdi: 1,
      chai: 0,
      warmer: 1,
      emergency_kit: 0,
    },
    blockedObstacleIds: [],
    carryoverWarmedDistricts: ['old_bazaar', 'fogline'],
    objectives: [
      {
        id: 'obj_m3_masterji',
        title: 'Warm Masterji Dev',
        description: 'Deliver 1x Thermal Blanket & 1x Charcoal Warmer to Masterji Dev on East Terrace.',
        optional: false,
        type: 'deliver_npc',
        districtId: 'last_shelter',
        targetNpcId: 'masterji_dev',
        ...(() => {
          const p = tileCenter(88, 15);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Masterji Dev',
        requirements: [
          { type: 'blanket', quantity: 1 },
          { type: 'warmer', quantity: 1 },
        ],
        warmthGain: 35,
        scoreBonus: 400,
        timeBonusSec: 24,
      },
      {
        id: 'obj_m3_kit',
        title: 'Collect Shelter Emergency Kit',
        description: 'Pick up the Emergency Warmth Kit cache on Last Shelter North Avenue (fits once satchel lightens!).',
        optional: false,
        type: 'collect_pickup',
        districtId: 'last_shelter',
        targetPickupId: 'pickup_shelter_kit',
        ...(() => {
          const p = tileCenter(85, 25);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Shelter Kit',
        warmthGain: 15,
        scoreBonus: 240,
        timeBonusSec: 15,
      },
      {
        id: 'obj_m3_asha',
        title: 'Ignite the Last Shelter Hearth',
        description: 'Deliver 1x Blanket, 1x Hot Khichdi & 1x Emergency Kit to Sister Asha at Nayi Roshni Courtyard.',
        optional: false,
        type: 'deliver_npc',
        districtId: 'last_shelter',
        targetNpcId: 'sister_asha',
        ...(() => {
          const p = tileCenter(95, 34);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Sister Asha',
        requirements: [
          { type: 'blanket', quantity: 1 },
          { type: 'khichdi', quantity: 1 },
          { type: 'emergency_kit', quantity: 1 },
        ],
        warmthGain: 40,
        scoreBonus: 550,
        timeBonusSec: 30,
        ignitesBonfire: true,
      },
      {
        id: 'obj_m3_opt_beacon',
        title: 'Light Terrace Signal Brazier (Optional)',
        description: 'Ignite the frozen brazier east of Nayi Roshni Courtyard so stragglers spot the hearth.',
        optional: true,
        type: 'relight_beacon',
        districtId: 'last_shelter',
        targetBeaconId: 'beacon_shelter_terrace',
        ...(() => {
          const p = tileCenter(102, 26);
          return { markerX: p.x, markerY: p.y };
        })(),
        markerLabel: 'Terrace Brazier',
        warmthGain: 10,
        scoreBonus: 300,
        timeBonusSec: 15,
      },
    ],
    nextMissionId: null,
  },
];

export function getCampaignMissionById(id: string): CampaignMissionDefinition {
  return CAMPAIGN_MISSIONS.find((m) => m.id === id) ?? CAMPAIGN_MISSIONS[0];
}
