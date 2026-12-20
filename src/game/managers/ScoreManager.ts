import { SUPPLIES } from '../data/supplies';
import type {
  AchievementId,
  CampaignMissionDefinition,
  DistrictId,
  MissionObjectiveDefinition,
  ShiftOutcome,
  ShiftResult,
} from '../types';
import { clamp } from '../../utils/math';

export class ScoreManager {
  private score = 0;
  private deliveryScore = 0;
  private optionalBonusScore = 0;
  private streak = 0;
  private bestStreak = 0;

  constructor(initial?: { score?: number; optionalBonusScore?: number; streak?: number; bestStreak?: number }) {
    this.score = initial?.score ?? 0;
    this.optionalBonusScore = clamp(initial?.optionalBonusScore ?? 0, 0, this.score);
    this.deliveryScore = this.score - this.optionalBonusScore;
    this.streak = initial?.streak ?? 0;
    this.bestStreak = initial?.bestStreak ?? 0;
  }

  public getScore(): number {
    return this.score;
  }

  public getOptionalBonusScore(): number {
    return this.optionalBonusScore;
  }

  public getStreak(): number {
    return this.streak;
  }

  public getBestStreak(): number {
    return this.bestStreak;
  }

  public awardObjective(objective: MissionObjectiveDefinition, relayBonus = 0): number {
    if (objective.type === 'deliver_npc') {
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
    }

    const supplyPoints = (objective.requirements ?? []).reduce(
      (sum, req) => sum + SUPPLIES[req.type].warmthValue * req.quantity,
      0,
    );
    const streakMultiplier = objective.type === 'deliver_npc' ? 1 + (this.streak - 1) * 0.15 : 1;
    const earned = Math.round((objective.scoreBonus + supplyPoints) * streakMultiplier);

    this.score += earned + relayBonus;
    this.optionalBonusScore += relayBonus;
    if (objective.optional) {
      this.optionalBonusScore += earned;
    } else {
      this.deliveryScore += earned;
    }
    return earned + relayBonus;
  }

  public finalizeShift(params: {
    mission: CampaignMissionDefinition;
    outcome: ShiftOutcome;
    deliveriesCompleted: number;
    totalDeliveries: number;
    optionalCompleted: number;
    totalOptional: number;
    warmthPercent: number;
    elapsedSec: number;
    remainingSec: number;
    distanceWalkedPx: number;
    districtWarmth: Record<DistrictId, number>;
    newlyUnlockedAchievements: AchievementId[];
  }): ShiftResult {
    const succeeded =
      params.outcome === 'mission_complete' || params.outcome === 'campaign_complete';

    const distRatio =
      params.distanceWalkedPx > 60
        ? clamp(params.mission.parDistancePx / params.distanceWalkedPx, 0.3, 1.15)
        : 0.75;
    const routeEfficiencyPercent = succeeded
      ? Math.round(clamp(distRatio * 100, 35, 100))
      : Math.round(clamp((params.deliveriesCompleted / Math.max(1, params.totalDeliveries)) * 60, 0, 80));

    const efficiencyBonusScore = succeeded
      ? Math.round((routeEfficiencyPercent / 100) * 320)
      : 0;
    const timeBonusScore = succeeded ? Math.max(0, Math.round(params.remainingSec) * 6) : 0;
    const warmthBonus = Math.round(params.warmthPercent * 3);

    const finalScore = this.score + efficiencyBonusScore + timeBonusScore + warmthBonus;
    this.score = finalScore;

    return {
      missionId: params.mission.id,
      missionNumber: params.mission.number,
      missionTitle: params.mission.title,
      outcome: params.outcome,
      score: finalScore,
      deliveryScore: this.deliveryScore,
      optionalBonusScore: this.optionalBonusScore,
      efficiencyBonusScore,
      timeBonusScore,
      warmthBonusScore: warmthBonus,
      deliveriesCompleted: params.deliveriesCompleted,
      totalDeliveries: params.totalDeliveries,
      optionalCompleted: params.optionalCompleted,
      totalOptional: params.totalOptional,
      warmthPercent: params.warmthPercent,
      elapsedSec: Math.round(params.elapsedSec),
      remainingSec: Math.max(0, Math.round(params.remainingSec)),
      bestStreak: this.bestStreak,
      distanceWalkedPx: Math.round(params.distanceWalkedPx),
      routeEfficiencyPercent,
      newlyUnlockedAchievements: [...params.newlyUnlockedAchievements],
      rank: ScoreManager.computeRank(params.warmthPercent, finalScore, succeeded),
      districtWarmth: { ...params.districtWarmth },
      timestampIso: new Date().toISOString(),
    };
  }

  public static computeRank(warmthPercent: number, score: number, succeeded = true): string {
    if (succeeded && warmthPercent >= 100 && score >= 1650) return 'Beacon of Suryanagar';
    if (succeeded && warmthPercent >= 90) return 'Hearthkeeper';
    if (warmthPercent >= 65) return 'Lantern Bearer';
    if (warmthPercent >= 30) return 'Warmth Courier';
    return 'Night Volunteer';
  }
}
