import fs from 'node:fs';
import path from 'node:path';

// Pre-bake the street tiles and their connected edges in world space. The map remains
// the single source for the road layout, bridge openings, building footprints and props.
const T = 16;
const ink = '#0b1021';
const snow = ['#365274', '#52789a', '#81abca', '#bdddea'];
const fire = ['#75352b', '#cb542b', '#ff982e', '#ffd166', '#fff2bd'];

function seeded(seed) {
  return max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * max);
  };
}

function paving(c, map) {
  const roll = seeded(711);
  const { width, height } = map;
  const layer = name => map.layers.find(l => l.name === name).data;
  const ground = layer('Ground');
  const roads = layer('Roads');
  const walls = layer('BuildingBase');
  const props = layer('Decorations');
  const shade = (x, y, w, h) => {
    c.ellipse(x + 2, y + 1, w + 2, h + 1, ink, 65);
    c.ellipse(x, y, w, h, '#070d1d', 126);
  };
  const plaza = ['#202b47', '#263350', '#2b3957', '#30405d', '#374866'];
  const ghat = ['#172b42', '#1b334b', '#203c53', '#28435a', '#335268'];
  const lane = ['#151e36', '#1c2944', '#21304b', '#263853', '#33445f'];
  const court = ['#352136', '#442b3b', '#4c3342', '#573944', '#654650'];
  const isRoad = id => id === 514 || id === 515 || (id >= 541 && id <= 546) || id === 37 || id === 406;
  for (let ty = 1; ty < height - 1; ty++) {
    for (let tx = 1; tx < width - 1; tx++) {
      const i = ty * width + tx;
      const x = tx * T, y = ty * T;
      const road = isRoad(roads[i]);
      const water = tx >= 54 && tx <= 59 && !roads[i];
      if (water) {
        // Ice-crusted masonry and submerged foundations on both sides of the canal.
        if (tx === 54 || tx === 59) {
          const edge = tx === 54 ? 1 : -1;
          const bank = edge === 1 ? x : x + 15;
          for (let j = 0; j < 16; j++) {
            const d = (j % 8 === 0 ? 0 : 1);
            for (let k = 0; k < 11; k++) {
              const color = [snow[0], snow[2], snow[1], '#304760', '#233752', '#17263d', '#14213a'][k];
              c.px(bank + edge * k, y + j, color ?? ink, k > 6 ? 110 - 18 * (k - 7) : d ? 255 : 160);
            }
            if (roll(4) === 0) c.px(bank, y + j, snow[3]);
          }
        }
        continue;
      }
      if (roads[i] && !road && roads[i] !== 516) continue;
      if (!roads[i] && ground[i] === 29) {
        // Dark frosted grass, with sparse clusters of silver-blue grass blades.
        c.rect(x, y, T, T, '#112637', 213);
        for (let j = 0; j < 2; j++) {
          const bx = x + roll(12), by = y + 3 + roll(13);
          c.rect(bx, by, 5, 1, '#0f1b32');
          c.px(bx, by - 2, '#355669');
          c.px(bx + 1, by - 1, '#274457');
          c.px(bx + 2, by - 2, '#2a485f');
          c.px(bx + 3, by - 1, '#345068');
          if (!roll(4)) c.px(bx + 4, by - 2, '#4d7285');
        }
        continue;
      }
      // Alternating bonds and chipped, moonlit upper edges break up straight grid lines.
      const p = road ? lane : ground[i] === 510 ? court : tx < 37 ? plaza : ghat;
      const h = road || p === court ? 4 : 8;
      c.rect(x, y, T, T, p[0]);
      for (let row = 0; row < T; row += h) {
        const offset = row % (h * 2) === 0 ? 0 : 4;
        for (let col = -offset; col < T; col += 8) {
          const start = x + Math.max(0, col), top = y + row;
          const len = Math.min(col + 8, T) - Math.max(col, 0);
          const tone = 1 + roll(3);
          c.rect(start, top, len - 1, h - 1, p[tone], 186);
          c.rect(start, top, 1 + roll(len - 1), 1, p[4], 135);
          if (roll(4) === 0) c.px(start + roll(len - 1), top + 1, snow[2], 58);
          if (roll(4) === 0) c.px(start, top + h - 2, p[0]);
        }
      }
      if (!road) continue;
      // Stepped stone kerbs, interrupted at crossroads.
      for (const [dx, dy, near] of [[0, -1, i - width], [0, 1, i + width], [-1, 0, i - 1], [1, 0, i + 1]]) {
        if (isRoad(roads[near]) || roads[near] === 503 || roads[near] === 516) continue;
        for (let j = 0; j < 16; j++) {
          const bx = x + (dx ? (dx > 0 ? 15 : 0) : j);
          const by = y + (dy ? (dy > 0 ? 15 : 0) : j);
          c.px(bx, by, j % 8 ? '#46587a' : '#202f4b');
          c.px(bx - dx, by - dy, j % 8 ? '#344664' : '#1b2745');
          c.px(bx - 2 * dx, by - 2 * dy, '#10182c');
          if (roll(6) === 0) c.px(bx, by, snow[2], 150);
        }
      }
      if (roads[i] === 406) for (let j = 0; j < 16; j += 4) c.rect(x + 3, y + j, 10, 2, '#8093ab', 136);
    }
  }

  function drift(cx, cy, width) {
    // Wind-swept snow in low, broken ridges.
    for (let j = 0; j < 5; j++) {
      const x = cx - width + roll(width * 2);
      const y = cy + roll(5) - 2;
      const r = 2 + roll(width);
      c.ellipse(x, y + 1, r + 1, 2, '#17243a', 130);
      c.ellipse(x, y, r, 2, snow[0]);
      c.ellipse(x - 1, y - 1, r - 1, 1, snow[1]);
      c.rect(x - r + 1, y - 2, r, 1, snow[2]);
      c.rect(x - r + 2, y - 2, roll(r), 1, snow[3], 175);
    }
    for (let j = 0; j < 14; j++) c.rect(cx - width + roll(2 * width), cy + roll(9), 1 + roll(3), 1, snow[roll(3)], 162);
  }

  for (let i = 0; i < ground.length; i++) {
    const tx = i % width, ty = Math.floor(i / width);
    const x = tx * T, y = ty * T;
    if (walls[i] && !walls[i + width]) {
      for (let j = 0; j < 10; j++) c.rect(x + j, y + 16 + j, 16, 1, ink, 170 - j * 12);
      if (walls[i] !== 357 && roll(3) === 0) drift(x + 7, y + 17, 8);
    }
    if (props[i] && layer('Collision')[i] && (tx < 54 || tx > 59)) shade(x + 9, y + 14, 9, 3);
    if (props[i] === 547 || props[i] === 548 || props[i] === 549) drift(x + 9, y + 12, 15);
    if ([37, 75].includes(tx) && walls[i] && !roll(2)) drift(x + roll(22) - 3, y + 12, 8);
    if (ground[i] === 29 && !roads[i] && !roll(16)) drift(x + 8, y + 8, 9);
    if (isRoad(roads[i]) && !roll(13)) {
      const w = 6 + roll(9);
      c.ellipse(x + 8, y + 8, w, 3, '#102037', 140);
      for (let j = 0; j < 6; j++) c.rect(x + roll(12), y + 5 + roll(7), roll(7) + 1, 1, snow[roll(3)], 96);
    }
  }
  for (const o of map.layers.find(l => l.name === 'Lighting').objects) {
    if (o.type === 'lantern' || o.type === 'beacon') {
      shade(o.x, o.y + 6, 7, 2);
      for (let j = 0; j < 18; j++) {
        c.rect(o.x - 6 + roll(11), o.y + 8 + roll(18), 2 + roll(5), 1, fire[2 + roll(3)], 16 + roll(52));
      }
    }
  }
  for (const [x, y, r] of [[87, 450, 11], [251, 476, 9], [94, 578, 14], [629, 522, 11],
    [840, 773, 16], [986, 852, 18], [841, 853, 11], [992, 766, 12], [229, 685, 13],
    [459, 439, 10], [1350, 264, 15], [1420, 534, 11], [1640, 544, 11]]) drift(x, y, r);

  // Inlaid rangoli around the hearth, supply depot and chai stall.
  function rangoli(cx, cy, radius, alpha) {
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        const a = Math.atan2(y, x), r = Math.hypot(x, y) / radius;
        const petal = Math.abs(Math.cos(a * 4));
        const line = Math.abs(r - 0.28 - 0.48 * petal);
        let color;
        if (line < 0.038 || Math.abs(r - 0.85) < 0.018 || Math.abs(r - 0.18) < 0.036) color = fire[3];
        else if (r > 0.22 && line < 0.16 && r < 0.65) color = '#cc6246';
        else if (r > 0.9 && r < 0.99 && Math.cos(a * 32) > 0.6) color = snow[3];
        else if (r < 0.11) color = fire[2];
        if (color) c.px(cx + x, cy + y, color, alpha);
      }
    }
  }
  rangoli(1528, 632, 54, 163);
  rangoli(158, 444, 22, 104);
  rangoli(418, 716, 19, 114);
  // Flower petals catch light along the bazaar frontage.
  for (const [cx, cy] of [[152, 430], [218, 245], [438, 700], [1540, 571], [1478, 633], [1581, 625]]) {
    for (let j = 0; j < 33; j++) {
      const x = cx + roll(104) - 52, y = cy + roll(40) - 20;
      c.rect(x, y, 2, 1, fire[1 + roll(3)], 137);
      c.px(x + 1, y - 1, fire[3], 98);
    }
  }
}

