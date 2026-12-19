import Phaser from 'phaser';
import { ANIM_KEYS, ASSET_KEYS } from '../managers/AssetManifest';
import { getAppServices } from '../managers/ServiceLocator';
import { TILE_SIZE as T } from '../../utils/constants';

const ART = {
  cedar: 0, redCedar: 1, dome: 2, festoon: 3, clay: 4, ochre: 5,
  flowers: 6, spices: 7, lantern: 8, rail: 9,
} as const;

/** Keep the volunteer visible behind tall scenery without affecting collision or route data. */
class Canopies {
  private readonly objects: { sprite: Phaser.GameObjects.Image; halfWidth: number; height: number }[] = [];

  public add(sprite: Phaser.GameObjects.Image, halfWidth: number, height: number): void {
    this.objects.push({ sprite, halfWidth, height });
  }

  public update(x: number, y: number): void {
    for (const { sprite, halfWidth, height } of this.objects) {
      const dx = Math.abs(x - sprite.x) - halfWidth;
      const dy = sprite.y - y;
      const gap = Math.max(dx, -dy, dy - height);
      // A spatial fade also works in Calm mode and stops the moment the player does.
      const alpha = Phaser.Math.Clamp(0.25 + gap * 0.075, 0.25, 1);
      if (sprite.alpha !== alpha) sprite.setAlpha(alpha);
    }
  }
}

function place(scene: Phaser.Scene, frame: number, x: number, base: number, scale = 1) {
  return scene.add.image(x, base, ASSET_KEYS.WINTER_SCENERY, frame)
    .setOrigin(0.5, 1).setScale(scale);
}

function spill(scene: Phaser.Scene, x: number, y: number, scale: number, strength: number) {
  return scene.add.image(x, y, ASSET_KEYS.LIGHT_MASK).setScale(scale)
    .setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a3d).setAlpha(strength);
}

/** Keep the title screen skyline and the playable street in the same architectural style. */
export function dressMarketStreet(scene: Phaser.Scene, width: number, height: number): void {
  const tileTex = scene.textures.get(ASSET_KEYS.TILESET_IMAGE);
  const registerFrame = (name: string, col: number, row: number): void => {
    if (!tileTex.has(name)) {
      tileTex.add(name, 0, col * 16, row * 16, 16, 16);
    }
  };
  registerFrame('menu_cobble', 0, 19);
  registerFrame('menu_sidewalk', 9, 1);
  registerFrame('menu_roof_red_t', 18, 0);
  registerFrame('menu_roof_red_b', 18, 1);
  registerFrame('menu_wall_terra', 7, 19);
  registerFrame('menu_roof_tan_t', 18, 3);
  registerFrame('menu_roof_tan_b', 18, 4);
  registerFrame('menu_wall_sand', 4, 19);

  for (let x = 0, idx = 0; x < width; x += 32, idx++) {
    const isTerra = Math.floor(idx / 4) % 2 === 0;
    const isTall = Math.floor(idx / 6) % 2 === 0;
    const topY = isTall ? height - 224 : height - 192;
    const wallKey = isTerra ? 'menu_wall_terra' : 'menu_wall_sand';
    scene.add
      .image(x, topY, ASSET_KEYS.TILESET_IMAGE, isTerra ? 'menu_roof_red_t' : 'menu_roof_tan_t')
      .setOrigin(0, 0)
      .setScale(2)
      .setAlpha(0.88);
    scene.add
      .image(x, topY + 32, ASSET_KEYS.TILESET_IMAGE, isTerra ? 'menu_roof_red_b' : 'menu_roof_tan_b')
      .setOrigin(0, 0)
      .setScale(2)
      .setAlpha(0.88);
    scene.add
      .image(x, topY + 64, ASSET_KEYS.TILESET_IMAGE, wallKey)
      .setOrigin(0, 0)
      .setScale(2)
      .setAlpha(0.9);
    if (isTall) {
      scene.add
        .image(x, height - 128, ASSET_KEYS.TILESET_IMAGE, wallKey)
        .setOrigin(0, 0)
        .setScale(2)
        .setAlpha(0.9);
    }
    if (idx % 2 === 0) {
      const win = scene.add.sprite(x + 16, height - 114, ASSET_KEYS.WORLD_PROPS, 4).setScale(2);
      if (idx % 4 === 0) {
        win.play(ANIM_KEYS.WINDOW_LIT, true);
      } else {
        win.setFrame(3);
      }
    }
  }

  for (let x = 0; x < width; x += 32) {
    scene.add
      .image(x, height - 96, ASSET_KEYS.TILESET_IMAGE, 'menu_cobble')
      .setOrigin(0, 0)
      .setScale(2);
    scene.add
      .image(x, height - 64, ASSET_KEYS.TILESET_IMAGE, 'menu_cobble')
      .setOrigin(0, 0)
      .setScale(2);
    scene.add
      .image(x, height - 32, ASSET_KEYS.TILESET_IMAGE, 'menu_sidewalk')
      .setOrigin(0, 0)
      .setScale(2);
  }

  for (let x = 0; x < width; x += 192) {
    const roof = height - (x % 384 ? 192 : 224);
    for (const dx of [64, 128]) {
      place(scene, x % 384 ? ART.ochre : ART.clay, x + dx, roof + 70, 2);
    }
    if (x % 384 === 0) {
      place(scene, ART.dome, x + 90, roof + 18, 2);
      spill(scene, x + 90, roof - 2, 1, 0.2);
    }
    place(scene, ART.festoon, x + 90, roof + 89, 2);
  }
  for (const x of [38, width - 46]) place(scene, ART.cedar, x, height - 50, 3);
  place(scene, ART.flowers, 330, height - 69, 2);
  place(scene, ART.spices, width - 332, height - 69, 2);
  for (const x of [330, width - 332]) spill(scene, x, height - 97, 1.5, 0.22);
}

