import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { generateWinterArt } from './winter-art.mjs';

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, 'public');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

// ---------- ZERO-DEPENDENCY PNG CODEC ----------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function decodePNG(filePath) {
  const b = fs.readFileSync(filePath);
  let pos = 8;
  let w = 0;
  let h = 0;
  let bitDepth = 8;
  let ct = 6;
  let plte = null;
  let trns = null;
  const idats = [];
  while (pos < b.length) {
    const len = b.readUInt32BE(pos);
    const type = b.toString('ascii', pos + 4, pos + 8);
    const data = b.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      bitDepth = data[8];
      ct = data[9];
    } else if (type === 'PLTE') plte = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idats.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const channels = ct === 6 ? 4 : ct === 4 ? 2 : ct === 2 ? 3 : 1;
  const bitsPerPixel = channels * bitDepth;
  const bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const stride = Math.ceil((w * bitsPerPixel) / 8);
  const out = Buffer.alloc(w * h * 4);
  const paeth = (a, bp, c) => {
    const p = a + bp - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - bp);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? bp : c;
  };
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= bpp ? cur[x - bpp] : 0;
      const up = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      cur[x] =
        (f === 0
          ? v
          : f === 1
            ? v + a
            : f === 2
              ? v + up
              : f === 3
                ? v + Math.floor((a + up) / 2)
                : v + paeth(a, up, c)) & 255;
    }
    for (let x = 0; x < w; x++) {
      const di = (y * w + x) * 4;
      if (ct === 6) {
        out[di] = cur[x * 4];
        out[di + 1] = cur[x * 4 + 1];
        out[di + 2] = cur[x * 4 + 2];
        out[di + 3] = cur[x * 4 + 3];
      } else if (ct === 4) {
        out[di] = cur[x * 2];
        out[di + 1] = cur[x * 2];
        out[di + 2] = cur[x * 2];
        out[di + 3] = cur[x * 2 + 1];
      } else if (ct === 2) {
        out[di] = cur[x * 3];
        out[di + 1] = cur[x * 3 + 1];
        out[di + 2] = cur[x * 3 + 2];
        out[di + 3] = 255;
      } else if (ct === 3) {
        let pi = 0;
        if (bitDepth === 8) pi = cur[x];
        else if (bitDepth === 4) pi = (cur[x >> 1] >> ((1 - (x & 1)) * 4)) & 0x0f;
        else if (bitDepth === 2) pi = (cur[x >> 2] >> ((3 - (x & 3)) * 2)) & 0x03;
        else if (bitDepth === 1) pi = (cur[x >> 3] >> (7 - (x & 7))) & 0x01;
        out[di] = plte[pi * 3];
        out[di + 1] = plte[pi * 3 + 1];
        out[di + 2] = plte[pi * 3 + 2];
        out[di + 3] = trns && pi < trns.length ? trns[pi] : 255;
      } else {
        out[di] = cur[x];
        out[di + 1] = cur[x];
        out[di + 2] = cur[x];
        out[di + 3] = 255;
      }
    }
    cur.copy(prev);
  }
  return { width: w, height: h, data: out };
}

function hexToRgba(hex, alpha = 255) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) : alpha;
  return [r, g, b, a];
}

class PixelCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = Buffer.alloc(width * height * 4);
  }

  px(x, y, hex, alpha = 255) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const [r, g, b, a] = typeof hex === 'string' ? hexToRgba(hex, alpha) : [...hex, alpha];
    const idx = (iy * this.width + ix) * 4;
    if (a === 255) {
      this.data[idx] = r;
      this.data[idx + 1] = g;
      this.data[idx + 2] = b;
      this.data[idx + 3] = 255;
    } else if (a > 0) {
      const dstA = this.data[idx + 3] / 255;
      const srcA = a / 255;
      const outA = srcA + dstA * (1 - srcA);
      if (outA > 0) {
        this.data[idx] = Math.round((r * srcA + this.data[idx] * dstA * (1 - srcA)) / outA);
        this.data[idx + 1] = Math.round((g * srcA + this.data[idx + 1] * dstA * (1 - srcA)) / outA);
        this.data[idx + 2] = Math.round((b * srcA + this.data[idx + 2] * dstA * (1 - srcA)) / outA);
        this.data[idx + 3] = Math.round(outA * 255);
      }
    }
  }

  rect(x, y, w, h, hex, alpha = 255) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) this.px(x + dx, y + dy, hex, alpha);
    }
  }

  circle(cx, cy, r, hex, alpha = 255) {
    const r2 = r * r;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
        if (dx * dx + dy * dy <= r2) this.px(cx + dx, cy + dy, hex, alpha);
      }
    }
  }

  ellipse(cx, cy, rx, ry, hex, alpha = 255) {
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) this.px(cx + dx, cy + dy, hex, alpha);
      }
    }
  }

  blit(src, sx, sy, sw, sh, dx, dy, transform = null) {
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const si = ((sy + y) * src.width + (sx + x)) * 4;
        const a = src.data[si + 3];
        if (a === 0) continue;
        let r = src.data[si];
        let g = src.data[si + 1];
        let b = src.data[si + 2];
        let na = a;
        if (transform) {
          [r, g, b, na] = transform(r, g, b, a, x, y);
        }
        this.px(dx + x, dy + y, [r, g, b], na);
      }
    }
  }

  outlineBox(x, y, w, h, outlineHex = '#1a2033') {
    const copy = Buffer.from(this.data);
    const isSolid = (px, py) => {
      if (px < x || py < y || px >= x + w || py >= y + h) return false;
      return copy[(py * this.width + px) * 4 + 3] > 20;
    };
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        if (isSolid(px, py)) continue;
        if (isSolid(px - 1, py) || isSolid(px + 1, py) || isSolid(px, py - 1) || isSolid(px, py + 1)) {
          this.px(px, py, outlineHex, 240);
        }
      }
    }
  }

  save(outPath) {
    ensureDir(path.dirname(outPath));
    fs.writeFileSync(outPath, encodePNG(this.width, this.height, this.data));
  }
}

const PAL = {
  ink: '#161b2e',
  nightDeep: '#0d1326',
  indigoDark: '#1b2642',
  indigoMid: '#2a395e',
  slateDark: '#2c354f',
  slateMid: '#435173',
  slateLight: '#68799c',
  frostEdge: '#8bbcd6',
  frostBright: '#c9e8f5',
  tealDeep: '#163a4d',
  tealMid: '#235970',
  tealLight: '#3c839e',
  sandDark: '#694e45',
  sandMid: '#8a685b',
  sandLight: '#a88474',
  terraDark: '#6e2d29',
  terraMid: '#994139',
  terraLight: '#bf5c4d',
  woodDark: '#3d271f',
  woodMid: '#634132',
  woodLight: '#875c46',
  saffronDark: '#b85c1b',
  saffron: '#e68a2e',
  amber: '#ffb74d',
  gold: '#ffd166',
  cream: '#fff2bd',
  crimson: '#a83c3c',
  plum: '#5b3c63',
  skinDark: '#8c5a42',
  skinMid: '#b57b5b',
  skinLight: '#d49a77',
};

const clamp8 = (v) => Math.max(0, Math.min(255, Math.round(v)));

