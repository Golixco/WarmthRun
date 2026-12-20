import { createEmptyLoadout, SUPPLIES, SUPPLY_LIST } from '../data/supplies';
import type { MissionRequirement, SatchelLoadout, SupplyType } from '../types';
import { SATCHEL_MAX_WEIGHT } from '../../utils/constants';

export class InventoryManager {
  private readonly maxWeight: number;
  private counts: SatchelLoadout;

  constructor(initial?: Partial<SatchelLoadout>, maxWeight = SATCHEL_MAX_WEIGHT) {
    this.maxWeight = maxWeight;
    this.counts = createEmptyLoadout();
    if (initial) {
      for (const item of SUPPLY_LIST) {
        const qty = Math.max(0, Math.floor(initial[item.id] ?? 0));
        for (let i = 0; i < qty; i++) {
          this.addItem(item.id);
        }
      }
    }
  }

  public getMaxWeight(): number {
    return this.maxWeight;
  }

  public getCount(type: SupplyType): number {
    return this.counts[type];
  }

  public getUsedWeight(): number {
    return SUPPLY_LIST.reduce(
      (sum, item) => sum + this.counts[item.id] * SUPPLIES[item.id].weight,
      0,
    );
  }

  public getRemainingWeight(): number {
    return Math.max(0, this.maxWeight - this.getUsedWeight());
  }

  public canAdd(type: SupplyType, qty = 1): boolean {
    if (qty <= 0) return false;
    return this.getUsedWeight() + SUPPLIES[type].weight * qty <= this.maxWeight;
  }

  public addItem(type: SupplyType, qty = 1): boolean {
    if (!this.canAdd(type, qty)) return false;
    this.counts[type] += qty;
    return true;
  }

  public removeItem(type: SupplyType, qty = 1): boolean {
    if (qty <= 0 || this.counts[type] < qty) return false;
    this.counts[type] -= qty;
    return true;
  }

  public hasRequirements(requirements: MissionRequirement[]): boolean {
    return requirements.every((req) => this.counts[req.type] >= req.quantity);
  }

  public getMissingRequirements(requirements: MissionRequirement[]): MissionRequirement[] {
    const missing: MissionRequirement[] = [];
    for (const req of requirements) {
      const deficit = req.quantity - this.counts[req.type];
      if (deficit > 0) {
        missing.push({ type: req.type, quantity: deficit });
      }
    }
    return missing;
  }

  /** A failed quick pack must leave the courier's existing loadout intact. */
  public packMissing(requirements: MissionRequirement[]): boolean {
    const missing = this.getMissingRequirements(requirements);
    const weight = missing.reduce((total, req) => total + req.quantity * SUPPLIES[req.type].weight, 0);
    if (weight > this.getRemainingWeight()) return false;
    for (const req of missing) this.addItem(req.type, req.quantity);
    return true;
  }

  public consumeRequirements(requirements: MissionRequirement[]): boolean {
    if (!this.hasRequirements(requirements)) return false;
    for (const req of requirements) {
      this.counts[req.type] -= req.quantity;
    }
    return true;
  }

  public clear(): void {
    this.counts = createEmptyLoadout();
  }

  public getSnapshot(): SatchelLoadout {
    return { ...this.counts };
  }
}
