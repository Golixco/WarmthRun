import Phaser from 'phaser';
import { TILE_SIZE } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { GameplayScene, HudSnapshot } from '../scenes/GameplayScene';

type Layers = ReturnType<GameplayScene['getMinimapLayers']>;
const SIZE = 180;
const RADIUS = SIZE / 2;
const UNIT = 8; // Half-size tiles retain the original street and roof patterns.
const FACING = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };

/** A north-up street plan. The live path comes from the same search as the street lights. */
export class Minimap {
  private readonly plane = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly streets = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private lastPath?: readonly number[];
  private lastX = NaN;
  private lastY = NaN;
  private lastFacing = '';
  private modal = false;
  private paused = false;

  constructor(scene: Phaser.Scene, private readonly layers: Layers) {
    this.plane.id = 'minimap-plane';
    this.canvas.id = 'minimap';
    this.canvas.setAttribute('role', 'img');
    this.canvas.width = this.canvas.height = SIZE * 2;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.scale(2, 2);
    this.ctx.translate(RADIUS, RADIUS);
    this.ctx.imageSmoothingEnabled = false;
    this.bakeStreets(scene);
    this.plane.append(this.canvas);
    document.body.append(this.plane);

    const pause = () => { this.paused = true; this.plane.hidden = true; };
    const resume = () => { this.paused = false; this.plane.hidden = this.modal; };
    scene.events.on(Phaser.Scenes.Events.PAUSE, pause);
    scene.events.on(Phaser.Scenes.Events.RESUME, resume);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.PAUSE, pause);
      scene.events.off(Phaser.Scenes.Events.RESUME, resume);
      this.plane.remove();
    });
  }

  public setLayout(modal: boolean, withPad: boolean): void {
    this.modal = modal;
    this.plane.hidden = this.paused || modal;
    this.plane.classList.toggle('with-pad', withPad);
  }

  // Build one miniature from the same atlas and layer order as the world. Only
  // the crop, live barriers, route and markers change as the courier moves.
  private bakeStreets(scene: Phaser.Scene): void {
    const { map, groundLayer, roadsLayer, buildingBaseLayer, decorationsLayer, foregroundLayer, scenery } = this.layers;
    this.streets.width = map.width * UNIT;
    this.streets.height = map.height * UNIT;
    const ctx = this.streets.getContext('2d')!;
    const image = (key: string) => scene.textures.get(key).getSourceImage() as HTMLImageElement;
    const tiles = image(ASSET_KEYS.TILESET_IMAGE);
    const atlas = map.tilesets[0];
    const paint = (layer: Phaser.Tilemaps.TilemapLayer) => {
      for (const row of layer.layer.data) {
        for (const tile of row) {
          if (!tile?.visible || tile.index < 1) continue;
          const source = atlas.getTileTextureCoordinates(tile.index) as { x: number; y: number } | null;
          if (source) ctx.drawImage(tiles, source.x, source.y, TILE_SIZE, TILE_SIZE,
            tile.x * UNIT, tile.y * UNIT, UNIT, UNIT);
        }
      }
    };
    paint(groundLayer);
    paint(roadsLayer);
    ctx.drawImage(image(ASSET_KEYS.WINTER_STREETS), 0, 0, this.streets.width, this.streets.height);
    // Frost-blue road wash keeps junctions distinct from the dark paving.
    ctx.fillStyle = '#8ec4db45';
    for (const row of roadsLayer.layer.data) {
      for (const tile of row) {
        if (tile?.index > 0) ctx.fillRect(tile.x * UNIT, tile.y * UNIT, UNIT, UNIT);
      }
    }
    paint(buildingBaseLayer);
    paint(decorationsLayer);
    paint(foregroundLayer);
    const sprites = image(ASSET_KEYS.WINTER_SCENERY);
    const scale = UNIT / TILE_SIZE;
    for (const sprite of scenery) {
      const frame = sprite.frame;
      ctx.drawImage(sprites, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
        Math.round((sprite.x - sprite.displayWidth * sprite.originX) * scale),
        Math.round((sprite.y - sprite.displayHeight * sprite.originY) * scale),
        sprite.displayWidth * scale, sprite.displayHeight * scale);
    }
    ctx.fillStyle = '#0b102126';
    ctx.fillRect(0, 0, this.streets.width, this.streets.height);
  }

  public render(snap: HudSnapshot): void {
    if (this.plane.hidden) return;
    const px = Math.round(snap.playerX * UNIT / TILE_SIZE);
    const py = Math.round(snap.playerY * UNIT / TILE_SIZE);
    if (this.lastX === px && this.lastY === py && this.lastFacing === snap.facing &&
        this.lastPath === snap.routeTiles) return;
    this.lastX = px;
    this.lastY = py;
    this.lastFacing = snap.facing;
    this.lastPath = snap.routeTiles;

    const ctx = this.ctx;
    ctx.clearRect(-RADIUS, -RADIUS, SIZE, SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, RADIUS - 5, 0, Phaser.Math.TAU);
    ctx.fillStyle = '#0b1021';
    ctx.fill();
    this.stroke('#0b1021', 9);
    this.stroke('#ffd166', 4);
    this.stroke('#a34d3b', 1);
    ctx.beginPath();
    ctx.arc(0, 0, RADIUS - 9, 0, Phaser.Math.TAU);
    ctx.clip();
    ctx.drawImage(this.streets, -px, -py);
    for (const obstacle of this.layers.obstacles) {
      if (!obstacle.visible || obstacle.isCleared()) continue;
      const { column, firstRow, rows } = obstacle.footprint;
      ctx.fillStyle = '#ff816b';
      ctx.fillRect(column * UNIT - px, firstRow * UNIT - py, UNIT, rows * UNIT);
    }
    ctx.lineJoin = 'bevel';
    ctx.lineCap = 'square';
    const width = this.layers.map.width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (const tile of snap.routeTiles) {
      ctx.lineTo((tile % width + 0.5) * UNIT - px, (Math.floor(tile / width) + 0.5) * UNIT - py);
    }
    this.stroke('#0b1021', 7);
    this.stroke('#e68a2e', 4);
    this.stroke('#fff2bd', 2);
    ctx.restore();

    const goal = snap.trackedObjective;
    if (goal) {
      const dx = goal.markerX * UNIT / TILE_SIZE - px;
      const dy = goal.markerY * UNIT / TILE_SIZE - py;
      this.destination(dx, dy);
    }
    this.canvas.setAttribute('aria-label', goal ? 'Mission route to ' + goal.markerLabel : 'Street map');
    this.arrow(0, 0, FACING[snap.facing], '#e2fcff');
  }

  private destination(dx: number, dy: number): void {
    const distance = Math.hypot(dx, dy);
    const extent = distance / (RADIUS - 23);
    if (extent > 1) {
      this.arrow(dx / extent, dy / extent,
        Math.atan2(dy, dx) + Phaser.Math.PI_OVER_2, '#ffd166');
      return;
    }
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    if (distance < 14) {
      // At the recipient, frame the player instead of hiding the pin under their arrow.
      ctx.rotate(Math.PI / 4);
      ctx.rect(-12, -12, 24, 24);
    } else {
      ctx.translate(dx, dy);
      ctx.rotate(Math.PI / 4);
      ctx.rect(-6, -6, 12, 12);
      ctx.fillStyle = '#fff2bd';
      ctx.fill();
    }
    this.stroke('#382034', 7);
    this.stroke('#ffb74d', 4);
    ctx.restore();
  }

  private arrow(x: number, y: number, angle: number, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-2, -10);
    ctx.lineTo(2, -10);
    for (let i = 1; i <= 4; i++) {
      ctx.lineTo(i * 2, i * 4 - 10);
      ctx.lineTo(i * 2 + 2, i * 4 - 10);
    }
    ctx.lineTo(10, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-10, 9);
    for (let i = 4; i >= 1; i--) {
      ctx.lineTo(-i * 2 - 2, i * 4 - 10);
      ctx.lineTo(-i * 2, i * 4 - 10);
    }
    ctx.closePath();
    this.stroke('#0b1021', 4);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = color === '#ffd166' ? '#e68a2e' : '#5994b6';
    ctx.fillRect(-2, -2, 4, 6);
    ctx.restore();
  }

  private stroke(color: string, width: number): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
  }
}