// ---------- 1. NIGHT-GRADED KENNEY + SURYANAGAR 16x16 TILESET (432 x 352) ----------
function generateTileset() {
  const srcPath = path.join(ROOT, 'assets_source/kenney/kenney-rpg-urban-packed.png');
  const kenney = decodePNG(srcPath);
  const cols = 27;
  const rows = 22; // 18 Kenney rows + 4 custom Suryanagar rows!
  const T = 16;
  const c = new PixelCanvas(cols * T, rows * T);

  // Night color-grading transform calibrated per Kenney RPG Urban Pack region
  c.blit(kenney, 0, 0, kenney.width, kenney.height, 0, 0, (r, g, b, a, x, y) => {
    const col = Math.floor(x / T);
    const row = Math.floor(y / T);
    const isTurf = col <= 7 && row <= 2;
    const isSand = col <= 7 && row >= 3 && row <= 5;
    const isSlate = col >= 8 && col <= 15 && row >= 3 && row <= 5;
    const isSidewalk = col >= 8 && col <= 15 && row <= 2;
    const isWater = col >= 8 && col <= 15 && row >= 6 && row <= 8;
    const isEvergreen = col >= 16 && col <= 21 && row >= 8 && row <= 10;
    const isWarmTree = col >= 16 && col <= 21 && row >= 11 && row <= 13;
    const isRoadOrWalk =
      (col >= 8 && col <= 15 && row <= 5) ||
      (col <= 10 && row >= 15) ||
      (col <= 2 && row >= 12 && row <= 14);

    if (isTurf) {
      if (g > r + 25 && g > b) {
        return [clamp8(r * 0.38 + 14), clamp8(g * 0.34 + 28), clamp8(b * 0.56 + 46), a];
      }
      return [clamp8(r * 0.54 + 6), clamp8(g * 0.6 + 10), clamp8(b * 0.76 + 20), a];
    }
    if (isSand) {
      return [clamp8(r * 0.32 + 24), clamp8(g * 0.38 + 30), clamp8(b * 0.55 + 48), a];
    }
    if (isSlate || isSidewalk) {
      return [clamp8(r * 0.44 + 14), clamp8(g * 0.5 + 18), clamp8(b * 0.68 + 32), a];
    }
    if (isWater) {
      return [clamp8(r * 0.3 + 10), clamp8(g * 0.45 + 18), clamp8(b * 0.62 + 34), a];
    }
    if (isEvergreen) {
      return [clamp8(r * 0.36 + 10), clamp8(g * 0.5 + 18), clamp8(b * 0.62 + 30), a];
    }
    if (isWarmTree) {
      return [clamp8(r * 0.8), clamp8(g * 0.66), clamp8(b * 0.58), a];
    }
    if (isRoadOrWalk) {
      return [clamp8(r * 0.52 + 8), clamp8(g * 0.56 + 12), clamp8(b * 0.74 + 22), a];
    }
    return [clamp8(r * 0.8 + 4), clamp8(g * 0.76 + 6), clamp8(b * 0.86 + 14), a];
  });

  const cell = (col, row) => [col * T, row * T];

  // --- Enhance Kenney Roof Tiles (Red/Crimson & Tan/Amber Shingles with Eave Shadows & Frost Flecks) ---
  for (let row = 0; row < 2; row++) {
    for (let col = 17; col <= 19; col++) {
      const [ox, oy] = cell(col, row);
      const isTop = row === 0;
      const isLeft = col === 17;
      const isRight = col === 19;
      c.rect(ox, oy, 16, 16, isTop ? '#6b2029' : '#802832');
      // Individual scalloped roof shingles
      for (let sy = 0; sy < 16; sy += 4) {
        const shift = ((sy / 4) % 2) * 2;
        for (let sx = 0; sx < 16; sx += 4) {
          const px = ox + ((sx + shift) % 16);
          c.rect(px, oy + sy, 3, 2, (sx + sy) % 8 === 0 ? '#9c363e' : '#73222b');
          c.px(px + 1, oy + sy + 2, '#4f151d');
        }
      }
      if (isTop) {
        // Ridge coping + delicate winter snow dust
        c.rect(ox, oy, 16, 2, '#4a1821');
        c.rect(ox, oy + 2, 16, 1, '#a8474c');
        for (let fx = 1; fx < 15; fx += 3) {
          c.px(ox + fx, oy + 1, fx % 2 === 0 ? '#c9e8f5' : '#8bbcd6');
        }
      } else {
        // Lower roof eave trim + frost flecks + drop shadow
        c.rect(ox, oy + 12, 16, 2, '#9eb5cf');
        c.rect(ox, oy + 14, 16, 2, '#1c1524');
        c.px(ox + 2, oy + 12, '#d8f0fc');
        c.px(ox + 7, oy + 12, '#d8f0fc');
        c.px(ox + 12, oy + 12, '#d8f0fc');
        c.px(ox + 4, oy + 9, '#b8d7eb');
      }
      if (isLeft) c.rect(ox, oy, 2, 16, '#3d121a');
      if (isRight) c.rect(ox + 14, oy, 2, 16, '#3d121a');
    }
  }
  for (let row = 3; row < 5; row++) {
    for (let col = 17; col <= 19; col++) {
      const [ox, oy] = cell(col, row);
      const isTop = row === 3;
      const isLeft = col === 17;
      const isRight = col === 19;
      c.rect(ox, oy, 16, 16, isTop ? '#6e4532' : '#85563e');
      for (let sy = 0; sy < 16; sy += 4) {
        const shift = ((sy / 4) % 2) * 2;
        for (let sx = 0; sx < 16; sx += 4) {
          const px = ox + ((sx + shift) % 16);
          c.rect(px, oy + sy, 3, 2, (sx + sy) % 8 === 0 ? '#a16a4c' : '#754935');
          c.px(px + 1, oy + sy + 2, '#4d2e22');
        }
      }
      if (isTop) {
        c.rect(ox, oy, 16, 2, '#4a2b20');
        c.rect(ox, oy + 2, 16, 1, '#b57b5b');
        for (let fx = 2; fx < 15; fx += 4) {
          c.px(ox + fx, oy + 1, '#a9d3ea');
        }
      } else {
        c.rect(ox, oy + 12, 16, 2, '#96a9c4');
        c.rect(ox, oy + 14, 16, 2, '#1c1524');
        c.px(ox + 3, oy + 12, '#d8f0fc');
        c.px(ox + 10, oy + 12, '#d8f0fc');
      }
      if (isLeft) c.rect(ox, oy, 2, 16, '#3d241b');
      if (isRight) c.rect(ox + 14, oy, 2, 16, '#3d241b');
    }
  }

  // --- Enhance Kenney Ground Base Tiles (Sandstone Plaza, Winter Turf, Slate Promenade) ---
  // (1,4) SAND_C: Textured Old Bazaar dusk stone flags
  // (1,4) SAND_C: Organic winter slate-indigo flagstones (no harsh repeating grid or stripe bands)
  {
    const [ox, oy] = cell(1, 4);
    c.rect(ox, oy, 16, 16, '#1a243d');
    c.rect(ox + 1, oy + 1, 7, 5, '#1e2a45');
    c.rect(ox + 1, oy + 1, 5, 1, '#233152');
    c.rect(ox + 9, oy + 1, 6, 6, '#1d2740');
    c.rect(ox + 10, oy + 1, 4, 1, '#212e4c');
    c.rect(ox + 1, oy + 7, 6, 7, '#1d2740');
    c.rect(ox + 2, oy + 8, 4, 1, '#212e4c');
    c.rect(ox + 8, oy + 8, 7, 7, '#1e2a45');
    c.rect(ox + 9, oy + 8, 5, 1, '#233152');
    c.px(ox + 4, oy + 4, '#263659');
    c.px(ox + 12, oy + 12, '#161e33');
    c.px(ox + 6, oy + 13, '#527c9e', 110);
  }
  // (1,1) TURF_C: Deep winter frost turf with snow flecks
  {
    const [ox, oy] = cell(1, 1);
    c.rect(ox, oy, 16, 16, '#16273d');
    c.rect(ox + 2, oy + 3, 2, 1, '#213a54');
    c.rect(ox + 10, oy + 2, 3, 1, '#213a54');
    c.rect(ox + 6, oy + 10, 3, 1, '#274563');
    c.rect(ox + 12, oy + 12, 2, 1, '#1d344d');
    c.px(ox + 4, oy + 6, '#6ea1bf');
    c.px(ox + 13, oy + 5, '#8ec4db');
    c.px(ox + 8, oy + 13, '#5f8fae');
  }
  // (9,1) SIDEWALK_C: Crisp paved stone deck
  {
    const [ox, oy] = cell(9, 1);
    c.rect(ox, oy, 16, 16, '#263352');
    c.rect(ox + 1, oy + 1, 14, 14, '#2d3d61');
    c.rect(ox + 1, oy + 1, 14, 1, '#3d517d');
    c.rect(ox + 7, oy + 1, 1, 14, '#212c47');
    c.rect(ox + 1, oy + 7, 14, 1, '#212c47');
  }
  // (9,4) SLATE_C: Ghat slate stone terrace (organic seamless flagstones)
  {
    const [ox, oy] = cell(9, 4);
    c.rect(ox, oy, 16, 16, '#19253d');
    c.rect(ox + 1, oy + 1, 7, 6, '#1f2f4d');
    c.rect(ox + 2, oy + 1, 5, 1, '#273b5e');
    c.rect(ox + 9, oy + 1, 6, 5, '#1d2b47');
    c.rect(ox + 1, oy + 8, 6, 7, '#1d2b47');
    c.rect(ox + 8, oy + 7, 7, 8, '#1f2f4d');
    c.rect(ox + 9, oy + 7, 5, 1, '#273b5e');
    c.px(ox + 11, oy + 4, '#293e63');
  }

  // (0,10) BENCH_L & (1,10) BENCH_R: Detailed winter wooden park bench
  for (let i = 0; i < 2; i++) {
    const [ox, oy] = cell(i, 10);
    c.rect(ox, oy, 16, 16, [0, 0, 0], 0);
    c.rect(ox + (i === 0 ? 1 : 0), oy + 12, i === 0 ? 15 : 15, 2, '#0a0f1f', 165);
    // Cast-iron legs & outer armrest
    const legX = i === 0 ? 2 : 12;
    c.rect(ox + legX, oy + 4, 2, 9, '#192238');
    c.rect(ox + legX, oy + 4, 2, 1, '#4f628a');
    c.rect(ox + legX + (i === 0 ? 1 : -1), oy + 9, 1, 4, '#2c3957');
    // Backrest & seat timber slats
    const sx = i === 0 ? 3 : 0;
    const sw = 13;
    c.rect(ox + sx, oy + 3, sw, 4, PAL.woodDark);
    c.rect(ox + sx, oy + 4, sw, 2, PAL.woodMid);
    c.rect(ox + sx, oy + 4, sw, 1, PAL.woodLight);
    c.rect(ox + sx, oy + 8, sw, 3, PAL.woodMid);
    c.rect(ox + sx, oy + 8, sw, 1, '#9c6e54');
    c.rect(ox + sx, oy + 11, sw, 1, PAL.ink);
    // Delicate frost dusting along upper bench rim
    c.rect(ox + sx + (i === 0 ? 1 : 2), oy + 3, 5, 1, '#b5dcf0');
    c.px(ox + sx + (i === 0 ? 8 : 9), oy + 3, '#d6effc');
  }

  // --- Upgrade Trees into Multi-Tiered Snow-Dusted Pine & Frost-Rim Trees ---
  // (16,8) & (16,9): Snow-Laden Evergreen Pine (matches winter pine reference!)
  {
    const [tx, ty] = cell(16, 8);
    const [bx, by] = cell(16, 9);
    // Clear old blob
    c.rect(tx, ty, 16, 16, [0, 0, 0], 0);
    c.rect(bx, by, 16, 16, [0, 0, 0], 0);
    // Ground snow & shadow on bottom tile
    c.ellipse(bx + 8, by + 13, 6, 2, '#0b1020', 180);
    c.ellipse(bx + 8, by + 14, 7, 1.5, '#8bbcd6', 90);
    // Trunk
    c.rect(bx + 6, by + 6, 4, 8, PAL.woodDark);
    c.rect(bx + 7, by + 6, 2, 7, PAL.woodMid);
    // Tier 3 (lowest wide evergreen skirt across bottom of top tile + upper half of bottom tile)
    for (let dy = 0; dy < 7; dy++) {
      const halfW = Math.min(7, 2 + Math.floor(dy * 0.9));
      c.rect(bx + 8 - halfW, by + dy, halfW * 2, 1, dy >= 5 ? '#122b2e' : '#1b4042');
      if (dy <= 2) {
        c.rect(bx + 8 - halfW + 1, by + dy, Math.max(1, halfW * 2 - 2), 1, '#265957');
      }
    }
    // Snow resting on Tier 3 tips
    c.rect(bx + 2, by + 2, 3, 2, '#b9dff2');
    c.rect(bx + 11, by + 2, 3, 2, '#b9dff2');
    c.px(bx + 3, by + 1, '#e6f6ff');
    c.px(bx + 12, by + 1, '#e6f6ff');
    // Tier 2 (middle pine boughs across lower top tile)
    for (let dy = 8; dy < 16; dy++) {
      const halfW = Math.min(6, 1 + Math.floor((dy - 8) * 0.8));
      c.rect(tx + 8 - halfW, dy + ty, halfW * 2, 1, dy >= 14 ? '#122b2e' : '#1e4747');
      if (dy <= 11) {
        c.rect(tx + 8 - halfW + 1, dy + ty, Math.max(1, halfW * 2 - 2), 1, '#2c6662');
      }
    }
    c.rect(tx + 3, ty + 11, 3, 2, '#c5e7f7');
    c.rect(tx + 10, ty + 11, 3, 2, '#c5e7f7');
    c.px(tx + 4, ty + 10, '#eefaff');
    c.px(tx + 11, ty + 10, '#eefaff');
    // Tier 1 (crown spire)
    for (let dy = 1; dy < 9; dy++) {
      const halfW = Math.max(1, Math.floor(dy * 0.65));
      c.rect(tx + 8 - halfW, ty + dy, halfW * 2, 1, '#235250');
      if (dy <= 5) {
        c.rect(tx + 8 - halfW + 1, ty + dy, Math.max(1, halfW * 2 - 1), 1, '#317069');
      }
    }
    // Snow cap on crown
    c.rect(tx + 7, ty + 1, 2, 2, '#eefaff');
    c.rect(tx + 6, ty + 3, 4, 2, '#c5e7f7');
    c.rect(tx + 5, ty + 5, 2, 1, '#9acae3');
    c.rect(tx + 9, ty + 5, 2, 1, '#9acae3');
  }
  // (16,11) & (16,12): Rich Winter Marigold/Terracotta Bazaar Tree (frost-kissed, NOT a flat blob)
  {
    const [tx, ty] = cell(16, 11);
    const [bx, by] = cell(16, 12);
    c.rect(tx, ty, 16, 16, [0, 0, 0], 0);
    c.rect(bx, by, 16, 16, [0, 0, 0], 0);
    c.ellipse(bx + 8, by + 13, 6, 2, '#0b1020', 180);
    c.rect(bx + 6, by + 6, 4, 8, PAL.woodDark);
    c.rect(bx + 7, by + 6, 2, 7, PAL.woodLight);
    // Dense layered winter canopy across bottom of top + top of bottom
    c.circle(bx + 8, by + 3, 5, '#592924');
    c.circle(bx + 5, by + 2, 3, '#78392f');
    c.circle(bx + 11, by + 2, 3, '#78392f');
    c.circle(tx + 8, ty + 10, 6, '#6e322a');
    c.circle(tx + 6, ty + 8, 4, '#944738');
    c.circle(tx + 10, ty + 9, 4, '#873e32');
    c.circle(tx + 8, ty + 6, 3, '#b55e45');
    // Subtle winter frost speckles along upper crown
    c.rect(tx + 6, ty + 3, 4, 1, '#a9d3ea');
    c.px(tx + 4, ty + 6, '#c5e7f7');
    c.px(tx + 11, ty + 6, '#c5e7f7');
  }

  // --- Row 18: Custom Suryanagar Architectural Tiles (exact 16x16 Kenney proportion) ---
  // (0,18) & (1,18): Seva Kendra Depot Signboard L & R
  {
    const [ox, oy] = cell(0, 18);
    c.rect(ox, oy, 32, 16, PAL.sandDark);
    c.rect(ox, oy + 13, 32, 3, PAL.slateDark);
    c.rect(ox + 1, oy + 1, 30, 12, '#0d1426');
    c.rect(ox + 2, oy + 2, 28, 10, PAL.indigoDark);
    c.rect(ox + 3, oy + 3, 26, 8, '#233663');
    c.rect(ox + 2, oy + 2, 28, 1, PAL.gold);
    c.rect(ox + 2, oy + 11, 28, 1, PAL.gold);
    c.rect(ox + 14, oy + 4, 4, 6, PAL.saffron);
    c.rect(ox + 15, oy + 5, 2, 4, PAL.cream);
    c.rect(ox + 5, oy + 6, 7, 2, PAL.cream);
    c.rect(ox + 20, oy + 6, 7, 2, PAL.cream);
  }
  // (2,18) & (3,18): Raju's Chai Stall Counter & Warm Glowing Vessel Shelf
  {
    const [ox, oy] = cell(2, 18);
    c.rect(ox, oy, 32, 16, '#261718');
    c.rect(ox + 1, oy + 1, 30, 6, '#361f1e');
    // Warm inner backwall glow behind vessels
    c.rect(ox + 2, oy + 1, 28, 5, '#593024');
    c.rect(ox + 3, oy + 2, 3, 4, PAL.saffron);
    c.rect(ox + 4, oy + 3, 1, 2, PAL.cream);
    c.rect(ox + 8, oy + 2, 4, 4, PAL.gold);
    c.rect(ox + 9, oy + 3, 2, 2, PAL.cream);
    c.rect(ox + 14, oy + 2, 3, 4, PAL.amber);
    c.rect(ox + 19, oy + 2, 4, 4, PAL.saffronDark);
    c.rect(ox + 25, oy + 2, 4, 4, PAL.gold);
    // Polished wooden counter lip & planks
    c.rect(ox, oy + 7, 32, 1, '#b57b5b');
    c.rect(ox, oy + 8, 32, 2, PAL.woodLight);
    c.rect(ox, oy + 10, 32, 5, PAL.woodMid);
    c.rect(ox + 2, oy + 12, 28, 1, PAL.saffron);
    c.rect(ox, oy + 15, 32, 1, PAL.ink);
  }
  // (4,18) & (5,18): Saffron-Teal Striped Bazaar Canopy (Top & Scalloped Edge)
  for (let i = 0; i < 2; i++) {
    const [ox, oy] = cell(4 + i, 18);
    for (let x = 0; x < 16; x += 2) {
      const col = (x / 2) % 2 === 0 ? PAL.saffron : PAL.tealLight;
      const dark = (x / 2) % 2 === 0 ? PAL.saffronDark : PAL.tealMid;
      c.rect(ox + x, oy, 2, i === 0 ? 16 : 12, col);
      if (i === 1) {
        c.rect(ox + x, oy + 12, 2, 3, dark);
        c.px(ox + x, oy + 15, PAL.ink);
      }
    }
  }
  // (6,18) & (7,18): Marigold Toran Garland (Left & Right)
  for (let i = 0; i < 2; i++) {
    const [ox, oy] = cell(6 + i, 18);
    for (let x = 0; x < 16; x++) {
      const sag = Math.round(Math.sin(((x + i * 16) / 31) * Math.PI) * 5) + 2;
      c.px(ox + x, oy + sag, PAL.saffronDark);
      if (x % 2 === 0) {
        c.px(ox + x, oy + sag + 1, PAL.saffron);
        c.px(ox + x, oy + sag + 2, PAL.gold);
      }
    }
    if (i === 0) c.rect(ox + 1, oy + 1, 2, 4, PAL.tealMid);
    if (i === 1) c.rect(ox + 13, oy + 1, 2, 4, PAL.tealMid);
  }
  // (8,18) & (9,18): Fairy String Lights (Unlit vs Glowing Amber)
  for (let f = 0; f < 2; f++) {
    const [ox, oy] = cell(8 + f, 18);
    for (let x = 0; x < 16; x++) {
      const sag = Math.round(Math.sin((x / 15) * Math.PI) * 4) + 2;
      c.px(ox + x, oy + sag, PAL.ink);
      if (x % 3 === 1) {
        c.px(ox + x, oy + sag + 1, f === 0 ? PAL.frostEdge : PAL.gold);
        if (f === 1) c.px(ox + x, oy + sag + 2, PAL.cream);
      }
    }
  }
  // (10,18): Welcome Rangoli Threshold Mandala
  {
    const [ox, oy] = cell(10, 18);
    c.circle(ox + 8, oy + 8, 6, PAL.saffronDark, 150);
    c.circle(ox + 8, oy + 8, 4, PAL.gold, 190);
    c.circle(ox + 8, oy + 8, 2, PAL.cream, 230);
    c.px(ox + 8, oy + 2, PAL.crimson);
    c.px(ox + 8, oy + 14, PAL.crimson);
    c.px(ox + 2, oy + 8, PAL.crimson);
    c.px(ox + 14, oy + 8, PAL.crimson);
  }
  // (11,18): Potted Tulsi Planter
  {
    const [ox, oy] = cell(11, 18);
    c.ellipse(ox + 8, oy + 14, 5, 2, PAL.ink, 160);
    c.rect(ox + 5, oy + 9, 6, 5, PAL.terraMid);
    c.rect(ox + 4, oy + 8, 8, 2, PAL.terraLight);
    c.circle(ox + 8, oy + 5, 4, PAL.tealMid);
    c.circle(ox + 7, oy + 4, 2, PAL.tealLight);
    c.px(ox + 9, oy + 3, PAL.frostEdge);
  }
  // (12,18): Woven Flower Mat (Dadi Kamla's spot)
  {
    const [ox, oy] = cell(12, 18);
    c.rect(ox + 1, oy + 2, 14, 12, PAL.plum);
    c.rect(ox + 2, oy + 3, 12, 10, '#734b7a');
    c.rect(ox + 2, oy + 4, 12, 1, PAL.saffron);
    c.rect(ox + 2, oy + 11, 12, 1, PAL.saffron);
    c.px(ox + 5, oy + 7, PAL.cream);
    c.px(ox + 10, oy + 8, PAL.gold);
  }
  // (13..15,18): Bazaar Clock-Arch (L Pillar, Lintel, R Pillar)
  {
    const [ox, oy] = cell(13, 18);
    c.rect(ox + 3, oy, 10, 16, PAL.sandDark);
    c.rect(ox + 4, oy + 1, 8, 13, PAL.sandMid);
    c.rect(ox + 5, oy + 2, 6, 10, PAL.sandLight);
    c.rect(ox + 2, oy + 13, 12, 3, PAL.slateMid);
  }
  {
    const [ox, oy] = cell(14, 18);
    c.rect(ox, oy, 16, 9, PAL.sandMid);
    c.rect(ox, oy, 16, 2, PAL.terraMid);
    c.rect(ox + 4, oy + 3, 8, 5, PAL.indigoDark);
    c.rect(ox + 7, oy + 4, 2, 3, PAL.gold);
  }
  {
    const [ox, oy] = cell(15, 18);
    c.rect(ox + 3, oy, 10, 16, PAL.sandDark);
    c.rect(ox + 4, oy + 1, 8, 13, PAL.sandMid);
    c.rect(ox + 5, oy + 2, 6, 10, PAL.sandLight);
    c.rect(ox + 2, oy + 13, 12, 3, PAL.slateMid);
  }
  // (16..17,18): Wooden Plank Bridge Deck & Rail with grain + snow rim
  {
    const [ox, oy] = cell(16, 18);
    c.rect(ox, oy, 16, 16, PAL.woodDark);
    for (let y = 0; y < 16; y += 4) {
      c.rect(ox, oy + y, 16, 3, y % 8 === 0 ? PAL.woodMid : PAL.woodLight);
      c.rect(ox, oy + y, 16, 1, '#996a50');
      c.px(ox + 2, oy + y + 1, '#261813');
      c.px(ox + 13, oy + y + 1, '#261813');
    }
  }
  {
    const [ox, oy] = cell(17, 18);
    c.rect(ox, oy, 16, 16, PAL.woodDark);
    c.rect(ox, oy + 3, 16, 10, PAL.woodMid);
    c.rect(ox, oy + 3, 16, 2, '#a87b62');
    c.rect(ox + 2, oy + 3, 4, 1, '#c9e8f5');
    c.rect(ox + 10, oy + 3, 3, 1, '#c9e8f5');
  }
  // (18..21,18): 4-frame Shimmering Canal Water (keep gids 505..508!)
  for (let f = 0; f < 4; f++) {
    const [ox, oy] = cell(18 + f, 18);
    c.rect(ox, oy, 16, 16, '#122f40');
    c.rect(ox, oy + 6, 16, 4, '#16384d');
    c.rect(ox + ((f * 4) % 10), oy + 4, 5, 1, PAL.tealLight);
    c.rect(ox + ((f * 4 + 1) % 10), oy + 5, 3, 1, '#5ca8bf');
    c.rect(ox + ((f * 3 + 7) % 9), oy + 11, 5, 1, PAL.frostEdge);
  }
  // (22,18): Icy Cobble Puddle
  {
    const [ox, oy] = cell(22, 18);
    c.ellipse(ox + 8, oy + 8, 6, 4, PAL.tealMid, 200);
    c.ellipse(ox + 8, oy + 8, 4, 2, PAL.frostEdge, 220);
    c.px(ox + 6, oy + 7, PAL.frostBright);
  }
  // (23,18): Shelter Courtyard Terracotta Herringbone Brick
  {
    const [ox, oy] = cell(23, 18);
    c.rect(ox, oy, 16, 16, '#241a24');
    for (let by = 0; by < 16; by += 4) {
      const sh = (by / 4) % 2 === 0 ? 0 : 4;
      for (let bx = -4; bx < 16; bx += 8) {
        c.rect(ox + Math.max(0, bx + sh), oy + by, 7, 3, '#5e3438');
        c.rect(ox + Math.max(0, bx + sh), oy + by, 7, 1, '#824b4d');
      }
    }
  }
  // (24..25,18): Dark Shelter Brick Wall L & M, (26,18): Warm Shelter Arch Door
  {
    const [ox, oy] = cell(24, 18);
    c.rect(ox, oy, 16, 16, '#573136');
    c.rect(ox, oy, 16, 1, '#78464a');
    c.rect(ox, oy + 12, 16, 4, PAL.slateDark);
    c.rect(ox, oy + 12, 16, 1, PAL.slateMid);
    c.rect(ox + 2, oy + 3, 5, 2, '#78464a');
    c.rect(ox + 9, oy + 7, 5, 2, '#78464a');
  }
  {
    const [ox, oy] = cell(25, 18);
    c.rect(ox, oy, 16, 16, '#573136');
    c.rect(ox, oy, 16, 1, '#78464a');
    c.rect(ox, oy + 12, 16, 4, PAL.slateDark);
    c.rect(ox, oy + 12, 16, 1, PAL.slateMid);
    c.rect(ox + 2, oy + 4, 5, 2, '#78464a');
    c.rect(ox + 9, oy + 9, 5, 2, '#78464a');
  }
  {
    const [ox, oy] = cell(26, 18);
    c.rect(ox, oy, 16, 16, '#573136');
    c.rect(ox + 3, oy + 2, 10, 14, PAL.woodDark);
    c.rect(ox + 4, oy + 3, 8, 12, PAL.saffron);
    c.rect(ox + 5, oy + 4, 6, 11, PAL.gold);
  }

  // --- Row 19: Seamless Suryanagar Roads, Detailed Masonry Walls, Ghat Steps & Curbs ---
  const drawCobbleTile = (ox, oy, baseHex, stoneA, stoneB, hiHex, variant) => {
    c.rect(ox, oy, 16, 16, baseHex);
    for (let row = 0; row < 4; row++) {
      const sh = (row % 2) * 4;
      for (let col = -1; col < 3; col++) {
        const bx = ox + Math.max(0, col * 8 + sh + 1);
        const by = oy + row * 4 + 1;
        const w = Math.min(ox + 16 - bx, 6);
        if (w >= 2) {
          const even = (row + col + variant) % 2 === 0;
          c.rect(bx, by, w, 3, even ? stoneA : stoneB);
          c.rect(bx, by, w, 1, hiHex);
          c.px(bx + w - 1, by + 2, baseHex);
        }
      }
    }
    // Subtle variant weathering & frost dust in crevices
    if (variant === 1) {
      c.px(ox + 3, oy + 4, '#6b8eb0');
      c.px(ox + 12, oy + 12, hiHex);
    } else if (variant === 2) {
      c.rect(ox + 5, oy + 8, 2, 1, '#58789c');
      c.px(ox + 11, oy + 3, '#7da3c4');
    } else if (variant === 3) {
      c.px(ox + 2, oy + 12, '#6285a6');
      c.px(ox + 13, oy + 5, '#4b6b8f');
    }
  };

  // (0,19): Seamless Night Cobblestone Road (primary)
  {
    const [ox, oy] = cell(0, 19);
    drawCobbleTile(ox, oy, '#172038', '#232f50', '#1e2947', '#32426e', 0);
  }
  // (1,19): Seamless Cool-Slate Secondary Avenue
  {
    const [ox, oy] = cell(1, 19);
    drawCobbleTile(ox, oy, '#1a253f', '#2b395c', '#243150', '#3b4e7a', 0);
  }
  // (2,19): Seamless Cool Slate Ghat Terrace
  {
    const [ox, oy] = cell(2, 19);
    c.rect(ox, oy, 16, 16, '#1f2c47');
    c.rect(ox + 1, oy + 1, 6, 6, '#2d3f63');
    c.rect(ox + 1, oy + 1, 6, 1, '#3e5582');
    c.rect(ox + 9, oy + 1, 6, 6, '#283857');
    c.rect(ox + 9, oy + 1, 6, 1, '#384e78');
    c.rect(ox + 1, oy + 9, 6, 6, '#283857');
    c.rect(ox + 1, oy + 9, 6, 1, '#384e78');
    c.rect(ox + 9, oy + 9, 6, 6, '#2d3f63');
    c.rect(ox + 9, oy + 9, 6, 1, '#3e5582');
  }
  // (3..5,19): Solid 16x16 Chiseled Sandstone / Night-Stone Walls (L, M, R) with beveled masonry
  for (let i = 0; i < 3; i++) {
    const [ox, oy] = cell(3 + i, 19);
    c.rect(ox, oy, 16, 16, '#4c3e45');
    c.rect(ox, oy, 16, 2, '#7d6560');
    c.rect(ox, oy + 2, 16, 1, '#302730');
    for (let by = 3; by < 12; by += 3) {
      const sh = ((by / 3) % 2) * 4;
      for (let bx = -4; bx < 16; bx += 8) {
        const px = ox + Math.max(0, bx + sh);
        const w = Math.min(ox + 16 - px, 7);
        if (w >= 2) {
          c.rect(px, oy + by, w, 2, (bx + by) % 2 === 0 ? '#6e5753' : '#5e4947');
          c.rect(px, oy + by, w, 1, '#876d66');
        }
      }
    }
    if (i === 0) c.rect(ox, oy, 2, 16, '#382c33');
    if (i === 2) c.rect(ox + 14, oy, 2, 16, '#382c33');
    c.rect(ox, oy + 12, 16, 4, '#242c45');
    c.rect(ox, oy + 12, 16, 1, '#435173');
    c.rect(ox, oy + 15, 16, 1, '#101626');
  }
  // (6..8,19): Solid 16x16 Terracotta Bazaar Masonry Walls (L, M, R) with stone plinth
  for (let i = 0; i < 3; i++) {
    const [ox, oy] = cell(6 + i, 19);
    c.rect(ox, oy, 16, 16, '#5e3130');
    c.rect(ox, oy, 16, 2, '#8c4e47');
    c.rect(ox, oy + 2, 16, 1, '#3d1e20');
    for (let by = 3; by < 12; by += 3) {
      const sh = ((by / 3) % 2) * 4;
      for (let bx = -4; bx < 16; bx += 8) {
        const px = ox + Math.max(0, bx + sh);
        const w = Math.min(ox + 16 - px, 7);
        if (w >= 2) {
          c.rect(px, oy + by, w, 2, (bx + by) % 2 === 0 ? '#78403b' : '#6b3734');
          c.rect(px, oy + by, w, 1, '#94534b');
        }
      }
    }
    if (i === 0) c.rect(ox, oy, 2, 16, '#472424');
    if (i === 2) c.rect(ox + 14, oy, 2, 16, '#472424');
    c.rect(ox, oy + 12, 16, 4, '#242c45');
    c.rect(ox, oy + 12, 16, 1, '#435173');
    c.rect(ox, oy + 15, 16, 1, '#101626');
  }
  // (9,19): Seamless Stone Ghat Stair Step
  {
    const [ox, oy] = cell(9, 19);
    c.rect(ox, oy, 16, 16, '#23304d');
    for (let s = 0; s < 4; s++) {
      const sy = oy + s * 4;
      c.rect(ox, sy, 16, 1, '#586e9c');
      c.rect(ox, sy + 1, 16, 2, '#36476b');
      c.rect(ox, sy + 3, 16, 1, '#171f36');
    }
  }
  // (10,19): Stone Curb Top & (11,19): Stone Curb Bottom
  {
    const [ox, oy] = cell(10, 19);
    c.rect(ox, oy + 12, 16, 1, PAL.slateLight);
    c.rect(ox, oy + 13, 16, 2, PAL.slateMid);
    c.rect(ox, oy + 15, 16, 1, PAL.ink);
  }
  {
    const [ox, oy] = cell(11, 19);
    c.rect(ox, oy, 16, 1, PAL.ink);
    c.rect(ox, oy + 1, 16, 2, PAL.slateMid);
    c.rect(ox, oy + 3, 16, 1, PAL.slateDark);
  }
  // (12,19): Solid Sandstone Double Door
  {
    const [ox, oy] = cell(12, 19);
    c.rect(ox, oy, 16, 16, '#5e4947');
    c.rect(ox, oy + 12, 16, 4, PAL.slateDark);
    c.rect(ox + 2, oy + 2, 12, 14, PAL.woodDark);
    c.rect(ox + 3, oy + 3, 10, 12, PAL.woodMid);
    c.rect(ox + 4, oy + 4, 3, 4, PAL.woodLight);
    c.rect(ox + 9, oy + 4, 3, 4, PAL.woodLight);
    c.rect(ox + 7, oy + 3, 2, 12, PAL.woodDark);
    c.px(ox + 6, oy + 9, PAL.gold);
    c.px(ox + 9, oy + 9, PAL.gold);
    c.rect(ox + 3, oy + 15, 10, 1, PAL.slateLight);
  }
  // (13,19): Solid Terracotta Shop Door
  {
    const [ox, oy] = cell(13, 19);
    c.rect(ox, oy, 16, 16, '#6b3734');
    c.rect(ox, oy + 12, 16, 4, PAL.slateDark);
    c.rect(ox + 2, oy + 2, 12, 14, PAL.woodDark);
    c.rect(ox + 3, oy + 3, 10, 12, PAL.saffronDark);
    c.rect(ox + 4, oy + 4, 8, 3, PAL.amber);
    c.rect(ox + 7, oy + 3, 2, 12, PAL.woodDark);
    c.px(ox + 6, oy + 9, PAL.cream);
    c.px(ox + 9, oy + 9, PAL.cream);
    c.rect(ox + 3, oy + 15, 10, 1, PAL.slateLight);
  }
  // (14,19): Solid Terracotta Shuttered Bay & (15,19): Solid Sandstone Shuttered Bay
  {
    const [ox, oy] = cell(14, 19);
    c.rect(ox, oy, 16, 16, '#6b3734');
    c.rect(ox, oy + 12, 16, 4, PAL.slateDark);
    c.rect(ox + 2, oy + 3, 12, 10, '#1e2538');
    for (let sy = 4; sy <= 11; sy += 2) {
      c.rect(ox + 3, oy + sy, 10, 1, PAL.slateLight);
    }
    c.rect(ox + 6, oy + 12, 4, 1, PAL.gold);
  }
  {
    const [ox, oy] = cell(15, 19);
    c.rect(ox, oy, 16, 16, '#5e4947');
    c.rect(ox, oy + 12, 16, 4, PAL.slateDark);
    c.rect(ox + 2, oy + 3, 12, 10, PAL.woodDark);
    for (let sy = 4; sy <= 11; sy += 2) {
      c.rect(ox + 3, oy + sy, 10, 1, PAL.woodLight);
    }
    c.rect(ox + 6, oy + 12, 4, 1, PAL.gold);
  }

  // --- Row 20: Cobblestone Variants, Snowy Patches & Winter Drifts ---
  for (let v = 1; v <= 3; v++) {
    const [ox, oy] = cell(v - 1, 20);
    drawCobbleTile(ox, oy, '#172038', '#232f50', '#1e2947', '#32426e', v);
    const [mx, my] = cell(v + 2, 20);
    drawCobbleTile(mx, my, '#1a253f', '#2b395c', '#243150', '#3b4e7a', v);
  }
  // (6,20): Snowy Cobble Edge / Corner Drift N
  {
    const [ox, oy] = cell(6, 20);
    c.rect(ox + 1, oy + 1, 12, 3, '#527ba1', 150);
    c.rect(ox + 2, oy + 1, 9, 2, '#8bb9d9', 195);
    c.rect(ox + 4, oy + 1, 5, 1, '#c9e8f5', 225);
    c.px(ox + 13, oy + 2, '#6d99bf', 140);
    c.px(ox + 6, oy + 4, '#6d99bf', 135);
  }
  // (7,20): Organic Tapered Winter Snowdrift Patch
  {
    const [ox, oy] = cell(7, 20);
    c.rect(ox + 3, oy + 10, 10, 2, '#496e91', 135);
    c.rect(ox + 2, oy + 11, 8, 2, '#608bb3', 165);
    c.rect(ox + 4, oy + 9, 7, 2, '#91bddb', 200);
    c.rect(ox + 5, oy + 9, 4, 1, '#c9e8f5', 230);
    c.px(ox + 11, oy + 12, '#75a1c7', 150);
  }
  // (8,20): Jagged Frosted Cobble Stone & Snow Tuft
  {
    const [ox, oy] = cell(8, 20);
    c.rect(ox + 4, oy + 12, 8, 2, '#0b1020', 155);
    c.rect(ox + 5, oy + 9, 6, 4, '#364669');
    c.rect(ox + 4, oy + 10, 8, 2, '#2a3754');
    c.rect(ox + 6, oy + 8, 4, 2, '#8ebbd9');
    c.rect(ox + 6, oy + 8, 2, 1, '#cfeaf7');
    c.px(ox + 10, oy + 10, '#729ec2');
  }
  // (9,20): Chai Stall Crimson Scalloped Roof & Hanging Warm Bulbs
  for (let i = 0; i < 2; i++) {
    const [ox, oy] = cell(9 + i, 20);
    c.rect(ox, oy, 16, 16, i === 0 ? '#6e1e29' : '#852733');
    for (let sy = 0; sy < 14; sy += 4) {
      const sh = ((sy / 4) % 2) * 2;
      for (let sx = 0; sx < 16; sx += 4) {
        const px = ox + ((sx + sh) % 16);
        c.rect(px, oy + sy, 3, 2, (sx + sy) % 8 === 0 ? '#a83640' : '#73212c');
        c.px(px + 1, oy + sy + 2, '#471219');
      }
    }
    if (i === 0) {
      c.rect(ox, oy, 16, 2, '#471219');
      c.px(ox + 3, oy + 1, '#b5dcf0');
      c.px(ox + 11, oy + 1, '#b5dcf0');
    } else {
      c.rect(ox, oy + 11, 16, 2, '#5c1922');
      c.rect(ox + 2, oy + 11, 3, 1, '#b5dcf0');
      c.rect(ox + 10, oy + 11, 2, 1, '#b5dcf0');
      c.rect(ox, oy + 13, 16, 3, '#2b161b');
      c.rect(ox, oy + 13, 16, 1, '#4f282a');
      // Hanging warm glowing fairy bulbs along timber eave
      for (const bx of [2, 7, 12]) {
        c.px(ox + bx - 1, oy + 14, PAL.saffronDark);
        c.px(ox + bx + 1, oy + 14, PAL.saffronDark);
        c.px(ox + bx, oy + 14, PAL.amber);
        c.px(ox + bx, oy + 15, PAL.cream);
      }
    }
  }

  c.save(path.join(PUBLIC, 'assets/tilesets/suryanagar-tileset.png'));
}