function roofline(scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap, canopies: Canopies) {
  const roofs = map.getLayer('Foreground')!.data;
  const clay = [18, 19, 20];
  const ochre = [99, 100, 101];
  for (const row of roofs) {
    for (const first of row) {
      if (!first || (first.index !== clay[0] && first.index !== ochre[0])) continue;
      const tiles = first.index === clay[0] ? clay : ochre;
      let end = first.x + 1;
      while (row[end]?.index === tiles[1]) end++;
      if (row[end]?.index !== tiles[2]) continue;
      const left = first.x * T;
      const width = (end - first.x + 1) * T;
      const y = first.y * T;
      for (let x = first.x; x <= end; x++) {
        // Retire the original roof surface so it doesn't show through the new cutaway.
        row[x].setVisible(false);
        roofs[first.y + 1][x].setVisible(false);
      }
      // Overlap the last length of shingles so roof ends follow the original footprint.
      for (let i = 0; i < width; i += 64) {
        const x = left + Math.min(i, width - 64) + 32;
        const roof = place(scene, tiles === clay ? ART.clay : ART.ochre, x, y + 35).setDepth(2201);
        canopies.add(roof, 32, 36);
      }
      const mid = left + width / 2;
      if (first.y === 22 || first.y === 28 || first.x === 41) {
        canopies.add(place(scene, ART.dome, mid, y + 11).setDepth(2202), 21, 46);
        spill(scene, mid, y, 0.65, 0.2).setDepth(2203);
      }
      for (const side of [-1, 1]) {
        const x = mid + side * 32;
        place(scene, ART.festoon, x, y + 39).setDepth(2203);
        spill(scene, x + side * 20, y + 29, 0.42, 0.23).setDepth(2204);
        spill(scene, x, y + 53, 0.93, 0.15).setDepth(2);
      }
    }
  }
}

export function dressWinterCity(scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap) {
  const canopies = new Canopies();
  scene.add.image(0, 0, ASSET_KEYS.WINTER_STREETS).setOrigin(0).setDepth(1.5);
  roofline(scene, map, canopies);
  const decorations = map.getLayer('Decorations')!.data;
  const foreground = map.getLayer('Foreground')!.data;
  for (const row of decorations) {
    for (const tile of row) {
      // Root each tree in the original trunk's solid tile. Passers-by render above its roots.
      if (!tile || (tile.index !== 260 && tile.index !== 341)) continue;
      // The original tree is split across two layers, with its crown above the player.
      tile.setVisible(false);
      foreground[tile.y - 1][tile.x].setVisible(false);
      const x = tile.pixelX + 8;
      const y = tile.pixelY + T;
      scene.add.image(x, y, ASSET_KEYS.WINTER_FX, 0).setScale(2, 1).setDepth(4);
      canopies.add(place(scene, tile.index === 260 ? ART.cedar : ART.redCedar, x, y).setDepth(y), 17, 55);
    }
  }
  for (const [x, y, frame] of [
    [5.5, 26, ART.spices], [12.7, 15, ART.flowers], [26, 14, ART.spices],
    [22.9, 45, ART.spices], [43, 17, ART.flowers], [100.5, 33, ART.flowers],
  ]) {
    canopies.add(place(scene, frame, Math.round(x * T), y * T).setDepth(y * T - 5), 18, 36);
    spill(scene, x * T, y * T - 14, 0.73, 0.21).setDepth(y * T - 4);
  }
  // Extra evergreens hug the building ends, leaving the centre of the path clear.
  for (const [x, y] of [[14.5, 25], [5.5, 12], [25.5, 25], [48.5, 15], [88.5, 31], [101.5, 31]]) {
    canopies.add(place(scene, ART.cedar, x * T, y * T).setDepth(2206), 17, 55);
  }

  // The canal runs under both bridge decks. Animate strips in place instead of rewriting
  // hundreds of tile indices every tick. Light reflections use the same low-rate clock.
  const water: Phaser.GameObjects.Image[] = [];
  for (let y = 1; y < map.height - 1; y += 4) {
    water.push(scene.add.image(54 * T, y * T, ASSET_KEYS.CANAL, 0).setOrigin(0).setDepth(0.5));
  }
  for (const y of [50, 53]) {
    for (const x of [56, 58]) place(scene, ART.rail, x * T, y * T).setDepth(8);
  }
  const reflections: Phaser.GameObjects.Image[] = [];
  for (const [x, y] of [[54.5, 50], [59.5, 50], [54.5, 54.5], [59.5, 54.5], [54.5, 29], [59.5, 29]]) {
    const cx = x * T, cy = y * T;
    place(scene, ART.lantern, cx, cy).setDepth(cy);
    spill(scene, cx, cy - 30, 0.85, 0.4).setDepth(cy + 1);
    spill(scene, cx, cy, 1.18, 0.31).setDepth(2);
    const below = y === 54.5;
    const reflection = scene.add.image(cx, cy + (below ? 16 : -59), ASSET_KEYS.WINTER_FX, 5)
      .setScale(1, 2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.57).setDepth(0.8);
    reflections.push(reflection);
  }
  const { saveManager } = getAppServices();
  let phase = 0;
  const waterAnimTimer = scene.time.addEvent({
    delay: 210, loop: true,
    callback: () => {
      if (saveManager.isReducedMotion()) return;
      phase = (phase + 1) % 6;
      water.forEach((strip, i) => strip.setFrame((phase + i * 2) % 6));
      reflections.forEach((light, i) => {
        light.setFlipX((phase + i) % 2 === 0).setAlpha(0.54 + 0.12 * Math.sin(i + phase));
      });
    },
  });
  return { waterAnimTimer, canopies };
}
