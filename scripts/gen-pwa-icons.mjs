import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PALETTE } from '../src/geo/palette.js';

function parseHex(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const tBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tBuf, data])), 0);
  return Buffer.concat([len, tBuf, data, crc]);
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const rowStart = y * (w * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })), pngChunk('IEND', Buffer.alloc(0))]);
}

function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cInk = parseHex(PALETTE.UI_INK);
  const cPlate = parseHex(PALETTE.UI_PLATE);
  const cYel = parseHex(PALETTE.YELLOW);
  const cYelLt = parseHex(PALETTE.YELLOW_LT);
  const cYelDk = parseHex(PALETTE.YELLOW_DK);
  const cIron = parseHex(PALETTE.IRON);
  const cGlass = parseHex(PALETTE.GLASS);
  const cSteel = parseHex(PALETTE.STEEL);
  const cDirt = parseHex(PALETTE.DIRT_WET);

  const setPx = (x, y, c) => {
    const i = (y * size + x) * 4;
    buf[i] = c[0];
    buf[i + 1] = c[1];
    buf[i + 2] = c[2];
    buf[i + 3] = c[3];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let col = v > 0.78 ? cDirt : (v > 0.14 ? cPlate : cInk);

      // Border frame
      const margin = 0.055;
      const inBox = u >= margin && u <= 1 - margin && v >= margin && v <= 1 - margin;
      if (!inBox) col = cInk;

      // Top & bottom hazard stripe
      if ((v >= 0.08 && v <= 0.135) || (v >= 0.865 && v <= 0.92)) {
        if (u >= 0.08 && u <= 0.92) {
          col = Math.floor((u + v) * 16) % 2 === 0 ? cYel : cInk;
        }
      }

      // Track assembly
      if (v >= 0.65 && v <= 0.77 && u >= 0.16 && u <= 0.56) {
        const capL = u < 0.22 ? Math.hypot((u - 0.22) * 1, (v - 0.71) * 1) <= 0.06 : true;
        const capR = u > 0.50 ? Math.hypot((u - 0.50) * 1, (v - 0.71) * 1) <= 0.06 : true;
        if (capL && capR) col = cIron;
        if (v >= 0.69 && v <= 0.73 && (Math.abs(u - 0.23) < 0.025 || Math.abs(u - 0.36) < 0.025 || Math.abs(u - 0.49) < 0.025)) {
          col = cSteel;
        }
      }

      // Upper counterweight & deck
      if (u >= 0.15 && u <= 0.50 && v >= 0.51 && v <= 0.65) {
        col = u < 0.24 ? cYelDk : cYel;
      }

      // Cab shell + glass window
      if (u >= 0.29 && u <= 0.49 && v >= 0.34 && v <= 0.52) {
        col = cYelLt;
        if (u >= 0.33 && u <= 0.46 && v >= 0.37 && v <= 0.47) col = cGlass;
      }

      // Articulated boom & stick
      if (distSeg(u, v, 0.46, 0.55, 0.63, 0.26) <= 0.036 || distSeg(u, v, 0.63, 0.26, 0.76, 0.48) <= 0.028) {
        col = cYel;
      }
      if (distSeg(u, v, 0.47, 0.50, 0.57, 0.35) <= 0.012) {
        col = cSteel;
      }

      // Bucket + teeth
      if (distSeg(u, v, 0.74, 0.48, 0.84, 0.58) <= 0.038 || (u >= 0.70 && u <= 0.83 && v >= 0.55 && v <= 0.64)) {
        col = cIron;
      }

      setPx(x, y, col);
    }
  }
  return encodePng(size, size, buf);
}

const PUB_DIR = path.resolve(process.cwd(), 'public');
fs.mkdirSync(PUB_DIR, { recursive: true });
for (const [name, sz] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const out = path.join(PUB_DIR, name);
  fs.writeFileSync(out, renderIcon(sz));
  console.log(`Generated ${path.relative(process.cwd(), out)} (${sz}x${sz})`);
}