// ---------- 2. 16x20 COHESIVE PIXEL-ART CHARACTERS (SHADED & CRISP OUTLINES) ----------
function draw16x20Person(c, ox, oy, cfg) {
  const {
    dir = 'down',
    step = 0, // 0..3 walk, 4..5 idle, 6 interact, 7 deliver
    skin = PAL.skinMid,
    skinShade = '#8c5a42',
    hair = '#1c1824',
    hairLight = '#3c354a',
    hat = null,
    hatShade = null,
    coat = '#243c70',
    coatShade = '#17274d',
    coatLight = '#3b5fa3',
    scarf = PAL.saffron,
    scarfLight = PAL.gold,
    backpack = false,
    lantern = false,
    shiver = false,
    warmSmile = false,
    shawl = false,
    hasChild = false,
    apron = false,
    glasses = false,
    hairBun = false,
  } = cfg;

  const isWalk = step <= 3;
  const stride = isWalk ? (step === 1 ? 1 : step === 3 ? -1 : 0) : 0;
  const bob = isWalk ? (step % 2 === 1 ? -1 : 0) : step === 5 ? 1 : 0;
  const shivX = shiver ? (step % 2 === 0 ? -1 : 0) : 0;

  // Grounded contact shadow
  c.ellipse(ox + 8, oy + 18, 5, 2, '#080c18', 185);

  const cx = ox + 8 + shivX;
  const cy = oy + 10 + bob;

  // Delivery backpack visible behind or to side
  if (backpack) {
    if (dir === 'up') {
      c.rect(cx - 4, cy - 1, 8, 6, PAL.saffronDark);
      c.rect(cx - 3, cy, 6, 4, PAL.saffron);
      c.rect(cx - 4, cy - 2, 8, 2, PAL.gold);
      c.rect(cx - 3, cy - 2, 6, 1, PAL.cream);
    } else if (dir === 'left') {
      c.rect(cx + 2, cy - 1, 3, 6, PAL.saffronDark);
      c.rect(cx + 3, cy, 2, 4, PAL.saffron);
      c.rect(cx + 2, cy - 2, 3, 2, PAL.gold);
    } else if (dir === 'right') {
      c.rect(cx - 5, cy - 1, 3, 6, PAL.saffronDark);
      c.rect(cx - 5, cy, 2, 4, PAL.saffron);
      c.rect(cx - 5, cy - 2, 3, 2, PAL.gold);
    }
  }

  // Legs & Shaded Boots
  if (dir === 'left' || dir === 'right') {
    c.rect(cx - 2 + stride, cy + 5, 3, 3, '#1a2238');
    c.px(cx - 1 + stride, cy + 7, '#2d3a59');
    c.rect(cx - stride, cy + 5, 2, 3, '#0e1320');
  } else {
    c.rect(cx - 3, cy + 5 + (stride > 0 ? 1 : 0), 2, 3, '#1a2238');
    c.px(cx - 3, cy + 7 + (stride > 0 ? 1 : 0), '#2d3a59');
    c.rect(cx + 1, cy + 5 + (stride < 0 ? 1 : 0), 2, 3, '#1a2238');
    c.px(cx + 1, cy + 7 + (stride < 0 ? 1 : 0), '#2d3a59');
  }

  // Layered Winter Coat / Torso with 3-tone shading
  c.rect(cx - 4, cy, 8, 6, coatShade);
  c.rect(cx - 3, cy, 6, 5, coat);
  c.rect(cx - 2, cy, 4, 4, coatLight);
  if (dir === 'down') {
    c.rect(cx, cy + 1, 1, 4, coatShade); // front zipper/button line
  }
  if (backpack && dir === 'down') {
    c.px(cx - 2, cy + 1, PAL.saffronDark);
    c.px(cx + 2, cy + 1, PAL.saffronDark);
    c.px(cx - 2, cy + 3, PAL.saffron);
    c.px(cx + 2, cy + 3, PAL.saffron);
  }
  if (shawl) {
    c.rect(cx - 4, cy, 8, 4, scarf);
    c.rect(cx - 3, cy + 1, 6, 2, scarfLight);
    c.px(cx + 2, cy + 3, scarf);
  }
  if (apron) {
    c.rect(cx - 2, cy + 1, 4, 4, '#e6dfd1');
    c.rect(cx - 2, cy + 1, 4, 1, PAL.cream);
    c.px(cx - 2, cy, '#ffffff');
    c.px(cx + 1, cy, '#ffffff');
  }

  // Scarf with layered fold & trailing end
  if (scarf && !shawl) {
    c.rect(cx - 3, cy - 1, 6, 2, scarf);
    c.rect(cx - 2, cy - 1, 4, 1, scarfLight);
    if (dir !== 'up') {
      c.px(cx + 2, cy + 1, scarf);
      c.px(cx + 2, cy + 2, scarfLight);
    }
  }

  // Rounded Shaded Head
  c.rect(cx - 3, cy - 6, 6, 5, skin);
  c.rect(cx - 3, cy - 2, 6, 1, skinShade); // chin shadow
  if (dir === 'left') c.rect(cx + 2, cy - 5, 1, 4, skinShade);
  if (dir === 'right') c.rect(cx - 3, cy - 5, 1, 4, skinShade);

  if (hat) {
    c.rect(cx - 4, cy - 6, 8, 1, hatShade ?? coatShade); // cap brim
    c.rect(cx - 3, cy - 8, 6, 2, hat);
    c.rect(cx - 2, cy - 8, 4, 1, scarfLight);
  } else {
    c.rect(cx - 3, cy - 8, 6, 3, hair);
    c.rect(cx - 2, cy - 8, 4, 1, hairLight);
    c.px(cx - 3, cy - 5, hair);
    c.px(cx + 2, cy - 5, hair);
    if (hairBun) {
      c.rect(cx - 1, cy - 10, 2, 2, hair);
      c.px(cx - 1, cy - 10, hairLight);
    }
    if (dir === 'up') {
      c.rect(cx - 3, cy - 6, 6, 5, hair);
      c.rect(cx - 2, cy - 5, 4, 2, hairLight);
    }
  }

  // Expressive Eyes / Glasses / Smile
  if (dir === 'down') {
    c.px(cx - 2, cy - 4, '#111626');
    c.px(cx + 1, cy - 4, '#111626');
    if (glasses) {
      c.px(cx - 1, cy - 4, PAL.frostBright);
      c.px(cx, cy - 4, PAL.frostBright);
      c.px(cx - 2, cy - 5, PAL.frostEdge);
      c.px(cx + 1, cy - 5, PAL.frostEdge);
    }
    if (warmSmile) c.rect(cx - 1, cy - 2, 2, 1, '#f0a68b');
  } else if (dir === 'left') {
    c.px(cx - 2, cy - 4, '#111626');
  } else if (dir === 'right') {
    c.px(cx + 1, cy - 4, '#111626');
  }

  if (backpack) {
    // Knit cap rim, visible coat sleeve and mitten on the arm opposite the lantern.
    const side = dir === 'left' ? 1 : -1;
    c.rect(cx - 3, cy - 7, 6, 1, '#446586');
    c.rect(cx - 2, cy - 7, 2, 1, '#89aec9');
    c.rect(cx + side * 4, cy + 1, 1, 3, coatLight);
    c.px(cx + side * 4, cy + 4, PAL.saffronDark);
    c.px(cx + side * 3, cy + 4, PAL.gold);
    if (dir === 'up') {
      // Draw the pack flap over the coat so it remains visible walking north.
      c.rect(cx - 3, cy - 5, 6, 3, hair);
      c.rect(cx - 3, cy - 2, 6, 2, PAL.saffron);
      c.rect(cx - 3, cy, 6, 5, '#743b2d');
      c.rect(cx - 2, cy + 1, 4, 3, '#b85830');
      c.rect(cx - 3, cy, 6, 2, '#da7832');
      c.rect(cx - 2, cy, 4, 1, PAL.gold);
      c.px(cx, cy + 2, PAL.cream);
    }
    if (dir === 'left' || dir === 'right') {
      c.rect(cx + side * 3, cy - 5, 1, 3, hair);
      c.rect(cx + side * 4, cy - 1, 1, 2, PAL.saffron);
      c.px(cx + side * 5, cy - 1 + stride, PAL.gold);
      c.px(cx + side * 6, cy - 1 + stride, '#d95825');
      c.rect(cx - 1, cy + 1, 2, 2, '#588ab1');
    }
  }

  // Hand Lantern / Delivery Parcel
  if (step === 6 && lantern) {
    c.rect(cx + 3, cy - 2, 3, 4, PAL.saffronDark);
    c.rect(cx + 4, cy - 1, 1, 2, PAL.cream);
    c.px(cx + 4, cy - 3, PAL.gold);
  } else if (step === 7) {
    c.rect(cx - 2, cy + 1, 5, 4, PAL.saffron);
    c.rect(cx - 1, cy + 2, 3, 2, PAL.gold);
    c.px(cx, cy + 2, PAL.cream);
  } else if (lantern) {
    const lx = dir === 'left' ? cx - 5 : cx + 3;
    const ly = cy + 2 + (step % 2);
    c.rect(lx, ly - 1, 3, 1, '#2f3c5c');
    c.rect(lx, ly, 3, 4, PAL.saffron);
    c.rect(lx + 1, ly + 1, 1, 2, PAL.cream);
  }

  // Little Kabir beside Meera
  if (hasChild) {
    const kx = ox + 12;
    const ky = oy + 12;
    c.rect(kx - 1, ky, 3, 5, warmSmile ? PAL.saffron : PAL.tealLight);
    c.rect(kx - 1, ky - 3, 3, 3, skin);
    c.rect(kx - 1, ky - 4, 3, 1, PAL.crimson);
    c.px(kx, ky - 2, '#111626');
  }

  c.outlineBox(ox, oy, 16, 20, '#0c1020');
}

