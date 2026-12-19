import Phaser from 'phaser';
import { ASSET_KEYS } from '../managers/AssetManifest';

const SKY = 'suryanagar-winter-sky';

// Hand-pixelled roof silhouettes repeat in staggered layers at the horizon.
const chhatri = [
  '.......+.......',
  '.......#.......',
  '......###......',
  '....#######....',
  '...#########...',
  '..###########..',
  '.=============.',
  '###############',
  '..##..###..##..',
  '..##...#...##..',
  '..##...#...##..',
  '.#############.',
  '===============',
  '###############',
  '##=###===###=##',
  '##+###+++###+##',
  '##+###+++###+##',
  '###############',
  '===============',
  '###############',
];
const terrace = [
  '...##..........',
  '#..##..#..#..#.',
  '===============',
  '###############',
  '##==##==##==###',
  '###+##++##++###',
  '###+##++##++###',
  '###############',
  '===============',
  '###############',
  '#=##=##=##=##=#',
  '#+##+##+##+##+#',
  '#+##+##+##+##+#',
  '###############',
];

/** Bake the distant scenery once. No per-frame gradients or post-processing passes. */
export function drawWinterSky(scene: Phaser.Scene, dim = 0): void {
  if (!scene.textures.exists(SKY)) {
    const texture = scene.textures.createCanvas(SKY, 320, 180);
    if (!texture) return;
    const ctx = texture.getContext();
    const sky = ctx.createLinearGradient(0, 0, 0, 138);
    sky.addColorStop(0, '#0b1021');
    sky.addColorStop(0.51, '#1b2745');
    sky.addColorStop(0.8, '#3b6e82');
    sky.addColorStop(1, '#d08a63');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 320, 180);
    let seed = 79;
    const random = (max: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor((seed / 4294967296) * max);
    };
    for (let i = 0; i < 245; i++) {
      const x = random(320), y = random(107);
      ctx.fillStyle = ['#8ec4db56', '#8ec4db89', '#fff2bd80'][i % 3];
      ctx.fillRect(x, y, 1, 1);
      if (i % 19 === 0) {
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillRect(x, y - 1, 1, 3);
      }
    }
    for (let y = -32; y <= 32; y++) {
      for (let x = -32; x <= 32; x++) {
        const distance = Math.hypot(x, y);
        if (distance > 32) continue;
        const moon = distance < 12 && Math.hypot(x - 5, y + 4) > 11;
        ctx.fillStyle = moon ? '#fff2bd' : distance < 16 ? '#8ec4db21' :
          distance < 22 ? '#8ec4db12' : '#8ec4db08';
        ctx.fillRect(270 + x, 39 + y, 1, 1);
      }
    }
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 3 ? '#8ec4db12' : '#8ec4db23';
      ctx.fillRect(random(320), 53 + random(63), random(34) + 4, 1 + random(2));
    }
    for (const layer of [0, 1]) {
      const palette = layer ? ['#131b33', '#1b2745', '#ffb74d'] : ['#234759', '#32576b', '#ffd166'];
      for (let i = -1; i < 23; i++) {
        const x = i * 15 + layer * 8;
        const y = 110 + 14 * layer + random(12);
        const tower = i % 4 === 1 || i % 7 === 0;
        const rows = tower ? chhatri : terrace;
        for (let row = 0; y - rows.length + row < texture.height; row++) {
          const pixels = rows[row] ?? terrace[8 + (row % 6)];
          for (let col = 0; col < pixels.length; col++) {
            const pixel = pixels[col];
            if (pixel === '.') continue;
            ctx.fillStyle = palette[pixel === '=' ? 1 : pixel === '+' && random(5) === 0 ? 2 : 0];
            ctx.fillRect(x + col, y - rows.length + row, 1, 1);
          }
        }
      }
    }
    texture.refresh();
  }
  scene.add.image(0, 0, SKY).setOrigin(0).setScale(4);
  if (dim) {
    scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x0b1021, dim).setOrigin(0);
    return;
  }
  for (const x of [56, 1224]) {
    scene.add.image(x, 0, ASSET_KEYS.WINTER_SCENERY, 3).setOrigin(0.5, 0.66).setScale(4);
    scene.add.image(x, 58, ASSET_KEYS.LIGHT_MASK).setTint(0xffb74d).setAlpha(0.24)
      .setScale(1.2).setBlendMode(Phaser.BlendModes.ADD);
  }
}
