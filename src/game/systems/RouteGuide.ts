import Phaser from 'phaser';
import { TILE_SIZE } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { MissionObjectiveDefinition } from '../types';
import type { BuiltWorld } from './WorldMapBuilder';
import { RouteField } from './RouteField';

export class RouteGuide {
  private readonly field: RouteField;
  private readonly dots: Phaser.GameObjects.Image[];
  private readonly width: number;
  private lastRoute = '';
  private lastTile = -1;
  private path: number[] = [];

  public get routeTiles(): readonly number[] {
    return this.path;
  }

  constructor(scene: Phaser.Scene, private readonly world: BuiltWorld) {
    this.width = world.map.width;
    const tiles = world.collisionLayer.layer.data.flatMap(row => row.map(t => t?.index === 1 ? 1 : 0));
    this.field = new RouteField(this.width, tiles);
    this.dots = Array.from({ length: 8 }, (_, i) =>
      scene.add.image(0, 0, ASSET_KEYS.WINTER_FX, 4)
        .setAlpha(0.96 - i * 0.082)
        .setDepth(5).setVisible(false),
    );
  }

  private index(x: number, y: number): number {
    return Math.floor(y / TILE_SIZE) * this.width + Math.floor(x / TILE_SIZE);
  }

  public update(x: number, y: number, target: MissionObjectiveDefinition | null) {
    const barriers = this.world.obstacles.filter(o => o.visible && !o.isCleared());
    const route = [target?.id, ...barriers.map(o => o.obstacleId)].join('|');
    const tile = this.index(x, y + 4);
    if (this.lastRoute !== route) {
      this.lastRoute = route;
      this.lastTile = -1;
      if (target) {
        const blocked = new Set(this.world.npcs.map(n => this.index(n.x, n.y)));
        for (const prop of barriers) {
          const { column, firstRow, rows } = prop.footprint;
          for (let y = firstRow; y < firstRow + rows; y++) blocked.add(y * this.width + column);
        }
        this.field.build(this.index(target.markerX, target.markerY), blocked);
      }
    }
    if (this.lastTile !== tile) {
      this.lastTile = tile;
      this.path = target ? this.field.trace(tile, this.field.steps(tile)) : [];
      this.dots.forEach((dot, i) => {
        const next = this.path[i + 1];
        dot.setVisible(next !== undefined && this.field.steps(next) > 0);
        if (dot.visible) dot.setPosition((next % this.width + 0.5) * TILE_SIZE,
          (Math.floor(next / this.width) + 0.5) * TILE_SIZE);
      });
    }
    if (!target || !this.path.length) return null;
    const next = this.path[Math.min(1, this.path.length - 1)];
    return {
      x: (next % this.width + 0.5) * TILE_SIZE,
      y: (Math.floor(next / this.width) + 0.5) * TILE_SIZE,
      distance: this.field.steps(tile),
    };
  }
}