function generatePlayerSheet() {
  // 8 cols x 4 rows of 16x20 = 128 x 80
  const c = new PixelCanvas(128, 80);
  const dirs = ['down', 'left', 'right', 'up'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      draw16x20Person(c, col * 16, row * 20, {
        dir: dirs[row],
        step: col,
        coat: '#264f78',
        coatShade: '#193554',
        coatLight: '#366ea1',
        scarf: PAL.saffron,
        scarfLight: PAL.gold,
        hat: '#1f3259',
        hatShade: '#14203b',
        backpack: true,
        lantern: true,
        warmSmile: true,
      });
    }
  }
  c.save(path.join(PUBLIC, 'assets/sprites/player-aarav.png'));
}

function generateNpcSheet() {
  // 8 cols x 8 rows of 16x20 = 128 x 160
  // Cols: 0-1 cold shiver, 2-3 idle/shift, 4-5 interact talk, 6-7 warmed smiling!
  const c = new PixelCanvas(128, 160);
  const npcs = [
    { hair: '#cfd8e3', hairLight: '#edf4fc', hairBun: true, coat: '#63436e', coatShade: '#452b4f', coatLight: '#80598f', scarf: '#d47c46', scarfLight: '#ffd166', shawl: true }, // Dadi Kamla
    { hair: '#2e2b36', hat: '#3e5446', hatShade: '#283830', coat: '#3c5247', coatShade: '#283830', coatLight: '#537062', scarf: '#8f3939', scarfLight: '#cf6d51' }, // Imran Bhai
    { hair: '#1d1624', hairLight: '#362b42', coat: '#276678', coatShade: '#1a4654', coatLight: '#3b879c', scarf: '#cf7446', scarfLight: '#ffd166', shawl: true, hasChild: true }, // Meera & Kabir
    { hair: '#221c29', hat: '#9e5432', hatShade: '#6e371e', coat: '#4e5b73', coatShade: '#353e52', coatLight: '#687999', scarf: '#e68a2e', scarfLight: '#ffd166' }, // Harish
    { hair: '#dfe6f0', hairLight: '#ffffff', hat: '#4d3a4f', hatShade: '#332536', coat: '#5c546e', coatShade: '#3f384d', coatLight: '#7a7091', scarf: '#c4863b', scarfLight: '#ffe082', glasses: true }, // Masterji Dev
    { hair: '#261e26', hairLight: '#423542', hairBun: true, coat: '#8a3946', coatShade: '#61232d', coatLight: '#ab4b5a', scarf: '#e8c474', scarfLight: '#fff2bd', shawl: true }, // Sister Asha
    { hair: '#241d29', hat: '#d67a29', hatShade: '#9c5216', coat: '#3d4f6e', coatShade: '#26334a', coatLight: '#556d94', scarf: '#a84732', scarfLight: '#ffb74d', apron: true }, // Raju Chai
    { hair: '#1c1824', hairLight: '#383047', hairBun: true, coat: '#2b5876', coatShade: '#1c3b52', coatLight: '#3d79a1', scarf: '#e68a2e', scarfLight: '#ffd166' }, // Kavita Depot
  ];

  for (let row = 0; row < npcs.length; row++) {
    const base = npcs[row];
    for (let col = 0; col < 8; col++) {
      const isCold = col <= 1 && row < 6;
      const isWarm = col >= 6 || row >= 6;
      const dir = col === 3 ? 'left' : 'down';
      draw16x20Person(c, col * 16, row * 20, {
        ...base,
        dir,
        step: col % 2,
        shiver: isCold,
        warmSmile: isWarm,
        lantern: isWarm && col === 7,
      });
    }
  }
  c.save(path.join(PUBLIC, 'assets/sprites/npcs-sheet.png'));
}