// Scenery frames share a 64px square, bottom-centre anchor. Keep outlines cool so
// brass and saffron highlights still read against the moonlit roof tiles.
function scenery(c) {
  const roll = seeded(128);
  const frame = id => {
    const u = id % 4 * 64, v = Math.floor(id / 4) * 64;
    return (x, y, w, h, color, alpha = 255) => c.rect(u + x, v + y, w, h, color, alpha);
  };
  const bulb = (put, x, y, teal = false) => {
    const light = teal ? ['#153546', '#297284', '#49bfc0', '#9cede2', '#e4ffef'] : fire;
    put(x - 2, y - 1, 5, 1, ink);
    put(x - 3, y, 7, 5, light[0]);
    put(x - 2, y - 1, 5, 7, light[1]);
    put(x - 1, y - 1, 3, 7, light[2]);
    put(x - 2, y + 1, 5, 3, light[3]);
    put(x, y, 1, 5, light[4]);
    put(x - 2, y + 6, 5, 1, ink);
    put(x, y + 7, 1, 2, fire[2]);
  };
  // Snow-laden Himalayan cedar, with the needle sprays drawn in stepped tiers.
  for (let variant = 0; variant < 2; variant++) {
    const put = frame(variant);
    const pine = variant ? ['#17223c', '#2a3354', '#51425c', '#855057'] : ['#0c2031', '#133347', '#215263', '#34737a'];
    put(28, 42, 8, 20, ink);
    put(29, 44, 5, 17, '#583b38');
    put(29, 44, 1, 16, '#9f6550');
    put(26, 59, 11, 3, '#392833');
    put(23, 61, 7, 1, snow[1]);
    for (let n = 4; n >= 0; n--) {
      const w = 7 + n * 3, y = 4 + n * 8;
      for (let dx = -w; dx <= w; dx++) {
        const a = Math.abs(dx);
        const x = 32 + dx;
        const top = y + Math.floor(13 * Math.pow(a / w, 0.78)) + roll(2);
        const base = y + 15 + (a % 5 < 2 ? 2 : 0) + roll(3);
        put(x, top, 1, base - top, pine[0]);
        put(x, top, 1, base - top - 2, pine[1]);
        put(x, top, 1, 2 + roll(3), pine[2 + (dx < 0 ? 1 : 0)]);
        if (a < w * 0.64 || a % 7 < 5) {
          put(x, top - 1, 1, 3 + roll(3), snow[0]);
          put(x, top - 1, 1, 2 + roll(2), snow[dx > 2 ? 1 : 2]);
          if (dx <= 3) put(x, top - 1, 1, 1 + roll(2), snow[3]);
        }
        if (a < w - 2 && roll(6) === 0) {
          put(x - 1, base - 4, 3, 3, fire[1], 96);
          put(x, base - 3, 1, 1, fire[3]);
        }
      }
    }
  }
  // Copper finial, ribbed dome and illuminated arched openings.
  const dome = frame(2);
  dome(11, 60, 42, 4, ink);
  dome(13, 60, 38, 2, '#b46542');
  dome(16, 44, 32, 16, '#321f33');
  for (const x of [18, 28, 38]) {
    dome(x, 50, 7, 9, fire[1]);
    dome(x + 1, 48, 5, 10, fire[2]);
    dome(x + 2, 47, 3, 11, fire[3]);
    dome(x + 3, 51, 1, 7, '#fff2bd');
    dome(x - 2, 46, 1, 13, '#ab6850');
    dome(x - 3, 57, 3, 2, '#d48d56');
  }
  for (let x = -17; x <= 17; x++) {
    const y = 27 + Math.floor(13 * (1 - Math.sqrt(1 - (x / 17) ** 2)));
    const rib = Math.abs(x) % 6;
    dome(32 + x, y, 1, 42 - y, rib === 0 ? '#18364b' : x < 0 ? '#39798a' : '#24506a');
    dome(32 + x, y, 1, 3 + roll(2), x < 0 ? snow[3] : snow[2]);
    if (rib === 1) dome(32 + x, y + 4, 1, 39 - y, '#5191a0');
  }
  dome(10, 41, 45, 5, ink);
  dome(11, 41, 43, 2, '#af6343');
  dome(13, 41, 39, 1, fire[3]);
  for (let x = 13; x < 53; x += 4) dome(x, 44, 2, 1, fire[2]);
  dome(31, 15, 2, 14, '#ad6040');
  dome(29, 25, 6, 2, fire[2]);
  dome(30, 19, 4, 4, fire[2]);
  dome(30, 19, 2, 3, fire[4]);
  dome(31, 15, 1, 3, fire[3]);

  const chain = frame(3);
  for (let x = 0; x < 64; x++) {
    const y = 43 + Math.floor(Math.sin(x / 63 * Math.PI) * 11);
    chain(x, y, 1, 1, ink);
    if (x % 4 === 1) {
      chain(x - 1, y + 1, 3, 2, fire[1], 200);
      chain(x, y + 1, 1, 2, x % 12 === 1 ? '#fff2bd' : '#ffad41');
    }
  }
  for (const x of [12, 32, 52]) bulb(chain, x, x === 32 ? 55 : 51, x === 32);

  // Tiered frost-tipped clay shingles, cornice, gutter and icicles.
  for (let f = 4; f <= 5; f++) {
    const put = frame(f);
    const tile = f === 4 ? ['#331d35', '#56243a', '#813443', '#ac4f42', '#dc7955'] :
      ['#352334', '#58373a', '#75433d', '#9f5b45', '#bd7450'];
    for (let row = 0; row < 5; row++) {
      for (let x = 0; x < 64; x += 4) {
        const y = 30 + row * 5;
        put(x, y, 4, 5, tile[0]);
        put(x, y, 3, 4, tile[1 + roll(2)]);
        put(x + 1, y, 2, 3, tile[3], 178);
        put(x + 1, y + 3, 2, 1, tile[3 + roll(2)]);
      }
    }
    put(0, 55, 64, 6, ink);
    put(0, 55, 64, 1, tile[4]);
    put(0, 56, 64, 2, tile[1]);
    for (let x = 0; x < 64; x++) {
      const h = Math.max(1, Math.round(3 + Math.sin(x * 0.23) * 2 + Math.sin(x * 0.51) + roll(2)));
      put(x, 29, 1, h + 2, snow[0]);
      put(x, 28, 1, h + 1, snow[1]);
      put(x, 28, 1, Math.ceil(h * 0.7), snow[2]);
      put(x, 28, 1, 1, snow[3]);
      if (x % 8 === 2) put(x, 57, 3, 2, tile[3]);
      if (x % 8 === 4) put(x, 58, 1, 2, tile[4]);
      if ((x + 3) % 31 < 12) {
        put(x, 53, 1, 3, snow[1]);
        put(x, 52, 1, 2, snow[2]);
        if (!roll(4)) put(x, 54, 1, 2 + roll(4), snow[2]);
      }
    }
  }
  // Marigold stall and teal spice stall. Silhouettes sit on the existing market crates.
  for (let f = 6; f <= 7; f++) {
    const put = frame(f);
    const cloth = f === 6 ? ['#7e2838', '#af3543', '#e2694a'] : ['#15394f', '#206977', '#53a39d'];
    put(16, 36, 32, 24, ink);
    for (let x = 18; x < 47; x += 5) {
      put(x, 37, 4, 19, '#52293a');
      put(x, 39, 1, 19, '#874039');
    }
    for (const x of [14, 47]) {
      put(x, 29, 3, 31, '#291e31');
      put(x, 33, 1, 26, '#af6343');
    }
    for (let x = 12; x < 52; x++) {
      const a = x - 12;
      const fabric = Math.floor(a / 5) % 2 ? cloth : ['#ae6040', '#e79951', '#ffda8c'];
      const sag = Math.min(a % 5, 4 - a % 5);
      put(x, 27, 1, 14 + sag, ink);
      put(x, 28, 1, 11 + sag, fabric[0]);
      put(x, 28, 1, 7, fabric[1]);
      put(x, 34, 1, 2, fabric[2]);
      put(x, 38 + sag, 1, 1, fabric[2]);
      put(x, 26, 1, 1 + roll(3), snow[2]);
      put(x, 26, 1, 1, snow[3]);
    }
    bulb(put, 15, 42);
    bulb(put, 48, 42);
    put(13, 53, 38, 9, ink);
    for (let x = 15; x < 50; x += 12) {
      put(x, 54, 10, 6, '#994839');
      put(x, 55, 10, 1, '#cc7741');
      put(x, 58, 10, 1, '#582d34');
      const fruit = x === 27 ? ['#1e5646', '#67a658', '#acc967'] : f === 6 ? ['#8e3347', '#de5263', '#ffb58a'] : fire;
      for (let j = 0; j < 15; j++) {
        const bx = x + roll(9), by = 50 + roll(4);
        put(bx, by, 2, 2, fruit[roll(2)]);
        put(bx, by, 1, 1, fruit[2]);
      }
    }
  }
  // Bridge posts, brass lantern, ice cap and timber struts.
  const lamp = frame(8);
  lamp(26, 59, 13, 5, ink);
  lamp(27, 59, 11, 2, '#885448');
  lamp(29, 43, 7, 16, '#1c1a2b');
  lamp(30, 43, 2, 16, '#a86540');
  lamp(32, 44, 2, 15, '#603540');
  lamp(26, 40, 13, 6, ink);
  lamp(27, 43, 11, 1, fire[2]);
  lamp(26, 28, 13, 13, '#301e2c');
  lamp(27, 29, 11, 11, fire[1]);
  lamp(28, 30, 9, 9, fire[2]);
  lamp(29, 30, 7, 8, fire[3]);
  lamp(31, 30, 3, 8, fire[4]);
  for (let y = 0; y < 5; y++) {
    lamp(29 - y, 23 + y, 7 + y * 2, 1, '#34465b');
    lamp(29 - y, 22 + y, 7 + y * 2, 1, snow[2]);
    lamp(29 - y, 22 + y, 3, 1, snow[3]);
  }
  lamp(31, 19, 3, 4, fire[2]);
  lamp(32, 17, 1, 4, fire[3]);
  lamp(23, 27, 19, 2, ink);
  lamp(24, 27, 17, 1, fire[3]);

  // Suspended string for the title screen and a frosted parapet for the footbridge.
  const rail = frame(9);
  for (let x = 0; x < 64; x++) {
    const j = x % 16;
    rail(x, 48, 1, 16, '#0a1528');
    rail(x, 50, 1, 12, '#3a2933');
    rail(x, 51 + Math.floor(Math.min(j, 15 - j) * 1.2), 1, 2, '#834739');
    rail(x, 60 - Math.floor(Math.min(j, 15 - j) * 1.2), 1, 1, '#b76b40');
    rail(x, 48, 1, 2, '#9c5840');
    rail(x, 47, 1, 1 + roll(2), snow[1]);
    rail(x, 47, 1, 1, snow[2]);
    rail(x, 62, 1, 1, '#874439');
    if (j < 3) {
      rail(x, 45, 1, 18, j === 1 ? '#b47752' : '#613d3b');
      rail(x, 44, 1, 2, snow[3]);
    }
  }
}

