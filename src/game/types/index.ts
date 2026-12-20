export type DistrictId = 'old_bazaar' | 'fogline' | 'last_shelter';

export type SupplyType = 'blanket' | 'khichdi' | 'chai' | 'warmer' | 'emergency_kit';

export type Direction = 'down' | 'left' | 'right' | 'up';

export type WeatherCondition =
  | 'normal_night'
  | 'dense_fog'
  | 'strong_cold_wind'
  | 'limited_visibility';

export type AchievementId =
  | 'first_delivery'
  | 'helping_hand'
  | 'fog_navigator'
  | 'warmth_keeper'
  | 'city_guardian';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  iconFrame: number;
}

export type ShiftOutcome = 'mission_complete' | 'campaign_complete' | 'dawn_reached' | 'aborted';

export interface SupplyItem {
  id: SupplyType;
  name: string;
  shortName: string;
  weight: number;
  warmthValue: number;
  iconFrame: number;
  description: string;
  accentHex: number;
}

export type SatchelLoadout = Record<SupplyType, number>;

export interface MissionRequirement {
  type: SupplyType;
  quantity: number;
}

export interface MissionDefinition {
  id: string;
  npcId: string;
  districtId: DistrictId;
  title: string;
  summary: string;
  requirements: MissionRequirement[];
  warmthGain: number;
  scoreBonus: number;
  timeBonusSec: number;
  priorityOrder: number;
  unlocksObstacleId?: string;
  ignitesBonfire?: boolean;
}

export type ObjectiveType = 'deliver_npc' | 'collect_pickup' | 'relight_beacon';

export interface MissionObjectiveDefinition {
  id: string;
  title: string;
  description: string;
  optional: boolean;
  type: ObjectiveType;
  districtId: DistrictId;
  targetNpcId?: string;
  targetPickupId?: string;
  targetBeaconId?: string;
  markerX: number;
  markerY: number;
  markerLabel: string;
  requirements?: MissionRequirement[];
  warmthGain: number;
  scoreBonus: number;
  timeBonusSec: number;
  unlocksObstacleIds?: string[];
  ignitesBonfire?: boolean;
}

export interface CampaignMissionDefinition {
  relay: { start: string; finish: string; seconds: number; points: number };
  id: string;
  number: number;
  title: string;
  subtitle: string;
  districtFocus: DistrictId;
  introBriefing: string;
  completionSummary: string;
  timeLimitSec: number;
  weather: WeatherCondition;
  weatherLabel: string;
  weatherAdvisory: string;
  parDistancePx: number;
  spawnTile: { x: number; y: number };
  recommendedLoadout: SatchelLoadout;
  blockedObstacleIds: string[];
  carryoverWarmedDistricts: DistrictId[];
  objectives: MissionObjectiveDefinition[];
  nextMissionId: string | null;
}

export interface CampaignResumeState {
  relayDeadline?: number;
  relayWon?: boolean;
  missionId: string;
  playerX?: number;
  playerY?: number;
  optionalBonusScore?: number;
  activeRunId?: string | null;
  elapsedSec: number;
  remainingSec: number;
  score: number;
  streak: number;
  bestStreak: number;
  distanceWalkedPx: number;
  loadout: SatchelLoadout;
  completedObjectiveIds: string[];
  collectedPickupIds: string[];
  litBeaconIds: string[];
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: string;
  districtId: DistrictId;
  spriteRow: number;
  portraitFrame: number;
  isVendor?: boolean;
  vendorKind?: 'depot' | 'chai';
  greetingLines: string[];
  waitingHint: string;
  postDeliveryLines: string[];
  reactionToast: string;
}

export interface DistrictDefinition {
  id: DistrictId;
  name: string;
  subtitle: string;
  description: string;
  startTileX: number;
  endTileX: number;
  baseFogAlpha: number;
  accentColor: number;
  accentCss: string;
}

export interface WarmthRippleEvent {
  x: number;
  y: number;
  districtId: DistrictId;
  npcId: string;
  missionId: string;
  newWarmthPercent: number;
  districtComplete: boolean;
  unlockedShortcut: boolean;
  ignitedBonfire: boolean;
}

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export interface ShiftResult {
  missionId: string;
  missionNumber: number;
  missionTitle: string;
  outcome: ShiftOutcome;
  score: number;
  deliveryScore: number;
  optionalBonusScore: number;
  efficiencyBonusScore: number;
  timeBonusScore: number;
  warmthBonusScore?: number;
  deliveriesCompleted: number;
  totalDeliveries: number;
  optionalCompleted: number;
  totalOptional: number;
  warmthPercent: number;
  elapsedSec: number;
  remainingSec: number;
  bestStreak: number;
  distanceWalkedPx: number;
  routeEfficiencyPercent: number;
  newlyUnlockedAchievements: AchievementId[];
  rank: string;
  districtWarmth: Record<DistrictId, number>;
  timestampIso: string;
  cloudStatusMessage?: string;
}

export interface SaveData {
  version: number;
  introSeen: boolean;
  volunteerName: string;
  reducedMotion: boolean;
  bestScore: number;
  bestWarmthPercent: number;
  shiftsCompleted: number;
  totalDeliveriesLifetime: number;
  unlockedMissionIds: string[];
  completedMissionIds: string[];
  completedObjectiveIds: string[];
  missionBestScores: Record<string, number>;
  unlockedAchievements: AchievementId[];
  audioSettings: AudioSettings;
  lastLoadout: SatchelLoadout;
  activeCampaign: CampaignResumeState | null;
  lastShiftResult: ShiftResult | null;
}

export interface LeaderboardEntry {
  id: string;
  volunteerName: string;
  missionId?: string;
  missionTitle?: string;
  score: number;
  warmthPercent: number;
  achievementsCount?: number;
  rank: string;
  recordedAtIso: string;
  source: 'local' | 'aws';
}

export interface GameplayInitData {
  missionId?: string;
  loadout?: SatchelLoadout;
  fromHub?: boolean;
  resumeCampaign?: boolean;
}