// ---------- 3. WORLD PROPS (16x24 frames, 8 cols x 3 rows = 128x72) ----------
function generateWorldProps() {
  const c = new PixelCanvas(128, 72);
  const pos = (idx) => [(idx % 8) * 16, Math.floor(idx / 8) * 24];

  // 0: Lantern COLD, 1-2: Lantern WARM (Detailed fluted cast-iron post & beveled housing)
  for (let f = 0; f < 3; f++) {
    const [ox, oy] = pos(f);
    c.ellipse(ox + 8, oy + 22, 4, 2, '#080c18', 180);
    c.rect(ox + 5, oy + 20, 6, 2, '#1b2338');
    c.rect(ox + 6, oy + 19, 4, 1, '#3b4a6e');
    c.rect(ox + 7, oy + 8, 2, 12, '#242e47');
    c.rect(ox + 7, oy + 9, 1, 10, '#3a496e');
    c.rect(ox + 5, oy + 3, 6, 6, '#182036');
    c.rect(ox + 6, oy + 2, 4, 1, '#38466b');
    c.px(ox + 7, oy + 1, '#506291');
    if (f === 0) {
      c.rect(ox + 6, oy + 4, 4, 4, '#4e7f9c');
      c.rect(ox + 7, oy + 5, 2, 2, '#99cfe8');
    } else {
      c.rect(ox + 6, oy + 4, 4, 4, PAL.saffron);
      c.rect(ox + 7, oy + 4, 2, 3, f === 1 ? PAL.gold : PAL.cream);
      c.px(ox + 7, oy + 5, '#ffffff');
    }
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }

  // 3: Window DARK, 4-5: Window LIT (Rich amber warmth without white blowout)
  for (let f = 0; f < 3; f++) {
    const [ox, oy] = pos(3 + f);
    c.rect(ox + 2, oy + 4, 12, 13, '#1f161a');
    c.rect(ox + 3, oy + 5, 10, 12, PAL.woodDark);
    if (f === 0) {
      c.rect(ox + 4, oy + 6, 8, 10, '#142038');
      c.px(ox + 5, oy + 7, '#293e66');
      c.px(ox + 9, oy + 7, '#293e66');
    } else {
      c.rect(ox + 4, oy + 6, 8, 10, '#cc6a1d');
      c.rect(ox + 5, oy + 7, 6, 8, f === 1 ? PAL.amber : PAL.gold);
      c.rect(ox + 5, oy + 8, 2, 3, PAL.cream);
      c.rect(ox + 9, oy + 8, 2, 3, PAL.cream);
    }
    c.rect(ox + 7, oy + 6, 2, 10, PAL.woodDark);
    c.rect(ox + 4, oy + 10, 8, 1, PAL.woodDark);
    c.rect(ox + 2, oy + 16, 12, 2, PAL.sandLight);
    c.rect(ox + 3, oy + 16, 10, 1, '#b8d7eb'); // delicate sill snow edge
  }

  // 6: Overturned Cart Barricade, 7: Cleared Cart
  {
    const [ox, oy] = pos(6);
    c.ellipse(ox + 8, oy + 21, 7, 2, '#080c18', 175);
    c.rect(ox + 1, oy + 8, 14, 10, PAL.woodMid);
    c.rect(ox + 2, oy + 6, 12, 4, PAL.woodLight);
    c.rect(ox + 2, oy + 6, 12, 1, '#b58465');
    c.circle(ox + 4, oy + 19, 3, PAL.woodDark);
    c.circle(ox + 12, oy + 18, 3, PAL.woodDark);
    c.px(ox + 4, oy + 19, PAL.slateLight);
    c.px(ox + 12, oy + 18, PAL.slateLight);
    c.rect(ox + 4, oy + 12, 8, 3, PAL.tealMid);
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }
  {
    const [ox, oy] = pos(7);
    c.ellipse(ox + 8, oy + 21, 6, 2, '#080c18', 150);
    c.rect(ox + 3, oy + 12, 10, 6, PAL.woodMid);
    c.rect(ox + 3, oy + 12, 10, 1, PAL.woodLight);
    c.circle(ox + 5, oy + 19, 2, PAL.woodDark);
    c.circle(ox + 11, oy + 19, 2, PAL.woodDark);
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }

  // 8: Cold Bonfire, 9-11: Roaring Bonfire
  for (let f = 0; f < 4; f++) {
    const [ox, oy] = pos(8 + f);
    c.ellipse(ox + 8, oy + 19, 7, 3, '#080c18', 180);
    c.ellipse(ox + 8, oy + 18, 6, 3, PAL.slateMid);
    c.ellipse(ox + 8, oy + 18, 5, 2, '#232d47');
    c.rect(ox + 4, oy + 16, 8, 2, PAL.woodDark);
    c.rect(ox + 5, oy + 15, 6, 1, PAL.woodMid);
    if (f === 0) {
      c.rect(ox + 6, oy + 16, 4, 2, PAL.slateLight);
    } else {
      const h = f === 2 ? 10 : 8;
      c.ellipse(ox + 8, oy + 16 - h / 2, 4, h / 2 + 1, '#d95b1e');
      c.ellipse(ox + 8 + (f - 2), oy + 16 - h / 2 + 1, 3, h / 2, PAL.saffron);
      c.ellipse(ox + 8, oy + 15 - (f === 2 ? 2 : 1), 2, 3, PAL.gold);
      c.rect(ox + 7, oy + 14, 2, 2, PAL.cream);
    }
  }

  // 12-13: Marigold / Fairy Garlands Cold vs Warm
  for (let f = 0; f < 2; f++) {
    const [ox, oy] = pos(12 + f);
    for (let x = 1; x < 15; x++) {
      const sy = Math.round(Math.sin(((x - 1) / 14) * Math.PI) * 3) + 6;
      c.px(ox + x, oy + sy, PAL.woodDark);
      if (x % 3 === 0) {
        c.px(ox + x, oy + sy + 1, f === 0 ? PAL.frostEdge : PAL.saffron);
        if (f === 1) c.px(ox + x, oy + sy + 2, PAL.cream);
      }
    }
  }

  // 14-15: Steaming Brass Chai Kettle
  for (let f = 0; f < 2; f++) {
    const [ox, oy] = pos(14 + f);
    c.ellipse(ox + 8, oy + 20, 4, 2, '#080c18', 150);
    c.circle(ox + 8, oy + 16, 4, PAL.saffronDark);
    c.circle(ox + 8, oy + 15, 3, PAL.gold);
    c.px(ox + 7, oy + 14, PAL.cream);
    c.rect(ox + 6, oy + 11, 4, 2, PAL.saffron);
    c.px(ox + 7 + f, oy + 8, '#d6effc', 200);
    c.px(ox + 8 + f, oy + 6, '#ffffff', 160);
    c.px(ox + 9 - f, oy + 4, '#d6effc', 120);
  }

  // 16: Wooden Supply Parcel Crate, 17: Emergency Warmth Kit Case
  {
    const [ox, oy] = pos(16);
    c.ellipse(ox + 8, oy + 20, 6, 2, '#080c18', 170);
    c.rect(ox + 3, oy + 10, 10, 10, PAL.woodMid);
    c.rect(ox + 4, oy + 11, 8, 8, PAL.woodLight);
    c.rect(ox + 4, oy + 11, 8, 1, '#b58465');
    c.rect(ox + 3, oy + 13, 10, 2, PAL.saffron);
    c.rect(ox + 7, oy + 10, 2, 10, PAL.gold);
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }
  {
    const [ox, oy] = pos(17);
    c.ellipse(ox + 8, oy + 20, 6, 2, '#080c18', 170);
    c.rect(ox + 3, oy + 10, 10, 10, PAL.crimson);
    c.rect(ox + 4, oy + 11, 8, 8, '#cf4c46');
    c.rect(ox + 7, oy + 12, 2, 6, PAL.cream);
    c.rect(ox + 5, oy + 14, 6, 2, PAL.cream);
    c.rect(ox + 6, oy + 9, 4, 2, PAL.gold);
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }
  // 18: Cold Signal Brazier, 19-20: Lit Amber Signal Beacon
  for (let f = 0; f < 3; f++) {
    const [ox, oy] = pos(18 + f);
    c.ellipse(ox + 8, oy + 21, 5, 2, '#080c18', 170);
    c.rect(ox + 6, oy + 13, 4, 8, PAL.slateDark);
    c.rect(ox + 7, oy + 13, 2, 8, PAL.slateMid);
    c.rect(ox + 4, oy + 10, 8, 4, '#242e47');
    c.rect(ox + 5, oy + 9, 6, 2, PAL.slateLight);
    if (f === 0) {
      c.rect(ox + 5, oy + 8, 6, 2, PAL.frostEdge);
    } else {
      c.ellipse(ox + 8, oy + 7, 3, f === 1 ? 3 : 4, '#d95b1e');
      c.ellipse(ox + 8, oy + 7, 2, 3, PAL.saffron);
      c.px(ox + 8, oy + 6, PAL.cream);
    }
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }
  // 21: Iced Canal Bridge Barricade, 22: Cleared Barricade
  {
    const [ox, oy] = pos(21);
    c.ellipse(ox + 8, oy + 21, 7, 2, '#080c18', 170);
    c.rect(ox + 1, oy + 7, 14, 13, PAL.woodDark);
    c.rect(ox + 2, oy + 8, 12, 3, PAL.frostEdge);
    c.rect(ox + 3, oy + 8, 10, 1, PAL.frostBright);
    c.rect(ox + 2, oy + 13, 12, 3, PAL.woodLight);
    c.rect(ox + 3, oy + 6, 2, 15, PAL.slateMid);
    c.rect(ox + 11, oy + 6, 2, 15, PAL.slateMid);
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }
  {
    const [ox, oy] = pos(22);
    c.ellipse(ox + 8, oy + 21, 5, 2, '#080c18', 140);
    c.rect(ox + 3, oy + 14, 10, 5, PAL.woodMid);
    c.rect(ox + 4, oy + 15, 8, 2, PAL.saffronDark);
    c.outlineBox(ox, oy, 16, 24, '#0c1020');
  }

  c.save(path.join(PUBLIC, 'assets/sprites/world-props.png'));
}

