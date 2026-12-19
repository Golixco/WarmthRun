import { INTERACT_RADIUS_PX } from '../../utils/constants';
import { SUPPLIES } from '../data/supplies';
import { distanceBetween } from '../../utils/math';
import type { NpcEntity } from '../entities/NpcEntity';
import type { Player } from '../entities/Player';
import type { BeaconProp, PickupProp } from '../entities/WorldProp';
import type { BuiltWorld } from './WorldMapBuilder';

export interface InteractionTarget {
  kind: 'npc' | 'depot' | 'chai' | 'pickup' | 'beacon';
  npc?: NpcEntity;
  pickup?: PickupProp;
  beacon?: BeaconProp;
  label: string;
  x: number;
  y: number;
}

export class InteractionSystem {
  private readonly world: BuiltWorld;
  private currentTarget: InteractionTarget | null = null;

  constructor(world: BuiltWorld) {
    this.world = world;
  }

  public evaluateNearest(player: Player): InteractionTarget | null {
    let best: InteractionTarget | null = null;
    let bestDist = INTERACT_RADIUS_PX;

    for (const pickup of this.world.pickups) {
      if (pickup.isCollected()) continue;
      const dist = distanceBetween(player.x, player.y, pickup.x, pickup.y);
      if (dist <= bestDist) {
        bestDist = dist;
        const supply = SUPPLIES[pickup.supplyType];
        best = {
          kind: 'pickup',
          pickup,
          label: `[E] Collect ${pickup.quantity}x ${supply.shortName}`,
          x: pickup.x,
          y: pickup.y,
        };
      }
    }

    for (const beacon of this.world.beacons) {
      if (beacon.isLit()) continue;
      const dist = distanceBetween(player.x, player.y, beacon.x, beacon.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = {
          kind: 'beacon',
          beacon,
          label: `[E] Light ${beacon.label}`,
          x: beacon.x,
          y: beacon.y,
        };
      }
    }

    for (const npc of this.world.npcs) {
      const dist = distanceBetween(player.x, player.y, npc.x, npc.y);
      if (dist <= bestDist) {
        bestDist = dist;
        const kind =
          npc.def.vendorKind === 'depot'
            ? 'depot'
            : npc.def.vendorKind === 'chai'
              ? 'chai'
              : 'npc';
        const label =
          kind === 'depot'
            ? '[E] Restock Satchel at Seva Kendra'
            : kind === 'chai'
              ? '[E] Refill Ginger Chai & Boost'
              : `[E] Speak with ${npc.def.name}`;
        best = { kind, npc, label, x: npc.x, y: npc.y };
      }
    }

    const depotDist = distanceBetween(
      player.x,
      player.y,
      this.world.depotZonePos.x,
      this.world.depotZonePos.y,
    );
    if (!best && depotDist <= INTERACT_RADIUS_PX + 10) {
      best = {
        kind: 'depot',
        label: '[E] Open Seva Kendra Supply Depot',
        x: this.world.depotZonePos.x,
        y: this.world.depotZonePos.y,
      };
    }

    const chaiDist = distanceBetween(
      player.x,
      player.y,
      this.world.chaiZonePos.x,
      this.world.chaiZonePos.y,
    );
    if (!best && chaiDist <= INTERACT_RADIUS_PX + 8) {
      best = {
        kind: 'chai',
        label: "[E] Refill Chai at Raju's Stall",
        x: this.world.chaiZonePos.x,
        y: this.world.chaiZonePos.y,
      };
    }

    for (const npc of this.world.npcs) {
      npc.updateBadge(player.x, player.y, npc === best?.npc);
    }

    this.currentTarget = best;
    return best;
  }

  public getCurrentTarget(): InteractionTarget | null {
    return this.currentTarget;
  }
}