// The same ripples move a few pixels through six phases. Stable seed per phase
// avoids the distracting noise of generating a new river on every frame.
function river(c) {
  for (let frame = 0; frame < 6; frame++) {
    const random = seeded(880);
    const phase = frame * Math.PI / 3;
    const y = frame * 64;
    c.rect(0, y, 96, 64, '#14334a');
    for (let j = 0; j < 64; j++) {
      c.rect(0, y + j, 96, 1, '#206074', 40 + 20 * Math.sin(j / 64 * Math.PI * 4 + phase));
      for (let k = 0; k < 4; k++) {
        const sx = random(88) + Math.round(2 * Math.sin(phase + k + j));
        c.rect(sx, y + j, random(12) + 2, 1, k ? '#0d233f' : '#467e93', 45 + random(70));
      }
      for (const edge of [0, 1]) {
        c.rect(edge ? 78 : 0, y + j, 18, 1, '#071830', 95);
        const delta = Math.sin(phase + j * 0.78) * 2;
        const x = (edge ? 80 : 16) + Math.round(delta) + random(5) - 2;
        const w = 3 + random(8);
        c.rect(x - (w >> 1), y + j, w, 1, '#36829a', 70 + random(60));
        if (random(4) === 0) c.rect(x - 2, y + j, random(5) + 2, 1, '#91d6df', 151);
      }
      if (!random(3)) {
        const px = 40 + Math.floor(Math.sin(phase + j * 2) * 6 + random(8));
        c.rect(px, y + j, random(8) + 1, 1, '#76bad4', 55 + random(125));
      }
    }
  }
}