// ---------- 4. PACK KENNEY CC0 EMOTES + UI ICONS + PARTICLES + FOG ----------
function generateEmotesAndUi() {
  // Pack 8 Kenney 16x16 emotes into 128x16 spritesheet
  const emoteNames = [
    'emote_exclamation.png',
    'emote_heart.png',
    'emote_faceSad.png',
    'emote_faceHappy.png',
    'emote_dots3.png',
    'emote_idea.png',
    'emote_hearts.png',
    'emote_music.png',
  ];
  const ec = new PixelCanvas(128, 16);
  emoteNames.forEach((name, idx) => {
    const img = decodePNG(path.join(ROOT, 'assets_source/kenney', name));
    const cellCanvas = new PixelCanvas(16, 16);
    cellCanvas.blit(img, 0, 0, Math.min(16, img.width), Math.min(16, img.height), 0, 0);
    cellCanvas.outlineBox(0, 0, 16, 16, '#0b1124');
    ec.blit(cellCanvas, 0, 0, 16, 16, idx * 16, 0);
  });
  ec.save(path.join(PUBLIC, 'assets/sprites/emotes.png'));

  // Grade Kenney whitePuff00.png into soft cool winter fog-puff.png (128x128)
  const puff = decodePNG(path.join(ROOT, 'assets_source/kenney/smoke-puff.png'));
  const fog = new PixelCanvas(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const sx = Math.min(puff.width - 1, Math.floor((x / 128) * puff.width));
      const sy = Math.min(puff.height - 1, Math.floor((y / 128) * puff.height));
      const si = (sy * puff.width + sx) * 4;
      const alpha = puff.data[si + 3];
      if (alpha > 8) {
        const edgeFade = Math.max(0, 1 - Math.hypot(x - 64, y - 64) / 64);
        fog.px(x, y, '#8bb9d6', Math.round(alpha * edgeFade * 0.5));
      }
    }
  }
  fog.save(path.join(PUBLIC, 'assets/sprites/fog-puff.png'));

  // Varied Particles sheet (128x16, 8 frames of 16x16):
  // 0: star snowflake, 1: warm ember, 2: soft glow, 3: tea steam, 4: tiny snow speck, 5: round snow puff, 6: crystal *, 7: ice diamond
  const part = new PixelCanvas(128, 16);
  // 0: 4-point crisp snowflake
  part.rect(7, 4, 2, 8, '#d9f2ff');
  part.rect(4, 7, 8, 2, '#d9f2ff');
  part.rect(7, 7, 2, 2, '#ffffff');
  part.px(5, 5, PAL.frostBright);
  part.px(10, 5, PAL.frostBright);
  part.px(5, 10, PAL.frostBright);
  part.px(10, 10, PAL.frostBright);
  // 1: warm ember spark
  part.circle(24, 8, 4, PAL.saffron, 175);
  part.circle(24, 8, 2, PAL.gold, 240);
  part.px(24, 8, PAL.cream);
  // 2: soft glow orb
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5) / 7.5;
      if (d < 1) part.px(32 + x, y, '#ffffff', Math.round(Math.pow(1 - d, 1.8) * 255));
    }
  }
  // 3: tea steam wisp
  part.circle(56, 8, 4, '#dcedf7', 135);
  part.circle(54, 7, 2, '#f0faff', 175);
  // 4: tiny crisp snow speck (2x2)
  part.rect(71, 7, 2, 2, '#e6f6ff', 230);
  // 5: soft medium snow dot (3x3)
  part.circle(88, 8, 1.5, '#d6effc', 225);
  part.px(88, 8, '#ffffff', 250);
  // 6: crystal * snowflake
  part.rect(103, 5, 2, 6, '#cbe9fa', 230);
  part.rect(101, 7, 6, 2, '#cbe9fa', 230);
  part.px(102, 6, '#eefaff', 200);
  part.px(105, 6, '#eefaff', 200);
  part.px(102, 9, '#eefaff', 200);
  part.px(105, 9, '#eefaff', 200);
  // 7: crisp ice diamond
  part.rect(119, 6, 2, 4, '#d6effc', 220);
  part.rect(118, 7, 4, 2, '#d6effc', 220);
  part.px(119, 7, '#ffffff', 245);
  part.save(path.join(PUBLIC, 'assets/sprites/particles.png'));

  // Smooth dual-stop radial light-mask.png (128x128 RGBA): warm bright core + wide soft halo
  const lightMask = new PixelCanvas(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const d = Math.hypot(x - 63.5, y - 63.5) / 60;
      if (d < 1) {
        const outer = Math.pow(1 - d, 1.95) * 145;
        const core = d < 0.52 ? Math.pow(1 - d / 0.52, 1.8) * 90 : 0;
        const alpha = Math.min(235, Math.round(outer + core));
        if (alpha > 0) lightMask.px(x, y, '#ffffff', alpha);
      }
    }
  }
  lightMask.save(path.join(PUBLIC, 'assets/ui/light-mask.png'));

  // Lightweight zero-FBO winter night edge vignette (256x144)
  const vig = new PixelCanvas(256, 144);
  for (let y = 0; y < 144; y++) {
    for (let x = 0; x < 256; x++) {
      const nx = (x - 127.5) / 127.5;
      const ny = (y - 71.5) / 71.5;
      const dist = Math.hypot(nx * 0.94, ny * 1.04);
      if (dist > 0.6) {
        const t = Math.min(1, (dist - 0.6) / 0.65);
        const alpha = Math.round(Math.pow(t, 1.75) * 126);
        if (alpha > 0) vig.px(x, y, '#040814', alpha);
      }
    }
  }
  vig.save(path.join(PUBLIC, 'assets/ui/vignette.png'));

  // UI Icons & Portraits (256x96, 8x3 of 32x32)
  const c = new PixelCanvas(256, 96);
  const iconPos = (idx) => [(idx % 8) * 32, Math.floor(idx / 8) * 32];
  // 0: Blanket (folded warm wool blanket with stitched trim)
  {
    const [ox, oy] = iconPos(0);
    c.rect(ox + 6, oy + 9, 20, 15, PAL.saffronDark);
    c.rect(ox + 7, oy + 10, 18, 12, PAL.saffron);
    c.rect(ox + 7, oy + 13, 18, 3, PAL.gold);
    c.rect(ox + 7, oy + 18, 18, 2, PAL.crimson);
    c.rect(ox + 10, oy + 7, 12, 3, PAL.cream);
    c.rect(ox + 11, oy + 8, 10, 1, '#ffffff');
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 1: Hot Khichdi Dabba (tiered steel tiffin)
  {
    const [ox, oy] = iconPos(1);
    c.rect(ox + 10, oy + 8, 12, 17, PAL.slateLight);
    c.rect(ox + 11, oy + 9, 10, 15, PAL.frostBright);
    c.rect(ox + 12, oy + 9, 3, 15, '#ffffff');
    c.rect(ox + 10, oy + 13, 12, 2, PAL.slateMid);
    c.rect(ox + 10, oy + 19, 12, 2, PAL.slateMid);
    c.rect(ox + 9, oy + 7, 14, 2, PAL.gold);
    c.px(ox + 14, oy + 4, PAL.cream);
    c.px(ox + 18, oy + 3, PAL.cream);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 2: Ginger Chai Flask
  {
    const [ox, oy] = iconPos(2);
    c.rect(ox + 10, oy + 11, 12, 15, PAL.terraMid);
    c.rect(ox + 11, oy + 12, 10, 4, PAL.saffron);
    c.rect(ox + 12, oy + 17, 8, 4, PAL.amber);
    c.rect(ox + 11, oy + 9, 10, 2, PAL.gold);
    c.px(ox + 13, oy + 6, PAL.cream);
    c.px(ox + 17, oy + 4, PAL.cream);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 3: Charcoal Warmer
  {
    const [ox, oy] = iconPos(3);
    c.circle(ox + 16, oy + 16, 8, PAL.saffronDark);
    c.circle(ox + 16, oy + 16, 6, PAL.amber);
    c.circle(ox + 16, oy + 16, 3, PAL.cream);
    c.px(ox + 15, oy + 15, '#ffffff');
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 4: Sun / Warmth Emblem Crest
  {
    const [ox, oy] = iconPos(4);
    for (const [rx, ry] of [
      [16, 5], [16, 26], [5, 16], [26, 16],
      [8, 8], [23, 8], [8, 23], [23, 23],
    ]) {
      c.rect(ox + rx - 1, oy + ry - 1, 2, 2, PAL.gold);
    }
    c.circle(ox + 16, oy + 16, 8, PAL.saffron);
    c.circle(ox + 16, oy + 16, 5, PAL.gold);
    c.circle(ox + 16, oy + 16, 3, PAL.cream);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 5: Clock
  {
    const [ox, oy] = iconPos(5);
    c.circle(ox + 16, oy + 16, 10, PAL.slateLight);
    c.circle(ox + 16, oy + 16, 8, PAL.indigoDark);
    c.rect(ox + 15, oy + 10, 2, 7, PAL.gold);
    c.rect(ox + 15, oy + 16, 6, 2, PAL.cream);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 6: Compass
  {
    const [ox, oy] = iconPos(6);
    c.circle(ox + 16, oy + 16, 10, PAL.saffron);
    c.circle(ox + 16, oy + 16, 7, PAL.indigoDark);
    c.rect(ox + 15, oy + 8, 2, 8, PAL.gold);
    c.rect(ox + 15, oy + 16, 2, 6, PAL.frostEdge);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 7: Sound
  {
    const [ox, oy] = iconPos(7);
    c.rect(ox + 9, oy + 12, 5, 8, PAL.cream);
    c.rect(ox + 14, oy + 9, 4, 14, PAL.gold);
    c.rect(ox + 20, oy + 13, 2, 6, PAL.amber);
    c.rect(ox + 23, oy + 11, 2, 10, PAL.amber);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }

  // Row 1 (8..15): Expressive Shaded NPC Portraits
  const portraits = [
    { bg: '#261e36', hair: '#cfd8e3', scarf: '#d47c46', coat: '#63436e', bun: true },
    { bg: '#1b2b2b', hair: '#3e5446', scarf: '#8f3939', coat: '#3c5247', cap: true },
    { bg: '#182f3b', hair: '#1d1624', scarf: '#cf7446', coat: '#276678' },
    { bg: '#26293d', hair: '#9e5432', scarf: '#e68a2e', coat: '#4e5b73', cap: true },
    { bg: '#252138', hair: '#dfe6f0', scarf: '#c4863b', coat: '#5c546e', glasses: true },
    { bg: '#301d28', hair: '#261e26', scarf: '#e8c474', coat: '#8a3946', bun: true },
    { bg: '#24293d', hair: '#d67a29', scarf: '#fff2bd', coat: '#3d4f6e', cap: true },
    { bg: '#1b2b45', hair: '#1c1824', scarf: '#e68a2e', coat: '#2b5876', bun: true },
  ];
  portraits.forEach((p, i) => {
    const [ox, oy] = iconPos(8 + i);
    c.rect(ox + 1, oy + 1, 30, 30, p.bg);
    c.rect(ox, oy, 32, 1, PAL.gold);
    c.rect(ox, oy + 31, 32, 1, PAL.gold);
    c.rect(ox, oy, 1, 32, PAL.gold);
    c.rect(ox + 31, oy, 1, 32, PAL.gold);
    c.rect(ox + 6, oy + 22, 20, 9, p.coat);
    c.rect(ox + 9, oy + 20, 14, 4, p.scarf);
    c.rect(ox + 10, oy + 9, 12, 11, PAL.skinMid);
    c.rect(ox + 11, oy + 8, 10, 12, PAL.skinMid);
    c.rect(ox + 10, oy + 18, 12, 2, '#966146');
    c.rect(ox + 9, oy + 5, 14, 5, p.hair);
    if (p.bun) c.rect(ox + 13, oy + 2, 6, 3, p.hair);
    if (p.cap) c.rect(ox + 8, oy + 7, 16, 2, p.scarf);
    c.px(ox + 13, oy + 13, PAL.ink);
    c.px(ox + 18, oy + 13, PAL.ink);
    if (p.glasses) {
      c.rect(ox + 11, oy + 12, 4, 3, PAL.frostBright, 130);
      c.rect(ox + 17, oy + 12, 4, 3, PAL.frostBright, 130);
      c.px(ox + 15, oy + 13, PAL.ink);
    }
    c.rect(ox + 14, oy + 17, 4, 1, '#9e5c4a');
  });

  // 16: Emergency Warmth Kit
  {
    const [ox, oy] = iconPos(16);
    c.rect(ox + 5, oy + 8, 22, 17, PAL.crimson);
    c.rect(ox + 6, oy + 9, 20, 15, '#c9433e');
    c.rect(ox + 11, oy + 5, 10, 3, PAL.gold);
    c.rect(ox + 14, oy + 11, 4, 11, PAL.cream);
    c.rect(ox + 10, oy + 15, 12, 3, PAL.cream);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }
  // 17..21: Achievement Badges
  const medalColors = [
    ['#e68a2e', '#ffd166'],
    ['#3c839e', '#fff2bd'],
    ['#68799c', '#c9e8f5'],
    ['#bf5c4d', '#ffb74d'],
    ['#b85c1b', '#ffd166'],
  ];
  medalColors.forEach(([rim, core], mIdx) => {
    const [ox, oy] = iconPos(17 + mIdx);
    c.circle(ox + 16, oy + 16, 11, rim);
    c.circle(ox + 16, oy + 16, 8, '#1b2642');
    c.circle(ox + 16, oy + 16, 5, core);
    c.rect(ox + 15, oy + 9, 2, 14, core);
    c.rect(ox + 9, oy + 15, 14, 2, core);
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  });
  // 22: Crisp Frost Snowflake Weather Icon
  {
    const [ox, oy] = iconPos(22);
    c.rect(ox + 15, oy + 5, 2, 22, PAL.frostBright);
    c.rect(ox + 5, oy + 15, 22, 2, PAL.frostBright);
    c.rect(ox + 9, oy + 9, 14, 2, PAL.frostEdge);
    c.rect(ox + 9, oy + 21, 14, 2, PAL.frostEdge);
    c.rect(ox + 13, oy + 7, 6, 2, '#ffffff');
    c.rect(ox + 13, oy + 23, 6, 2, '#ffffff');
    c.rect(ox + 7, oy + 13, 2, 6, '#ffffff');
    c.rect(ox + 23, oy + 13, 2, 6, '#ffffff');
    c.rect(ox + 14, oy + 14, 4, 4, '#ffffff');
    c.outlineBox(ox, oy, 32, 32, PAL.ink);
  }

  c.save(path.join(PUBLIC, 'assets/sprites/ui-icons.png'));
}

// ---------- 5. LAYERED 112x66 TILED JSON MAP (9 LAYERS, 16x16 GRID) ----------
function generateTilemap() {
  const W = 112;
  const H = 66;
  const COLS = 27;

  // Helper converting Kenney RPG Urban (col, row) -> Tiled GID (1-based)
  const k = (col, row) => row * COLS + col + 1;
  // Custom Suryanagar tiles on rows 18..19
  const CUSTOM = {
    DEPOT_L: k(0, 18),
    DEPOT_R: k(1, 18),
    CHAI_L: k(2, 18),
    CHAI_R: k(3, 18),
    CANOPY_TOP: k(4, 18),
    CANOPY_EDGE: k(5, 18),
    TORAN_L: k(6, 18),
    TORAN_R: k(7, 18),
    FAIRY_COLD: k(8, 18),
    FAIRY_WARM: k(9, 18),
    RANGOLI: k(10, 18),
    TULSI: k(11, 18),
    FLOWER_MAT: k(12, 18),
    ARCH_L: k(13, 18),
    ARCH_TOP: k(14, 18),
    ARCH_R: k(15, 18),
    WOOD_BRIDGE: k(16, 18),
    WOOD_RAIL: k(17, 18),
    WATER_F0: k(18, 18),
    WATER_F1: k(19, 18),
    WATER_F2: k(20, 18),
    WATER_F3: k(21, 18),
    PUDDLE: k(22, 18),
    SHELTER_BRICK: k(23, 18),
    SHELTER_WALL_L: k(24, 18),
    SHELTER_WALL_M: k(25, 18),
    SHELTER_DOOR: k(26, 18),
    COBBLE_DARK: k(0, 19),
    COBBLE_MID: k(1, 19),
    SLATE_TERRACE: k(2, 19),
    WALL_SAND_L: k(3, 19),
    WALL_SAND_M: k(4, 19),
    WALL_SAND_R: k(5, 19),
    WALL_TERRA_L: k(6, 19),
    WALL_TERRA_M: k(7, 19),
    WALL_TERRA_R: k(8, 19),
    GHAT_STEP: k(9, 19),
    CURB_TOP: k(10, 19),
    CURB_BOT: k(11, 19),
    DOOR_SAND: k(12, 19),
    DOOR_TERRA: k(13, 19),
    SHUTTER_TERRA: k(14, 19),
    SHUTTER_SAND: k(15, 19),
    COBBLE_DARK_V1: k(0, 20),
    COBBLE_DARK_V2: k(1, 20),
    COBBLE_DARK_V3: k(2, 20),
    COBBLE_MID_V1: k(3, 20),
    COBBLE_MID_V2: k(4, 20),
    COBBLE_MID_V3: k(5, 20),
    SNOW_DRIFT: k(6, 20),
    SNOW_MOUND: k(7, 20),
    SNOW_ROCK: k(8, 20),
    CHAI_ROOF_T: k(9, 20),
    CHAI_ROOF_B: k(10, 20),
  };

  // Verified Kenney tiles
  const K = {
    TURF_C: k(1, 1),
    SIDEWALK_C: k(9, 1),
    SIDEWALK_N: k(9, 0),
    SIDEWALK_S: k(9, 2),
    SIDEWALK_W: k(8, 1),
    SIDEWALK_E: k(10, 1),
    SAND_C: k(1, 4),
    SAND_N: k(1, 3),
    SAND_S: k(1, 5),
    SAND_W: k(0, 4),
    SAND_E: k(2, 4),
    SLATE_C: k(9, 4),
    SLATE_N: k(9, 3),
    SLATE_S: k(9, 5),
    WATER_NW: k(8, 6),
    WATER_N: k(9, 6),
    WATER_NE: k(10, 6),
    WATER_W: k(8, 7),
    WATER_C: k(9, 7),
    WATER_E: k(10, 7),
    WATER_SW: k(8, 8),
    WATER_S: k(9, 8),
    WATER_SE: k(10, 8),
    ROAD_DARK: k(6, 16),
    ROAD_MID: k(7, 16),
    CROSSWALK_V: k(0, 15),
    CROSSWALK_H: k(2, 15),
    GHAT_STAIR_L: k(0, 13),
    GHAT_STAIR_R: k(1, 13),
    SIDE_STAIR: k(2, 13),
    ROOF_RED_TL: k(17, 0),
    ROOF_RED_TM: k(18, 0),
    ROOF_RED_TR: k(19, 0),
    ROOF_RED_BL: k(17, 1),
    ROOF_RED_BM: k(18, 1),
    ROOF_RED_BR: k(19, 1),
    WALL_RED_L: k(17, 2),
    WALL_RED_M: k(18, 2),
    WALL_RED_R: k(19, 2),
    ROOF_TAN_TL: k(17, 3),
    ROOF_TAN_TM: k(18, 3),
    ROOF_TAN_TR: k(19, 3),
    ROOF_TAN_BL: k(17, 4),
    ROOF_TAN_BM: k(18, 4),
    ROOF_TAN_BR: k(19, 4),
    WALL_TAN_L: k(17, 5),
    WALL_TAN_M: k(18, 5),
    WALL_TAN_R: k(19, 5),
    DOOR_WOOD: k(13, 10),
    DOOR_DOUBLE: k(14, 10),
    DOOR_RED: k(12, 10),
    SHUTTER: k(11, 10),
    SHOP_GLASS: k(15, 10),
    WIN_1: k(11, 12),
    WIN_2: k(12, 12),
    BENCH_L: k(0, 10),
    BENCH_R: k(1, 10),
    STALL_CRATE: k(3, 11),
    STALL_FRUIT: k(6, 10),
    STALL_VEG: k(7, 10),
    STALL_WOOD: k(4, 10),
    FENCE_IRON: k(5, 13),
    FENCE_WOOD: k(5, 14),
    SIGN_BLUE: k(5, 6),
    SIGN_POST: k(5, 7),
    BARREL: k(10, 9),
    BIN: k(8, 9),
    TREE_TEAL_TOP: k(16, 8),
    TREE_TEAL_BOT: k(16, 9),
    TREE_WARM_TOP: k(16, 11),
    TREE_WARM_BOT: k(16, 12),
    TAXI_TL: k(16, 14),
    TAXI_TR: k(17, 14),
    TAXI_BL: k(16, 15),
    TAXI_BR: k(17, 15),
    POLE_L: k(1, 8),
    POLE_R: k(4, 8),
    LINE_MID: k(2, 8),
  };

  const ground = new Array(W * H).fill(K.SIDEWALK_C);
  const roads = new Array(W * H).fill(0);
  const buildingBase = new Array(W * H).fill(0);
  const decorations = new Array(W * H).fill(0);
  const foreground = new Array(W * H).fill(0);
  const collision = new Array(W * H).fill(0);

  const set = (arr, x, y, gid) => {
    if (x >= 0 && y >= 0 && x < W && y < H) arr[y * W + x] = gid;
  };
  const fill = (arr, x, y, w, h, gid) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) set(arr, x + dx, y + dy, gid);
    }
  };
  const blockTile = (x, y) => set(collision, x, y, 1);

  // --- 1. DISTRICT BASE TERRAIN ---
  // Old Bazaar (x: 0..37): warm evening sandstone plazas & side alleys
  fill(ground, 1, 1, 36, 64, K.SAND_C);
  // Fogline (x: 37..75): frosted teal winter turf & cool slate ghats
  fill(ground, 37, 1, 38, 64, K.TURF_C);
  fill(ground, 46, 12, 8, 42, K.SLATE_C); // West Ghat promenade
  fill(ground, 60, 12, 8, 42, K.SLATE_C); // East Ghat promenade
  // Last Shelter (x: 75..110): winter turf + slate lanes + terracotta shelter courtyard
  fill(ground, 75, 1, 36, 64, K.TURF_C);
  fill(ground, 78, 12, 28, 42, K.SLATE_C);
  fill(ground, 86, 33, 20, 17, CUSTOM.SHELTER_BRICK); // Nayi Roshni Courtyard!

  // --- 2. SURYA CANAL (x: 54..59) + BRIDGES + GHAT STEPS ---
  for (let y = 1; y < H - 1; y++) {
    set(ground, 54, y, K.WATER_W);
    set(ground, 59, y, K.WATER_E);
    blockTile(54, y);
    blockTile(59, y);
    for (let wx = 55; wx <= 58; wx++) {
      set(ground, wx, y, CUSTOM[`WATER_F${(wx + y) % 4}`]);
      blockTile(wx, y);
    }
  }
  // West & East Ghat steps overlooking canal!
  for (let y = 15; y <= 25; y++) {
    set(roads, 52, y, CUSTOM.GHAT_STEP);
    set(roads, 61, y, CUSTOM.GHAT_STEP);
  }
  // Central Stone Bridge (y: 30..33 across x: 54..59)
  for (let y = 30; y <= 33; y++) {
    for (let x = 54; x <= 59; x++) {
      set(ground, x, y, K.SLATE_C);
      set(roads, x, y, K.SIDEWALK_C);
      set(collision, x, y, 0); // clear water collision on bridge!
    }
  }
  for (let x = 54; x <= 59; x++) {
    set(decorations, x, 29, K.FENCE_IRON);
    set(decorations, x, 34, K.FENCE_IRON);
    blockTile(x, 29);
    blockTile(x, 34);
  }
  // South Wooden Plank Footbridge (y: 50..51 across x: 54..59)
  for (let y = 50; y <= 51; y++) {
    for (let x = 54; x <= 59; x++) {
      set(ground, x, y, K.TURF_C);
      set(roads, x, y, CUSTOM.WOOD_BRIDGE);
      set(collision, x, y, 0);
    }
  }
  for (let x = 54; x <= 59; x++) {
    set(decorations, x, 49, CUSTOM.WOOD_RAIL);
    set(decorations, x, 52, CUSTOM.WOOD_RAIL);
    blockTile(x, 49);
    blockTile(x, 52);
  }

  // --- 3. ROADS & PATHWAYS (with organic stone tile variants) ---
  const darkVariants = [
    CUSTOM.COBBLE_DARK,
    CUSTOM.COBBLE_DARK_V1,
    CUSTOM.COBBLE_DARK_V2,
    CUSTOM.COBBLE_DARK_V3,
  ];
  const midVariants = [
    CUSTOM.COBBLE_MID,
    CUSTOM.COBBLE_MID_V1,
    CUSTOM.COBBLE_MID_V2,
    CUSTOM.COBBLE_MID_V3,
  ];
  const fillCobble = (x, y, w, h, useDark = true) => {
    const pool = useDark ? darkVariants : midVariants;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        const hash = Math.abs((tx * 7 + ty * 13 + tx * ty) % 11);
        const idx = hash < 5 ? 0 : hash < 7 ? 1 : hash < 9 ? 2 : 3;
        set(roads, tx, ty, pool[idx]);
      }
    }
  };

  // Main East-West Avenue (y: 30..33) across Old Bazaar -> Fogline Central Bridge -> East Avenue junction
  fillCobble(3, 30, 51, 4, true);
  fillCobble(60, 30, 7, 4, true);
  // Old Bazaar N-S Main Street (x: 17..20, y: 12..52)
  fillCobble(17, 12, 4, 41, true);
  // Crosswalks
  for (let y = 30; y <= 33; y++) {
    set(roads, 21, y, K.CROSSWALK_V);
    set(roads, 35, y, K.CROSSWALK_V);
  }
  // Fogline West Ferry Path (x: 44..51, y: 18..30) + Ghat stair landing
  fill(roads, 44, 18, 6, 13, CUSTOM.SLATE_TERRACE);
  fill(roads, 49, 18, 3, 4, CUSTOM.SLATE_TERRACE);
  // Fogline East Avenue (x: 62..74, y: 18..51)
  fillCobble(62, 18, 5, 34, false);
  fillCobble(66, 20, 10, 3, false); // Approach to Blocked North Gate (x=75, y=20..22)
  fillCobble(66, 44, 21, 4, false); // South Gate Route (x=75, y=44..47) -> Last Shelter!
  // Last Shelter North & Courtyard Roads
  fillCobble(76, 18, 22, 4, false); // Shortcut route -> Masterji Dev
  fillCobble(79, 20, 4, 28, false); // N-S shelter avenue
  // South Bazaar link (y: 50..51) aligned flush with Wooden Footbridge + curbstones
  fill(roads, 21, 50, 33, 2, K.SIDEWALK_C);
  for (let x = 21; x <= 53; x++) {
    if (x === 37) continue; // Keep Old Bazaar <-> Fogline divider wall intact
    set(decorations, x, 49, CUSTOM.CURB_TOP);
    set(decorations, x, 52, CUSTOM.CURB_BOT);
  }
  for (let x = 86; x <= 105; x++) {
    set(decorations, x, 50, CUSTOM.CURB_BOT);
  }
  // Welcome Rangoli at Shelter Door
  set(roads, 95, 33, CUSTOM.RANGOLI);
  // Icy frost puddles placed in Decorations so cobble/slate stays intact underneath!
  for (const [px, py] of [[26, 31], [47, 29], [64, 38], [81, 35]]) {
    set(decorations, px, py, CUSTOM.PUDDLE);
  }

  // --- 4. PERIMETER & DISTRICT WALLS ---
  for (let x = 0; x < W; x++) {
    set(buildingBase, x, 0, K.FENCE_IRON);
    set(buildingBase, x, H - 1, K.FENCE_IRON);
    blockTile(x, 0);
    blockTile(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    set(buildingBase, 0, y, K.FENCE_IRON);
    set(buildingBase, W - 1, y, K.FENCE_IRON);
    blockTile(0, y);
    blockTile(W - 1, y);
  }

  // District Divider 1: Old Bazaar <-> Fogline (x=37), open at y=30..33 & y=50..51 (footbridge)
  for (let y = 1; y < H - 1; y++) {
    if ((y >= 30 && y <= 33) || (y >= 50 && y <= 51)) continue;
    set(buildingBase, 37, y, CUSTOM.WALL_SAND_M);
    blockTile(37, y);
  }
  set(buildingBase, 37, 29, CUSTOM.ARCH_L);
  blockTile(37, 29);
  for (let ay = 30; ay <= 33; ay++) set(foreground, 37, ay, CUSTOM.ARCH_TOP);
  set(buildingBase, 37, 34, CUSTOM.ARCH_R);
  blockTile(37, 34);

  // District Divider 2: Fogline <-> Last Shelter (x=75), open at y=20..22 (North Shortcut) & y=44..47 (South Gate)
  for (let y = 1; y < H - 1; y++) {
    if ((y >= 20 && y <= 22) || (y >= 44 && y <= 47)) continue;
    set(buildingBase, 75, y, K.FENCE_IRON);
    blockTile(75, y);
  }
  set(buildingBase, 75, 19, CUSTOM.ARCH_L);
  blockTile(75, 19);
  for (let ay = 20; ay <= 22; ay++) set(foreground, 75, ay, CUSTOM.ARCH_TOP);
  set(buildingBase, 75, 23, CUSTOM.ARCH_R);
  blockTile(75, 23);

  const windowTileSpecs = [
    ['old_bazaar', 6, 24],
    ['old_bazaar', 13, 24],
    ['old_bazaar', 7, 11],
    ['old_bazaar', 13, 11],
    ['old_bazaar', 26, 24],
    ['old_bazaar', 31, 24],
    ['old_bazaar', 6, 40],
    ['fogline', 42, 14],
    ['fogline', 47, 14],
    ['fogline', 65, 12],
    ['last_shelter', 84, 12],
    ['last_shelter', 90, 12],
    ['last_shelter', 90, 30],
    ['last_shelter', 93, 30],
    ['last_shelter', 97, 30],
    ['last_shelter', 100, 30],
  ];
  const windowTileKeys = new Set(windowTileSpecs.map(([, wx, wy]) => `${wx},${wy}`));

  // --- 5. ARCHITECTURAL BUILDINGS (3/4 OVERLAPPING ROOFS IN FOREGROUND!) ---
  const buildShop = (bx, by, bw, style = 'red', doorOff = 3, withAwning = true) => {
    for (let dx = 0; dx < bw; dx++) {
      const edge = dx === 0 ? 0 : dx === bw - 1 ? 2 : 1;
      const wx = bx + dx;
      const wy = by + 2;
      const isWinTile = windowTileKeys.has(`${wx},${wy}`);
      // Roof row 0 & row 1 sit in Foreground so player walks seamlessly behind top overhang!
      if (style === 'red') {
        set(foreground, wx, by, edge === 0 ? K.ROOF_RED_TL : edge === 2 ? K.ROOF_RED_TR : K.ROOF_RED_TM);
        set(foreground, wx, by + 1, edge === 0 ? K.ROOF_RED_BL : edge === 2 ? K.ROOF_RED_BR : K.ROOF_RED_BM);
        set(
          buildingBase,
          wx,
          wy,
          isWinTile
            ? CUSTOM.WALL_TERRA_M
            : dx === doorOff
              ? CUSTOM.DOOR_TERRA
              : dx % 2 === 1
                ? CUSTOM.SHUTTER_TERRA
                : edge === 0
                  ? CUSTOM.WALL_TERRA_L
                  : edge === 2
                    ? CUSTOM.WALL_TERRA_R
                    : CUSTOM.WALL_TERRA_M,
        );
      } else if (style === 'tan') {
        set(foreground, wx, by, edge === 0 ? K.ROOF_TAN_TL : edge === 2 ? K.ROOF_TAN_TR : K.ROOF_TAN_TM);
        set(foreground, wx, by + 1, edge === 0 ? K.ROOF_TAN_BL : edge === 2 ? K.ROOF_TAN_BR : K.ROOF_TAN_BM);
        set(
          buildingBase,
          wx,
          wy,
          isWinTile
            ? CUSTOM.WALL_SAND_M
            : dx === doorOff
              ? CUSTOM.DOOR_SAND
              : dx % 2 === 1
                ? CUSTOM.SHUTTER_SAND
                : edge === 0
                  ? CUSTOM.WALL_SAND_L
                  : edge === 2
                    ? CUSTOM.WALL_SAND_R
                    : CUSTOM.WALL_SAND_M,
        );
      } else {
        // Shelter brick
        set(foreground, wx, by, edge === 0 ? K.ROOF_RED_TL : edge === 2 ? K.ROOF_RED_TR : K.ROOF_RED_TM);
        set(foreground, wx, by + 1, edge === 0 ? K.ROOF_RED_BL : edge === 2 ? K.ROOF_RED_BR : K.ROOF_RED_BM);
        set(buildingBase, wx, wy, dx === doorOff ? CUSTOM.SHELTER_DOOR : edge === 0 ? CUSTOM.SHELTER_WALL_L : CUSTOM.SHELTER_WALL_M);
      }
      // Collision ONLY on the building footprint row (by + 1 and by + 2, keeping by walkable above!)
      blockTile(wx, by + 1);
      blockTile(wx, wy);
      if (withAwning && !isWinTile && dx > 0 && dx < bw - 1 && dx !== doorOff && dx % 2 === 0) {
        set(foreground, wx, wy, CUSTOM.CANOPY_EDGE);
      }
    }
  };

  // A. Seva Kendra Supply Depot (Old Bazaar, x: 5..14, y: 22..24)
  buildShop(5, 22, 10, 'tan', 4, false);
  set(buildingBase, 7, 24, CUSTOM.DEPOT_L);
  set(buildingBase, 8, 24, CUSTOM.DEPOT_R);
  set(buildingBase, 11, 24, CUSTOM.DEPOT_L);
  set(buildingBase, 12, 24, CUSTOM.DEPOT_R);
  set(foreground, 6, 25, CUSTOM.TORAN_L);
  set(foreground, 7, 25, CUSTOM.TORAN_R);
  set(decorations, 5, 25, K.STALL_WOOD); blockTile(5, 25);
  set(decorations, 14, 25, K.BARREL); blockTile(14, 25);

  // B. Dadi Kamla's Jasmine Flower Arcade (Old Bazaar North, x: 6..15, y: 9..11)
  buildShop(6, 9, 9, 'red', 4, true);
  set(roads, 14, 15, CUSTOM.FLOWER_MAT);
  set(decorations, 12, 14, K.STALL_FRUIT); blockTile(12, 14);
  set(decorations, 13, 14, K.STALL_VEG); blockTile(13, 14);
  set(decorations, 10, 14, K.BENCH_L); blockTile(10, 14);
  set(decorations, 11, 14, K.BENCH_R); blockTile(11, 14);
  set(decorations, 7, 13, CUSTOM.TULSI); blockTile(7, 13);

  // C. Old Bazaar North-East Spice Shops (x: 24..34, y: 10..12)
  buildShop(24, 10, 10, 'tan', 5, true);
  set(decorations, 25, 13, K.STALL_CRATE); blockTile(25, 13);
  set(decorations, 26, 13, K.STALL_FRUIT); blockTile(26, 13);

  // D. Bazaar Clock-Arch Watchhouse (x: 25..34, y: 22..24)
  buildShop(25, 22, 9, 'red', 4, false);
  set(decorations, 27, 25, K.SIGN_BLUE); blockTile(27, 25);

  // E. Raju's Chai Stall (Old Bazaar South, x: 22..29, y: 40..42)
  buildShop(22, 40, 8, 'red', 3, false);
  for (let cx = 22; cx <= 29; cx++) {
    set(foreground, cx, 40, CUSTOM.CHAI_ROOF_T);
    set(foreground, cx, 41, CUSTOM.CHAI_ROOF_B);
  }
  set(buildingBase, 24, 42, CUSTOM.CHAI_L);
  set(buildingBase, 25, 42, CUSTOM.CHAI_R);
  set(buildingBase, 26, 42, CUSTOM.CHAI_L);
  set(buildingBase, 27, 42, CUSTOM.CHAI_R);
  set(decorations, 22, 44, K.BENCH_L); blockTile(22, 44);
  set(decorations, 23, 44, K.BENCH_R); blockTile(23, 44);

  // F. Old Bazaar South Tenements & Parked Auto
  buildShop(4, 38, 9, 'red', 4, true);
  set(decorations, 9, 34, K.TAXI_TL); set(decorations, 10, 34, K.TAXI_TR);
  set(decorations, 9, 35, K.TAXI_BL); set(decorations, 10, 35, K.TAXI_BR);
  blockTile(9, 34); blockTile(10, 34); blockTile(9, 35); blockTile(10, 35);

  // G. Fogline West Ferry Stone Shelter (x: 41..49, y: 12..14)
  buildShop(41, 12, 8, 'tan', 4, false);
  set(decorations, 50, 15, K.SIGN_BLUE); blockTile(50, 15);
  set(decorations, 42, 16, K.BENCH_L); blockTile(42, 16);
  set(decorations, 43, 16, K.BENCH_R); blockTile(43, 16);

  // H. Fogline East Riverside Houses & Harish's Parked Rickshaw/Taxi
  buildShop(63, 10, 8, 'tan', 3, false);
  set(decorations, 67, 25, K.TAXI_TL); set(decorations, 68, 25, K.TAXI_TR);
  set(decorations, 67, 26, K.TAXI_BL); set(decorations, 68, 26, K.TAXI_BR);
  blockTile(67, 25); blockTile(68, 25); blockTile(67, 26); blockTile(68, 26);

  // I. Last Shelter: Masterji Dev's East Terrace Tenements (x: 82..94, y: 10..12)
  buildShop(82, 10, 12, 'shelter', 6, false);
  set(decorations, 84, 13, CUSTOM.TULSI); blockTile(84, 13);
  set(decorations, 91, 13, K.BENCH_L); blockTile(91, 13);
  set(decorations, 92, 13, K.BENCH_R); blockTile(92, 13);

  // J. Last Shelter: Nayi Roshni Community Shelter Hall (x: 88..102, y: 28..30)
  buildShop(88, 28, 14, 'shelter', 7, false);
  set(foreground, 93, 31, CUSTOM.TORAN_L);
  set(foreground, 94, 31, CUSTOM.TORAN_R);
  set(foreground, 96, 31, CUSTOM.TORAN_L);
  set(foreground, 97, 31, CUSTOM.TORAN_R);
  set(decorations, 90, 32, K.SIGN_BLUE); blockTile(90, 32);
  set(decorations, 100, 32, K.STALL_CRATE); blockTile(100, 32);
  set(decorations, 89, 44, K.BENCH_L); blockTile(89, 44);
  set(decorations, 90, 44, K.BENCH_R); blockTile(90, 44);
  set(decorations, 100, 44, K.BENCH_L); blockTile(100, 44);
  set(decorations, 101, 44, K.BENCH_R); blockTile(101, 44);

  // Trees (Trunk collides, canopy floats in Foreground!)
  const trees = [
    [22, 16, true], [33, 18, true], [15, 48, false],
    [41, 40, false], [48, 42, false], [68, 40, false],
    [84, 24, false], [104, 24, true], [107, 42, true],
    [16, 46, false], [35, 45, false], [40, 26, false],
  ];
  for (const [tx, ty, warm] of trees) {
    set(foreground, tx, ty - 1, warm ? K.TREE_WARM_TOP : K.TREE_TEAL_TOP);
    set(decorations, tx, ty, warm ? K.TREE_WARM_BOT : K.TREE_TEAL_BOT);
    blockTile(tx, ty);
  }

  // Subtle non-blocking winter snow drifts & frosted stones along wall edges & corners
  const snowDecorSpecs = [
    [3, 25, CUSTOM.SNOW_DRIFT], [15, 25, CUSTOM.SNOW_DRIFT],
    [29, 43, CUSTOM.SNOW_DRIFT], [31, 46, CUSTOM.SNOW_MOUND],
    [36, 28, CUSTOM.SNOW_ROCK], [36, 36, CUSTOM.SNOW_MOUND],
    [38, 28, CUSTOM.SNOW_DRIFT], [38, 42, CUSTOM.SNOW_MOUND],
    [43, 35, CUSTOM.SNOW_ROCK], [51, 36, CUSTOM.SNOW_MOUND],
    [61, 40, CUSTOM.SNOW_ROCK], [72, 36, CUSTOM.SNOW_MOUND],
    [77, 36, CUSTOM.SNOW_DRIFT], [103, 33, CUSTOM.SNOW_MOUND],
    [82, 13, CUSTOM.SNOW_DRIFT], [94, 13, CUSTOM.SNOW_DRIFT],
  ];
  for (const [sx, sy, gid] of snowDecorSpecs) {
    if (decorations[sy * W + sx] === 0 && buildingBase[sy * W + sx] === 0 && collision[sy * W + sx] === 0) {
      set(decorations, sx, sy, gid);
    }
  }

  // --- 6. OBJECT LAYERS (Lighting, Interactive, Navigation) ---
  const lightingObjects = [];
  const interactiveObjects = [];
  const navigationObjects = [];
  let objId = 1;
  const makeObj = (name, type, tileX, tileY, propsObj = {}) => ({
    id: objId++,
    name,
    type,
    x: tileX * 16 + 8,
    y: tileY * 16 + 8,
    width: 16,
    height: 16,
    rotation: 0,
    visible: true,
    properties: Object.entries(propsObj).map(([key, value]) => ({
      name: key,
      type: typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? 'float' : 'string',
      value,
    })),
  });

  // Navigation Objects
  navigationObjects.push(makeObj('player_spawn', 'spawn', 11, 31));
  for (const [fx, fy, dist, intensity] of [
    [22, 24, 'old_bazaar', 0.25],
    [32, 32, 'old_bazaar', 0.34],
    [46, 22, 'fogline', 0.64],
    [56, 25, 'fogline', 0.72],
    [56, 39, 'fogline', 0.68],
    [66, 27, 'fogline', 0.62],
    [56, 50, 'fogline', 0.65],
    [68, 45, 'fogline', 0.58],
    [86, 22, 'last_shelter', 0.44],
    [95, 38, 'last_shelter', 0.48],
    [101, 41, 'last_shelter', 0.42],
  ]) {
    navigationObjects.push(makeObj(`fog_${dist}_${fx}_${fy}`, 'fog', fx, fy, { district: dist, intensity }));
  }

  // Interactive Objects
  interactiveObjects.push(makeObj('depot_counter', 'depot', 10, 25, { district: 'old_bazaar' }));
  interactiveObjects.push(makeObj('chai_stall', 'chai_stall', 26, 43, { district: 'old_bazaar' }));
  interactiveObjects.push(makeObj('dadi_kamla', 'npc', 14, 14, { npcId: 'dadi_kamla', district: 'old_bazaar' }));
  interactiveObjects.push(makeObj('imran_bhai', 'npc', 33, 27, { npcId: 'imran_bhai', district: 'old_bazaar' }));
  interactiveObjects.push(makeObj('meera_kabir', 'npc', 46, 17, { npcId: 'meera_kabir', district: 'fogline' }));
  interactiveObjects.push(makeObj('harish', 'npc', 69, 24, { npcId: 'harish', district: 'fogline' }));
  interactiveObjects.push(makeObj('masterji_dev', 'npc', 88, 15, { npcId: 'masterji_dev', district: 'last_shelter' }));
  interactiveObjects.push(makeObj('sister_asha', 'npc', 95, 34, { npcId: 'sister_asha', district: 'last_shelter' }));
  interactiveObjects.push(makeObj('raju_chai', 'npc', 25, 43, { npcId: 'raju_chai', district: 'old_bazaar' }));
  interactiveObjects.push(makeObj('kavita_depot', 'npc', 9, 25, { npcId: 'kavita_depot', district: 'old_bazaar' }));
  interactiveObjects.push(
    makeObj('north_gate_cart', 'obstacle', 75, 21, {
      obstacleId: 'north_gate_cart',
      district: 'fogline',
    }),
  );
  interactiveObjects.push(
    makeObj('central_bridge_barrier', 'obstacle', 55, 31, {
      obstacleId: 'central_bridge_barrier',
      district: 'fogline',
      missionOnly: 'mission_2_fogline',
    }),
  );

  // Supply Crate Pickups (visible rewards for exploration & alternate routes)
  for (const [pid, px, py, supplyType, qty, frame, dist] of [
    ['pickup_bazaar_blanket', 29, 15, 'blanket', 1, 16, 'old_bazaar'],
    ['pickup_bazaar_parcel', 11, 42, 'warmer', 1, 16, 'old_bazaar'],
    ['pickup_fogline_kit', 47, 46, 'emergency_kit', 1, 17, 'fogline'],
    ['pickup_shelter_kit', 85, 25, 'emergency_kit', 1, 17, 'last_shelter'],
  ]) {
    interactiveObjects.push(
      makeObj(pid, 'pickup', px, py, {
        pickupId: pid,
        supplyType,
        quantity: qty,
        frame,
        district: dist,
      }),
    );
  }

  // Signal Braziers / Beacons (optional assistance & warmth landmark targets)
  for (const [bid, bx, by, dist, label] of [
    ['beacon_bazaar_east', 32, 16, 'old_bazaar', 'East Spice Market Brazier'],
    ['beacon_fogline_wharf', 50, 26, 'fogline', 'West Ghat Signal Brazier'],
    ['beacon_shelter_terrace', 102, 26, 'last_shelter', 'East Terrace Signal Brazier'],
  ]) {
    lightingObjects.push(
      makeObj(bid, 'beacon', bx, by, {
        beaconId: bid,
        district: dist,
        label,
      }),
    );
  }

  // Lighting Objects
  lightingObjects.push(makeObj('shelter_bonfire', 'bonfire', 95, 39, { district: 'last_shelter' }));
  for (const [dist, lx, ly, startWarm = false] of [
    ['old_bazaar', 14, 26, true],
    ['old_bazaar', 17, 15, false],
    ['old_bazaar', 28, 29, false],
    ['old_bazaar', 28, 43, true],
    ['fogline', 45, 27, false],
    ['fogline', 53, 29, false],
    ['fogline', 60, 29, false],
    ['fogline', 66, 20, false],
    ['fogline', 67, 43, false],
    ['last_shelter', 81, 19, false],
    ['last_shelter', 89, 36, false],
    ['last_shelter', 101, 36, false],
  ]) {
    lightingObjects.push(makeObj(`lantern_${dist}_${lx}_${ly}`, 'lantern', lx, ly, { district: dist, startWarm }));
  }
  for (const [dist, wx, wy] of windowTileSpecs) {
    lightingObjects.push(makeObj(`window_${dist}_${wx}_${wy}`, 'window', wx, wy, { district: dist }));
  }
  for (const [dist, gx, gy] of [
    ['old_bazaar', 9, 25],
    ['old_bazaar', 24, 43],
    ['old_bazaar', 9, 12],
    ['last_shelter', 92, 31],
    ['last_shelter', 98, 31],
  ]) {
    lightingObjects.push(makeObj(`garland_${dist}_${gx}_${gy}`, 'garland', gx, gy, { district: dist }));
  }

  // --- BFS PATHFINDING CHECKS (verify reachability even with gates & Central Bridge barrier active!) ---
  const verifyBfsFromSpawn = (blockCentralBridge) => {
    const isBlocked = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return true;
      if (collision[y * W + x] > 0) return true;
      if (x === 75 && y >= 20 && y <= 22) return true;
      if (blockCentralBridge && x === 55 && y >= 30 && y <= 33) return true;
      return false;
    };
    const visited = new Set(['11,31']);
    const queue = [[11, 31]];
    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        const key = `${nx},${ny}`;
        if (!visited.has(key) && !isBlocked(nx, ny)) {
          visited.add(key);
          queue.push([nx, ny]);
        }
      }
    }
    const checkpoints = [
      ['Depot', 10, 26],
      ['Chai Stall', 26, 44],
      ['Dadi Kamla', 14, 15],
      ['Imran Bhai', 33, 28],
      ['Meera & Kabir', 46, 18],
      ['Harish', 69, 25],
      ['Masterji Dev', 88, 16],
      ['Sister Asha', 95, 35],
      ['Pickup Bazaar Blanket', 29, 15],
      ['Pickup Bazaar Parcel', 11, 42],
      ['Pickup Fogline Kit', 47, 46],
      ['Pickup Shelter Kit', 85, 25],
      ['Beacon Bazaar', 32, 16],
      ['Beacon Fogline', 50, 26],
      ['Beacon Shelter', 102, 26],
    ];
    for (const [label, tx, ty] of checkpoints) {
      if (!visited.has(`${tx},${ty}`)) {
        throw new Error(`Map BFS check failed (${blockCentralBridge ? 'alt-route' : 'main'}): ${label} (${tx},${ty}) unreachable!`);
      }
    }
  };
  verifyBfsFromSpawn(false);
  verifyBfsFromSpawn(true);

  const tiledMap = {
    compressionlevel: -1,
    height: H,
    infinite: false,
    layers: [
      { data: ground, height: H, id: 1, name: 'Ground', opacity: 1, type: 'tilelayer', visible: true, width: W, x: 0, y: 0 },
      { data: roads, height: H, id: 2, name: 'Roads', opacity: 1, type: 'tilelayer', visible: true, width: W, x: 0, y: 0 },
      { data: buildingBase, height: H, id: 3, name: 'BuildingBase', opacity: 1, type: 'tilelayer', visible: true, width: W, x: 0, y: 0 },
      { data: decorations, height: H, id: 4, name: 'Decorations', opacity: 1, type: 'tilelayer', visible: true, width: W, x: 0, y: 0 },
      { data: foreground, height: H, id: 5, name: 'Foreground', opacity: 1, type: 'tilelayer', visible: true, width: W, x: 0, y: 0 },
      { data: collision, height: H, id: 6, name: 'Collision', opacity: 0, type: 'tilelayer', visible: false, width: W, x: 0, y: 0 },
      { draworder: 'topdown', id: 7, name: 'Lighting', opacity: 1, objects: lightingObjects, type: 'objectgroup', visible: true, x: 0, y: 0 },
      { draworder: 'topdown', id: 8, name: 'Interactive', opacity: 1, objects: interactiveObjects, type: 'objectgroup', visible: true, x: 0, y: 0 },
      { draworder: 'topdown', id: 9, name: 'Navigation', opacity: 1, objects: navigationObjects, type: 'objectgroup', visible: true, x: 0, y: 0 },
    ],
    nextlayerid: 10,
    nextobjectid: objId,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    tiledversion: '1.11.0',
    tileheight: 16,
    tilesets: [
      {
        columns: COLS,
        firstgid: 1,
        image: '../tilesets/suryanagar-tileset.png',
        imageheight: 22 * 16,
        imagewidth: COLS * 16,
        margin: 0,
        name: 'suryanagar',
        spacing: 0,
        tilecount: COLS * 22,
        tileheight: 16,
        tiles: [{ id: 0, properties: [{ name: 'collides', type: 'bool', value: true }] }],
        tilewidth: 16,
      },
    ],
    tilewidth: 16,
    type: 'map',
    version: '1.10',
    width: W,
  };

  ensureDir(path.join(PUBLIC, 'assets/maps'));
  // Compact JSON reduces mobile & browser parse payload by ~80%
  fs.writeFileSync(path.join(PUBLIC, 'assets/maps/suryanagar.json'), JSON.stringify(tiledMap));
}

