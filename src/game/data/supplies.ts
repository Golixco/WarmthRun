import type { SatchelLoadout, SupplyItem, SupplyType } from '../types';

export const SUPPLIES: Record<SupplyType, SupplyItem> = {
  blanket: {
    id: 'blanket',
    name: 'Thermal Blanket',
    shortName: 'Blanket',
    weight: 2,
    warmthValue: 120,
    iconFrame: 0,
    description: 'Heavy woven wool blanket built for freezing riverside nights.',
    accentHex: 0xe68a2e,
  },
  khichdi: {
    id: 'khichdi',
    name: 'Hot Khichdi Dabba',
    shortName: 'Khichdi',
    weight: 1,
    warmthValue: 95,
    iconFrame: 1,
    description: 'Steaming 3-tier steel tiffin of spiced rice, lentils, and ghee.',
    accentHex: 0x8ec4db,
  },
  chai: {
    id: 'chai',
    name: 'Ginger Chai Flask',
    shortName: 'Chai',
    weight: 1,
    warmthValue: 80,
    iconFrame: 2,
    description: 'Spiced adrak chai that warms hands and restores brisk-walk energy.',
    accentHex: 0xffb74d,
  },
  warmer: {
    id: 'warmer',
    name: 'Charcoal Handwarmer',
    shortName: 'Warmer',
    weight: 1,
    warmthValue: 85,
    iconFrame: 3,
    description: 'Slow-burning brass pocket brazier & knit wool winter essential.',
    accentHex: 0xffd166,
  },
  emergency_kit: {
    id: 'emergency_kit',
    name: 'Emergency Warmth Kit',
    shortName: 'Emg Kit',
    weight: 1,
    warmthValue: 165,
    iconFrame: 16,
    description: 'Vacuum-sealed mylar blanket, heat packs & medical frost salve.',
    accentHex: 0xff7b6b,
  },
};

export const SUPPLY_LIST: SupplyItem[] = [
  SUPPLIES.blanket,
  SUPPLIES.khichdi,
  SUPPLIES.chai,
  SUPPLIES.warmer,
  SUPPLIES.emergency_kit,
];

export function createEmptyLoadout(): SatchelLoadout {
  return {
    blanket: 0,
    khichdi: 0,
    chai: 0,
    warmer: 0,
    emergency_kit: 0,
  };
}

export function createDefaultStarterLoadout(): SatchelLoadout {
  // Total weight = 1*2 + 2*1 + 1*1 + 1*1 = 6 (balanced Mission 1 & Old Bazaar starter pack)
  return {
    blanket: 1,
    khichdi: 2,
    chai: 1,
    warmer: 1,
    emergency_kit: 0,
  };
}
