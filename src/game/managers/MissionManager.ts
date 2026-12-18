import { DISTRICT_ORDER } from '../data/districts';
import { getCampaignMissionById } from '../data/missions';
import type {
  CampaignMissionDefinition,
  DistrictId,
  MissionObjectiveDefinition,
} from '../types';
import { clamp } from '../../utils/math';

export interface ObjectiveProgress {
  objectiveId: string;
  completed: boolean;
  completedAtSec: number | null;
}

export class MissionManager {
  private readonly mission: CampaignMissionDefinition;
  private readonly progressMap: Map<string, ObjectiveProgress>;

  constructor(
    missionIdOrDef: string | CampaignMissionDefinition = 'mission_1_first_light',
    preCompletedObjectiveIds: string[] = [],
  ) {
    this.mission =
      typeof missionIdOrDef === 'string'
        ? getCampaignMissionById(missionIdOrDef)
        : missionIdOrDef;

    const doneSet = new Set(preCompletedObjectiveIds);
    this.progressMap = new Map(
      this.mission.objectives.map((obj) => [
        obj.id,
        {
          objectiveId: obj.id,
          completed: doneSet.has(obj.id),
          completedAtSec: doneSet.has(obj.id) ? 0 : null,
        },
      ]),
    );
  }

  public getMission(): CampaignMissionDefinition {
    return this.mission;
  }

  public getAllObjectives(): MissionObjectiveDefinition[] {
    return this.mission.objectives;
  }

  public getActiveObjectives(): MissionObjectiveDefinition[] {
    return this.mission.objectives.filter((obj) => !this.isCompleted(obj.id));
  }

  public getRequiredObjectives(): MissionObjectiveDefinition[] {
    return this.mission.objectives.filter((obj) => !obj.optional);
  }

  public getOptionalObjectives(): MissionObjectiveDefinition[] {
    return this.mission.objectives.filter((obj) => obj.optional);
  }

  public getObjectiveForNpc(npcId: string): MissionObjectiveDefinition | undefined {
    return this.mission.objectives.find((o) => o.type === 'deliver_npc' && o.targetNpcId === npcId);
  }

  public getObjectiveForPickup(pickupId: string): MissionObjectiveDefinition | undefined {
    return this.mission.objectives.find(
      (o) => o.type === 'collect_pickup' && o.targetPickupId === pickupId,
    );
  }

  public getObjectiveForBeacon(beaconId: string): MissionObjectiveDefinition | undefined {
    return this.mission.objectives.find(
      (o) => o.type === 'relight_beacon' && o.targetBeaconId === beaconId,
    );
  }

  public isCompleted(objectiveId: string): boolean {
    return Boolean(this.progressMap.get(objectiveId)?.completed);
  }

  public completeObjective(
    objectiveId: string,
    elapsedSec: number,
  ): MissionObjectiveDefinition | null {
    const def = this.mission.objectives.find((o) => o.id === objectiveId);
    const prog = this.progressMap.get(objectiveId);
    if (!def || !prog || prog.completed) return null;
    prog.completed = true;
    prog.completedAtSec = elapsedSec;
    return def;
  }

  public getCompletedObjectiveIds(): string[] {
    return [...this.progressMap.values()]
      .filter((p) => p.completed)
      .map((p) => p.objectiveId);
  }

  public getRequiredCompletedCount(): number {
    return this.getRequiredObjectives().filter((o) => this.isCompleted(o.id)).length;
  }

  public getTotalRequiredCount(): number {
    return this.getRequiredObjectives().length;
  }

  public getOptionalCompletedCount(): number {
    return this.getOptionalObjectives().filter((o) => this.isCompleted(o.id)).length;
  }

  public getTotalOptionalCount(): number {
    return this.getOptionalObjectives().length;
  }

  public getDeliveriesCompletedCount(): number {
    return this.mission.objectives.filter(
      (o) => o.type === 'deliver_npc' && this.isCompleted(o.id),
    ).length;
  }

  public getTotalDeliveriesCount(): number {
    return this.mission.objectives.filter((o) => o.type === 'deliver_npc').length;
  }

  public isRequiredComplete(): boolean {
    return this.getRequiredCompletedCount() === this.getTotalRequiredCount();
  }

  public isAllObjectivesComplete(): boolean {
    return this.getCompletedObjectiveIds().length === this.mission.objectives.length;
  }

  public getNextPriorityObjective(): MissionObjectiveDefinition | null {
    const activeReq = this.mission.objectives.find(
      (o) => !o.optional && !this.isCompleted(o.id),
    );
    if (activeReq) return activeReq;
    return this.getActiveObjectives()[0] ?? null;
  }

  public getWarmthPercent(): number {
    const total = this.mission.objectives.reduce((sum, o) => sum + o.warmthGain, 0);
    if (total <= 0) return 0;
    const gained = this.mission.objectives
      .filter((o) => this.isCompleted(o.id))
      .reduce((sum, o) => sum + o.warmthGain, 0);
    return Math.round(clamp((gained / total) * 100, 0, 100));
  }

  public getDistrictWarmthPercent(districtId: DistrictId): number {
    const list = this.mission.objectives.filter((o) => o.districtId === districtId);
    if (list.length === 0) {
      return this.mission.carryoverWarmedDistricts.includes(districtId) ? 100 : 0;
    }
    const done = list.filter((o) => this.isCompleted(o.id)).length;
    return Math.round((done / list.length) * 100);
  }

  public getAllDistrictWarmth(): Record<DistrictId, number> {
    const out = {} as Record<DistrictId, number>;
    for (const id of DISTRICT_ORDER) {
      out[id] = this.getDistrictWarmthPercent(id);
    }
    return out;
  }
}