function effects(c) {
  c.ellipse(8, 8, 8, 3, ink, 80);
  c.ellipse(8, 8, 6, 2, '#06091d', 149);
  for (let i = 0; i < 2; i++) {
    const x = 16 + i * 16 + 8;
    c.rect(x - 1, 6, 2, 2, '#91bed4', 205);
    c.rect(x - 1, 9, 2, 1, '#6893b4', 219);
    c.px(x + (i ? 1 : -2), 7, '#7ca0ba', 170);
  }
  c.ellipse(56, 8, 5, 3, '#b7dae7', 92);
  c.ellipse(53, 9, 3, 2, '#bed5e7', 68);
  c.ellipse(58, 6, 2, 2, '#d2e5f1', 90);
  // Lozenge-shaped route lights have a dark edge so they stay visible in warm pools.
  for (let j = -3; j <= 3; j++) {
    const w = 3 - Math.abs(j);
    c.rect(72 - w, 8 + j, 2 * w + 1, 1, '#432334');
    if (w > 0) c.rect(73 - w, 8 + j, 2 * w - 1, 1, j > 0 ? fire[2] : fire[3]);
  }
  c.px(72, 8, fire[4]);
  const roll = seeded(325);
  for (let j = 0; j < 16; j++) {
    const w = roll(9) + 1;
    c.rect(84 + roll(4), j, w, 1, fire[2 + roll(3)], 55 + roll(165));
  }
}

export function generateWinterArt(Canvas, root) {
  const map = JSON.parse(fs.readFileSync(path.join(root, 'assets/maps/suryanagar.json'), 'utf8'));
  const save = (name, w, h, paint) => {
    const canvas = new Canvas(w, h);
    paint(canvas, map);
    canvas.save(path.join(root, 'assets/tilesets', name + '.png'));
  };
  save('winter-streets', map.width * T, map.height * T, paving);
  save('winter-scenery', 256, 192, scenery);
  save('canal', 96, 384, river);
  save('winter-fx', 96, 16, effects);
}
