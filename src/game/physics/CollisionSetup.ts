import Phaser from 'phaser';
import type { NpcEntity } from '../entities/NpcEntity';
import type { Player } from '../entities/Player';
import type { ObstacleCartProp } from '../entities/WorldProp';

export function setupWorldCollisions(
  scene: Phaser.Scene,
  player: Player,
  collisionLayer: Phaser.Tilemaps.TilemapLayer,
  npcs: NpcEntity[],
  obstacles: ObstacleCartProp[],
  mapWidthPx: number,
  mapHeightPx: number,
): void {
  scene.physics.world.setBounds(0, 0, mapWidthPx, mapHeightPx);

  collisionLayer.setCollision([1]);
  scene.physics.add.collider(player, collisionLayer);

  for (const npc of npcs) {
    scene.physics.add.collider(player, npc);
  }
  for (const obstacle of obstacles) {
    scene.physics.add.collider(player, obstacle);
  }
}