// ---------- 6. HARMONIC ADAPTIVE MUSIC STEMS ----------
function writeWav(filePath, samples, sampleRate = 22050) {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, buffer);
}

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

function generateHarmonicStems() {
  const SR = 22050;
  const loopSec = 16;
  const N = SR * loopSec;
  const chordRoots = [50, 50, 48, 48, 45, 45, 48, 50];

  // Layer 0: Subtle nocturnal harmonic drone
  const layer0 = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const swell = 0.75 + 0.25 * Math.sin((t / loopSec) * Math.PI * 2);
    const drone = 0.08 * Math.sin(2 * Math.PI * 73.416 * t) + 0.05 * Math.sin(2 * Math.PI * 110.0 * t);
    layer0[i] = drone * swell;
  }
  writeWav(path.join(PUBLIC, 'assets/audio/music_layer0_wind.wav'), layer0, SR);

  // Layer 1: Plucked kalimba pulse
  const layer1 = new Float32Array(N);
  const arp = [0, 7, 12, 14, 15, 12, 7, 3];
  for (let s = 0; s < 32; s++) {
    const freq = midiToFreq(chordRoots[Math.floor(s / 4)] + arp[s % arp.length] + 12);
    const start = Math.floor(s * 0.5 * SR);
    const dur = Math.floor(0.9 * SR);
    for (let k = 0; k < dur; k++) {
      const lt = k / SR;
      const env = Math.min(1, lt / 0.008) * Math.exp(-lt * 4.5);
      layer1[(start + k) % N] += (Math.sin(2 * Math.PI * freq * lt) + 0.25 * Math.sin(4 * Math.PI * freq * lt)) * env * 0.16;
    }
  }
  writeWav(path.join(PUBLIC, 'assets/audio/music_layer1_pulse.wav'), layer1, SR);

  // Layer 2: Warm string pad
  const layer2 = new Float32Array(N);
  for (let bar = 0; bar < 8; bar++) {
    const root = chordRoots[bar];
    const tones = [midiToFreq(root + 12), midiToFreq(root + 19), midiToFreq(root + 26)];
    const start = bar * 2 * SR;
    const len = 2.4 * SR;
    for (let k = 0; k < len; k++) {
      const lt = k / SR;
      const env = Math.sin(Math.min(1, lt / 2.4) * Math.PI);
      let sum = 0;
      for (const f of tones) sum += Math.sin(2 * Math.PI * f * lt) * 0.5 + Math.sin(2 * Math.PI * f * 1.003 * lt) * 0.35;
      layer2[(start + k) % N] += sum * env * 0.075;
    }
  }
  writeWav(path.join(PUBLIC, 'assets/audio/music_layer2_strings.wav'), layer2, SR);

  // Layer 3: Hearth acoustic melody
  const layer3 = new Float32Array(N);
  const melody = [
    [0.0, 74, 1.2], [1.5, 76, 0.7], [2.0, 77, 1.4], [3.5, 79, 0.8],
    [4.0, 81, 1.6], [6.0, 79, 0.9], [7.0, 77, 1.2], [8.0, 76, 1.5],
    [10.0, 74, 1.0], [11.0, 72, 1.0], [12.0, 74, 1.6], [14.0, 76, 1.2], [15.0, 74, 1.0],
  ];
  for (const [sec, midi, dur] of melody) {
    const freq = midiToFreq(midi);
    const start = Math.floor(sec * SR);
    const len = Math.floor(dur * SR);
    for (let k = 0; k < len; k++) {
      const lt = k / SR;
      const env = Math.min(1, lt / 0.02) * Math.exp(-lt * 2.4);
      const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * lt);
      const sig = Math.sin(2 * Math.PI * freq * vib * lt) * 0.65 + Math.sin(4 * Math.PI * freq * vib * lt) * 0.25;
      layer3[(start + k) % N] += sig * env * 0.18;
    }
  }
  writeWav(path.join(PUBLIC, 'assets/audio/music_layer3_melody.wav'), layer3, SR);

  // Warmth Ripple swell SFX
  const rippleSamples = new Float32Array(Math.floor(1.35 * SR));
  const notes = [293.66, 369.99, 440, 587.33, 880];
  for (let i = 0; i < rippleSamples.length; i++) {
    const t = i / SR;
    const p = i / rippleSamples.length;
    let sum = 0;
    notes.forEach((f, idx) => {
      const dt = t - idx * 0.08;
      if (dt > 0) sum += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 2.5) * 0.28;
    });
    rippleSamples[i] = Math.tanh(sum * (1 - p * 0.2)) * 0.72;
  }
  writeWav(path.join(PUBLIC, 'assets/audio/sfx_ripple.wav'), rippleSamples, SR);
}

