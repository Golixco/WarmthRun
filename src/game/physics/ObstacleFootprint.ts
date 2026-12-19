import { TILE_SIZE } from '../../utils/constants';

/** The bridge uses two timber sprites but blocks one continuous four-tile crossing. */
export function obstacleFootprint(id: string, markerX: number, markerY: number) {
  return {
    column: Math.floor(markerX / TILE_SIZE),
    firstRow: Math.floor(markerY / TILE_SIZE) - 1,
    rows: id === 'central_bridge_barrier' ? 4 : 3,
  };
}
