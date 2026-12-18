import type { DistrictDefinition, DistrictId } from '../types';
import { PALETTE, PALETTE_CSS, TILE_SIZE } from '../../utils/constants';

export const DISTRICTS: Record<DistrictId, DistrictDefinition> = {
  old_bazaar: {
    id: 'old_bazaar',
    name: 'Old Bazaar',
    subtitle: 'Market Lanes & Seva Kendra',
    description:
      'Narrow sandstone alleys, shuttered spice shops, Raju’s steaming chai stall, and the volunteer supply depot.',
    startTileX: 0,
    endTileX: 36,
    baseFogAlpha: 0.24,
    accentColor: PALETTE.SAFFRON,
    accentCss: PALETTE_CSS.SAFFRON,
  },
  fogline: {
    id: 'fogline',
    name: 'Fogline',
    subtitle: 'Surya Canal & Riverside Ghats',
    description:
      'Dense icy winter mist rising over stone steps, canal bridges, and alternate alley routes.',
    startTileX: 37,
    endTileX: 74,
    baseFogAlpha: 0.64,
    accentColor: PALETTE.FROST_BLUE,
    accentCss: PALETTE_CSS.FROST_BLUE,
  },
  last_shelter: {
    id: 'last_shelter',
    name: 'Last Shelter',
    subtitle: 'Nayi Roshni Courtyard',
    description:
      'East terrace tenements and the community night shelter waiting for its hearth bonfire to ignite.',
    startTileX: 75,
    endTileX: 111,
    baseFogAlpha: 0.44,
    accentColor: PALETTE.GOLD,
    accentCss: PALETTE_CSS.GOLD,
  },
};

export const DISTRICT_ORDER: DistrictId[] = ['old_bazaar', 'fogline', 'last_shelter'];

export function getDistrictAtWorldX(worldX: number): DistrictDefinition {
  const tileX = Math.floor(worldX / TILE_SIZE);
  if (tileX >= DISTRICTS.last_shelter.startTileX) return DISTRICTS.last_shelter;
  if (tileX >= DISTRICTS.fogline.startTileX) return DISTRICTS.fogline;
  return DISTRICTS.old_bazaar;
}