// ---------- 7. FIX KENNEY TTF CMAP SENTINEL FOR CHROMIUM OTS ----------
function fixKenneyFontCmaps() {
  const fontDir = path.join(PUBLIC, 'assets/fonts');
  for (const fileName of ['kenpixel_mini.ttf', 'kenpixel_square.ttf', 'kenpixel.ttf']) {
    const fontPath = path.join(fontDir, fileName);
    if (!fs.existsSync(fontPath)) continue;
    const data = Buffer.from(fs.readFileSync(fontPath));
    const numTables = data.readUInt16BE(4);
    const tables = new Map();
    for (let i = 0; i < numTables; i++) {
      const entryOff = 12 + i * 16;
      const tag = data.toString('ascii', entryOff, entryOff + 4);
      const off = data.readUInt32BE(entryOff + 8);
      const len = data.readUInt32BE(entryOff + 12);
      tables.set(tag, { entryOff, off, len });
    }
    const cmap = tables.get('cmap');
    const head = tables.get('head');
    if (!cmap || !head) continue;

    let changed = false;
    const numSub = data.readUInt16BE(cmap.off + 2);
    for (let j = 0; j < numSub; j++) {
      const subOff = data.readUInt32BE(cmap.off + 8 + j * 8);
      const so = cmap.off + subOff;
      if (data.readUInt16BE(so) !== 4) continue;
      const segCount = data.readUInt16BE(so + 6) / 2;
      const endPos = so + 14 + 2 * (segCount - 1);
      const startPos = so + 16 + 2 * segCount + 2 * (segCount - 1);
      const deltaPos = so + 16 + 4 * segCount + 2 * (segCount - 1);
      if (data.readUInt16BE(endPos) === 0xffff && data.readUInt16BE(startPos) === 0xffff) {
        if (data.readInt16BE(deltaPos) !== 1) {
          data.writeInt16BE(1, deltaPos);
          changed = true;
        }
      }
    }
    if (!changed) continue;

    const calcChecksum = (buf) => {
      let sum = 0;
      const aligned = Math.ceil(buf.length / 4) * 4;
      for (let k = 0; k < aligned; k += 4) {
        let word = 0;
        for (let b = 0; b < 4; b++) {
          word = ((word << 8) | (k + b < buf.length ? buf[k + b] : 0)) >>> 0;
        }
        sum = (sum + word) >>> 0;
      }
      return sum >>> 0;
    };

    data.writeUInt32BE(0, head.off + 8);
    for (const { entryOff, off, len } of tables.values()) {
      const ck = calcChecksum(data.subarray(off, off + len));
      data.writeUInt32BE(ck, entryOff + 4);
    }
    const whole = (0xb1b0afba - calcChecksum(data)) >>> 0;
    data.writeUInt32BE(whole, head.off + 8);
    fs.writeFileSync(fontPath, data);
  }
}

if (process.argv.includes('--winter')) {
  generateWinterArt(PixelCanvas, PUBLIC);
  generatePlayerSheet();
  process.exit(0);
}

generateTileset();
generatePlayerSheet();
generateNpcSheet();
generateWorldProps();
generateEmotesAndUi();
generateTilemap();
generateWinterArt(PixelCanvas, PUBLIC);
generateHarmonicStems();
fixKenneyFontCmaps();

console.log('Generated unified night-graded Kenney + Suryanagar 16x16 tileset, 16x20 character animations, 9-layer Tiled JSON map, and adaptive audio!');
