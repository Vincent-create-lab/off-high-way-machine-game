import { PALETTE } from '../geo/palette.js';
import { getActiveProject } from '../registries/projectRegistry.js';

const W = {
  CORE_CELLS: 512,
  CELL: 0.25,
  HALF: 64,
  GRID_N: 513,
  CHUNK_CELLS: 128,
  CHUNKS: 4,
  OUTER_HALF: 160,
  MAX_REBUILD: 4,
  MAX_STEP_DH: 0.30
};
const V_TOTAL = W.GRID_N * W.GRID_N;
const height = new Float32Array(V_TOTAL);
const baseHeight = new Float32Array(V_TOTAL);
const compaction = new Float32Array(V_TOTAL);
const seedHeight = new Float32Array(V_TOTAL);
const seedCompaction = new Float32Array(V_TOTAL);
const dirty = new Set();
const st = {
  inited: false,
  group: null,
  chunks: [],
  mat: null,
  tex: null,
  sharedIdx: null,
  lodIdx: null,
  sharedAttr: null,
  lodAttr: null,
  pumpId: 0,
  volDelta: 0,
  rebuiltTotal: 0,
  ruts: 0,
  pitFrac: 0.18
};
let cols = null;

function idx(ix, iz) { return iz * W.GRID_N + ix; }
function clampI(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

function initColors(THREE) {
  if (cols) return cols;
  const c = (k) => new THREE.Color(PALETTE[k]);
  cols = {
    top: c('DIRT_DRY'),
    wet: c('DIRT_WET'),
    clay: c('TERRACOTTA').lerp(c('RUST'), 0.45),
    sand: c('SKY_WARM').lerp(c('DIRT_DRY'), 0.35),
    rock: c('ROCK'),
    rockDk: c('ROCK_DK'),
    green: c('GREEN'),
    greenLt: c('GREEN_LT'),
    tmp: new THREE.Color()
  };
  return cols;
}

function makeSoilTex(THREE) {
  if (st.tex || typeof document === 'undefined') return st.tex;
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = PALETTE.CREAM;
  ctx.fillRect(0, 0, 1024, 1024);
  let seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // Smooth painterly radial watercolor patches (zero sharp pixel speckles)
  const tones = [PALETTE.DIRT_DRY, PALETTE.SKY_WARM, PALETTE.CREAM, PALETTE.DIRT_WET];
  for (let i = 0; i < 42; i++) {
    const cx = rnd() * 1024;
    const cy = rnd() * 1024;
    const rad = 90 + rnd() * 180;
    const col = tones[(rnd() * tones.length) | 0];
    const grad = typeof ctx.createRadialGradient === 'function' ? ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, col);
      grad.addColorStop(1, PALETTE.CREAM);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = col;
    }
    ctx.globalAlpha = 0.08 + rnd() * 0.07;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Soft wide organic ground strata ribbons
  ctx.globalAlpha = 0.045;
  ctx.strokeStyle = PALETTE.DIRT_DRY;
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  for (let y = 48; y < 1024; y += 96) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(320, y + (rnd() - 0.5) * 44, 700, y + (rnd() - 0.5) * 44, 1024, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.RepeatWrapping) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  st.tex = tex;
  return tex;
}

function outerHeight(x, z) {
  const edge = Math.max(Math.abs(x) - 84, Math.abs(z) - 84, 0);
  if (edge <= 0) return 0;
  const t = Math.min(1, edge / 28);
  const wave = Math.sin(x * 0.055) * Math.cos(z * 0.048) * 2.0 + Math.sin((x + z) * 0.03) * 0.9;
  return t * t * (1.2 + Math.max(-0.3, wave));
}

function sampleCore(arr, x, z) {
  const gx = clampI((x + W.HALF) / W.CELL, 0, W.CORE_CELLS);
  const gz = clampI((z + W.HALF) / W.CELL, 0, W.CORE_CELLS);
  const x0 = Math.min(W.CORE_CELLS - 1, gx | 0);
  const z0 = Math.min(W.CORE_CELLS - 1, gz | 0);
  const tx = gx - x0;
  const tz = gz - z0;
  const i00 = idx(x0, z0);
  const a = arr[i00] * (1 - tx) + arr[i00 + 1] * tx;
  const b = arr[i00 + W.GRID_N] * (1 - tx) + arr[i00 + W.GRID_N + 1] * tx;
  return a * (1 - tz) + b * tz;
}

export function sampleHeight(x, z) {
  if (Math.abs(x) <= W.HALF && Math.abs(z) <= W.HALF) return sampleCore(height, x, z);
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const tz = z - z0;
  const a = outerHeight(x0, z0) * (1 - tx) + outerHeight(x0 + 1, z0) * tx;
  const b = outerHeight(x0, z0 + 1) * (1 - tx) + outerHeight(x0 + 1, z0 + 1) * tx;
  return a * (1 - tz) + b * tz;
}

export function sampleLayer(x, z) {
  if (Math.abs(x) > W.HALF || Math.abs(z) > W.HALF) return 'topsoil';
  const d = sampleCore(baseHeight, x, z) - sampleCore(height, x, z);
  if (d < 0.6) return 'topsoil';
  if (d < 2.0) return 'clay';
  return d < 3.6 ? 'sand' : 'rock';
}

export function sampleCompaction(x, z) {
  if (Math.abs(x) > W.HALF || Math.abs(z) > W.HALF) return 0;
  return sampleCore(compaction, x, z);
}

function writeVertexColor(out, k, i, wx = 0, wz = 0) {
  const d = baseHeight[i] - height[i];
  const comp = compaction[i];
  const c = cols.tmp;
  // Smooth low-frequency spatial variation instead of per-vertex random noise
  const gr = Math.sin(wx * 0.16) * Math.cos(wz * 0.14) * 0.014;
  if (d < -0.025) c.copy(cols.wet).lerp(cols.clay, 0.35).lerp(cols.sand, Math.min(0.78, (-d) * 0.95));
  else if (d <= 0.03) c.copy(cols.top);
  else if (d < 0.65) c.copy(cols.top).lerp(cols.wet, Math.min(0.86, (d - 0.03) * 2.2));
  else if (d < 2.0) c.copy(cols.wet).lerp(cols.clay, (d - 0.65) / 1.35 * 0.85);
  else if (d < 3.6) c.copy(cols.sand).lerp(cols.clay, 0.25);
  else c.copy(cols.rockDk).lerp(cols.rock, Math.max(0, 1 - (d - 3.6) / 1.5) * 0.35);
  if (comp > 0.02) c.lerp(cols.wet, Math.min(0.42, comp * 0.75)).lerp(cols.rockDk, Math.max(0, comp - 0.35) * 0.55);
  out[k] = Math.min(1, Math.max(0, c.r + gr));
  out[k + 1] = Math.min(1, Math.max(0, c.g + gr * 0.85));
  out[k + 2] = Math.min(1, Math.max(0, c.b + gr * 0.7));
}

function buildSharedIndices() {
  if (st.sharedIdx) return st.sharedIdx;
  const n = W.CHUNK_CELLS;
  const row = n + 1;
  const arr = new Uint16Array(n * n * 6);
  let p = 0;
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const a = z * row + x, b = a + 1, c = a + row, d = c + 1;
      arr[p++] = a; arr[p++] = c; arr[p++] = b;
      arr[p++] = b; arr[p++] = c; arr[p++] = d;
    }
  }
  st.sharedIdx = arr;
  return arr;
}

function buildLodIndices() {
  if (st.lodIdx) return st.lodIdx;
  const n = W.CHUNK_CELLS;
  const row = n + 1;
  const arr = new Uint16Array((n >> 1) * (n >> 1) * 6);
  let p = 0;
  for (let z = 0; z < n; z += 2) {
    for (let x = 0; x < n; x += 2) {
      const a = z * row + x, b = a + 2, c = a + row * 2, d = c + 2;
      arr[p++] = a; arr[p++] = c; arr[p++] = b;
      arr[p++] = b; arr[p++] = c; arr[p++] = d;
    }
  }
  return (st.lodIdx = arr);
}

function rebuildChunk(cid) {
  if (!st.chunks[cid] || !cols) return;
  const cx = cid % W.CHUNKS;
  const cz = (cid / W.CHUNKS) | 0;
  const x0 = cx * W.CHUNK_CELLS;
  const z0 = cz * W.CHUNK_CELLS;
  const n = W.CHUNK_CELLS + 1;
  const geo = st.chunks[cid].geometry;
  const pos = geo.attributes.position.array;
  const norm = geo.attributes.normal.array;
  const col = geo.attributes.color.array;
  const uv = geo.attributes.uv?.array;
  const span = 2 * W.CELL;
  let edited = false;
  for (let lz = 0; lz < n; lz++) {
    const gz = z0 + lz;
    const wz = -W.HALF + gz * W.CELL;
    for (let lx = 0; lx < n; lx++) {
      const gx = x0 + lx;
      const wx = -W.HALF + gx * W.CELL;
      const vi = lz * n + lx;
      const k = vi * 3;
      const gi = idx(gx, gz);
      pos[k] = wx;
      pos[k + 1] = height[gi];
      pos[k + 2] = wz;
      if (!edited && Math.abs(height[gi] - baseHeight[gi]) > 0.005) edited = true;
      if (uv) { uv[vi * 2] = wx * 0.06; uv[vi * 2 + 1] = wz * 0.06; }
      const hl = gx > 0 ? height[gi - 1] : height[gi];
      const hr = gx < W.CORE_CELLS ? height[gi + 1] : height[gi];
      const hd = gz > 0 ? height[gi - W.GRID_N] : height[gi];
      const hu = gz < W.CORE_CELLS ? height[gi + W.GRID_N] : height[gi];
      const nx = (hl - hr) / span;
      const nz = (hd - hu) / span;
      const inv = 1 / Math.hypot(nx, 1, nz);
      norm[k] = nx * inv;
      norm[k + 1] = inv;
      norm[k + 2] = nz * inv;
      writeVertexColor(col, k, gi, wx, wz);
    }
  }
  if (edited && st.sharedAttr && geo.index !== st.sharedAttr) geo.setIndex(st.sharedAttr);
  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
  geo.attributes.color.needsUpdate = true;
  if (geo.attributes.uv) geo.attributes.uv.needsUpdate = true;
  geo.computeBoundingSphere();
}

function markDirtyRange(minX, maxX, minZ, maxZ) {
  const c0x = clampI(((minX - 1) / W.CHUNK_CELLS) | 0, 0, W.CHUNKS - 1);
  const c1x = clampI(((maxX + 1) / W.CHUNK_CELLS) | 0, 0, W.CHUNKS - 1);
  const c0z = clampI(((minZ - 1) / W.CHUNK_CELLS) | 0, 0, W.CHUNKS - 1);
  const c1z = clampI(((maxZ + 1) / W.CHUNK_CELLS) | 0, 0, W.CHUNKS - 1);
  for (let cz = c0z; cz <= c1z; cz++) {
    for (let cx = c0x; cx <= c1x; cx++) dirty.add(cz * W.CHUNKS + cx);
  }
}

export function flushDirty(limit = W.MAX_REBUILD) {
  const cap = Math.min(Math.max(1, limit | 0), W.MAX_REBUILD);
  let rebuilt = 0;
  for (const cid of dirty) {
    dirty.delete(cid);
    if (st.chunks[cid]) {
      rebuildChunk(cid);
      rebuilt++;
      st.rebuiltTotal++;
    }
    if (rebuilt >= cap) break;
  }
  return { rebuilt, remaining: dirty.size };
}

function scheduleFlush() {
  if (st.pumpId || !dirty.size || typeof requestAnimationFrame === 'undefined') return;
  st.pumpId = requestAnimationFrame(() => {
    st.pumpId = 0;
    flushDirty(W.MAX_REBUILD);
    if (dirty.size) scheduleFlush();
  });
}

function gridBounds(x, z, r) {
  return [
    clampI(Math.floor((x - r + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1),
    clampI(Math.ceil((x + r + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1),
    clampI(Math.floor((z - r + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1),
    clampI(Math.ceil((z + r + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1)
  ];
}

function smoothSlope(x0, x1, z0, z1, passes = 2) {
  const a0 = clampI(x0 - 3, 1, W.CORE_CELLS - 2);
  const a1 = clampI(x1 + 3, 1, W.CORE_CELLS - 2);
  const b0 = clampI(z0 - 3, 1, W.CORE_CELLS - 2);
  const b1 = clampI(z1 + 3, 1, W.CORE_CELLS - 2);
  const maxDh = W.MAX_STEP_DH;
  for (let p = 0; p < passes; p++) {
    for (let gz = b0; gz <= b1; gz++) {
      for (let gx = a0; gx <= a1; gx++) {
        const gi = idx(gx, gz);
        for (const nb of [gi + 1, gi + W.GRID_N]) {
          const diff = height[gi] - height[nb];
          if (Math.abs(diff) > maxDh) {
            const shift = (diff - Math.sign(diff) * maxDh) * 0.46;
            height[gi] -= shift;
            height[nb] += shift;
          } else {
            const avgShift = diff * 0.022;
            height[gi] -= avgShift;
            height[nb] += avgShift;
          }
        }
      }
    }
  }
  return [a0, a1, b0, b1];
}

export function dig(x, z, radius, maxDepth, targetY = -Infinity) {
  const rimR = radius >= 0.65 ? radius * 1.30 : radius;
  const [x0, x1, z0, z1] = gridBounds(x, z, rimR);
  const r2 = radius * radius;
  const rim2 = rimR * rimR;
  const cellArea = W.CELL * W.CELL;
  let vol = 0;
  let cells = 0;
  let minY = Infinity;
  for (let gz = z0; gz <= z1; gz++) {
    const dz = -W.HALF + gz * W.CELL - z;
    for (let gx = x0; gx <= x1; gx++) {
      const dx = -W.HALF + gx * W.CELL - x;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rim2) continue;
      const gi = idx(gx, gz);
      if (d2 < r2) {
        const u = 1 - d2 / r2;
        const w = u * u * (3 - 2 * u);
        const nextY = Math.max(-8, targetY, height[gi] - maxDepth * w);
        const dh = height[gi] - nextY;
        if (dh > 0) {
          height[gi] = nextY;
          compaction[gi] *= (1 - 0.75 * w);
          vol += dh * cellArea;
          cells++;
        }
        if (height[gi] < minY) minY = height[gi];
      } else if (radius >= 0.65) {
        const rw = Math.sin(((Math.sqrt(d2) - radius) / (rimR - radius)) * Math.PI);
        height[gi] = Math.min(8, height[gi] + maxDepth * 0.22 * rw);
      }
    }
  }
  const lay = sampleLayer(x, z);
  if (cells) {
    const [sx0, sx1, sz0, sz1] = smoothSlope(x0, x1, z0, z1, 1);
    st.volDelta -= vol;
    markDirtyRange(sx0, sx1, sz0, sz1);
    scheduleFlush();
    if (st.inited && vol > 0.003 && radius >= 0.65) {
      window.EM?.core?.emit?.('soil:change', { kind: 'dig', x, z, volume: vol, layer: lay });
    }
  }
  return { volume: vol, cells, minY, layer: lay };
}

export function deposit(x, z, radius, volume) {
  if (volume <= 0) return { volume: 0, cells: 0, maxY: sampleHeight(x, z) };
  const [x0, x1, z0, z1] = gridBounds(x, z, radius);
  const r2 = radius * radius;
  const hits = [];
  let wSum = 0;
  for (let gz = z0; gz <= z1; gz++) {
    const dz = -W.HALF + gz * W.CELL - z;
    for (let gx = x0; gx <= x1; gx++) {
      const dx = -W.HALF + gx * W.CELL - x;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r2) continue;
      const u = 1 - d2 / r2;
      const w = Math.pow(u, 1.45);
      hits.push(idx(gx, gz), w);
      wSum += w;
    }
  }
  if (!wSum) return { volume: 0, cells: 0, maxY: sampleHeight(x, z) };
  const scale = volume / (wSum * W.CELL * W.CELL);
  let maxY = -Infinity;
  for (let p = 0; p < hits.length; p += 2) {
    const gi = hits[p];
    const dh = hits[p + 1] * scale;
    height[gi] = Math.min(8, height[gi] + dh);
    compaction[gi] = Math.max(0, compaction[gi] - 0.55);
    if (height[gi] > maxY) maxY = height[gi];
  }
  const [sx0, sx1, sz0, sz1] = smoothSlope(x0, x1, z0, z1, 1);
  st.volDelta += volume;
  markDirtyRange(sx0, sx1, sz0, sz1);
  scheduleFlush();
  if (st.inited && volume > 0.003 && radius >= 0.7) {
    window.EM?.core?.emit?.('soil:change', { kind: 'dump', x, z, volume, layer: 'topsoil' });
  }
  return { volume, cells: hits.length >> 1, maxY };
}

export function rut(x, z, radius = 0.36, depth = 0.015) {
  if (Math.abs(x) > W.HALF - 1 || Math.abs(z) > W.HALF - 1) return 0;
  const [x0, x1, z0, z1] = gridBounds(x, z, radius);
  const r2 = radius * radius;
  let cells = 0;
  for (let gz = z0; gz <= z1; gz++) {
    const dz = -W.HALF + gz * W.CELL - z;
    for (let gx = x0; gx <= x1; gx++) {
      const dx = -W.HALF + gx * W.CELL - x;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r2) continue;
      const gi = idx(gx, gz);
      const w = 1 - d2 / r2;
      if (compaction[gi] < 0.65 && baseHeight[gi] - height[gi] < 0.06) {
        height[gi] -= depth * w;
        compaction[gi] = Math.min(0.55, compaction[gi] + 0.09 * w);
        cells++;
      }
    }
  }
  if (cells) {
    st.ruts++;
    markDirtyRange(x0, x1, z0, z1);
    scheduleFlush();
  }
  return cells;
}

export function compact(x, z, radius, strength = 0.25) {
  const [x0, x1, z0, z1] = gridBounds(x, z, radius);
  const r2 = radius * radius;
  let sum = 0;
  let cells = 0;
  for (let gz = z0; gz <= z1; gz++) {
    const dz = -W.HALF + gz * W.CELL - z;
    for (let gx = x0; gx <= x1; gx++) {
      const dx = -W.HALF + gx * W.CELL - x;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r2) continue;
      const gi = idx(gx, gz);
      const w = 1 - d2 / r2;
      const prev = compaction[gi];
      const next = Math.min(1, prev + strength * w);
      compaction[gi] = next;
      height[gi] -= (next - prev) * 0.04;
      sum += next;
      cells++;
    }
  }
  if (cells) {
    markDirtyRange(x0, x1, z0, z1);
    scheduleFlush();
  }
  return { avgCompaction: cells ? sum / cells : 0, cells };
}

function makeOuterStrip(THREE, x0, x1, z0, z1) {
  const sx = Math.round(x1 - x0);
  const sz = Math.round(z1 - z0);
  const segX = Math.max(4, Math.round(sx / 4));
  const segZ = Math.max(4, Math.round(sz / 4));
  const geo = new THREE.PlaneGeometry(sx, sz, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i);
    const wz = pos.getZ(i);
    const h = outerHeight(wx, wz);
    pos.setY(i, h);
    if (uv) uv.setXY(i, wx * 0.06, wz * 0.06);
    const edgeDist = Math.max(Math.abs(wx), Math.abs(wz)) - 68;
    const meadowMix = Math.min(0.82, Math.max(0, edgeDist / 24));
    const c = cols.tmp.copy(cols.top).lerp(cols.greenLt, meadowMix * 0.55).lerp(cols.green, Math.min(0.75, Math.max(0, h * 0.26) + meadowMix * 0.45));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) uv.needsUpdate = true;
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, st.mat);
  m.receiveShadow = true;
  return m;
}

function createCoreChunks(THREE) {
  const vCount = (W.CHUNK_CELLS + 1) * (W.CHUNK_CELLS + 1);
  st.sharedAttr = new THREE.BufferAttribute(buildSharedIndices(), 1);
  st.lodAttr = new THREE.BufferAttribute(buildLodIndices(), 1);
  for (let cid = 0; cid < W.CHUNKS * W.CHUNKS; cid++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vCount * 2), 2));
    geo.setIndex(st.lodAttr);
    const mesh = new THREE.Mesh(geo, st.mat);
    mesh.name = `TERRAIN_CHUNK_${cid}`;
    mesh.receiveShadow = true;
    st.chunks[cid] = mesh;
    st.group.add(mesh);
    rebuildChunk(cid);
  }
}

export function flattenRect(x0, x1, z0, z1, targetY = 0) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  const gx0 = clampI(Math.floor((minX + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  const gx1 = clampI(Math.ceil((maxX + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  const gz0 = clampI(Math.floor((minZ + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  const gz1 = clampI(Math.ceil((maxZ + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  let cells = 0;
  for (let gz = gz0; gz <= gz1; gz++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const gi = idx(gx, gz);
      if (Math.abs(height[gi] - targetY) > 1e-4) {
        height[gi] = targetY;
        cells++;
      }
    }
  }
  if (cells) {
    markDirtyRange(gx0, gx1, gz0, gz1);
    scheduleFlush();
  }
  return { cells };
}

export function carvePitProgress(frac = 1) {
  const f = clampI(Number(frac) || 0, 0, 1);
  st.pitFrac = f;
  const pit = getActiveProject()?.pitSpec || { center: [3, -17], hx: 17, hz: 9, maxDepth: 2.2 };
  const cx = pit.center?.[0] ?? 3;
  const cz = pit.center?.[1] ?? -17;
  const outerHx = (pit.hx ?? (pit.size ? pit.size[0] * 0.5 : 17)) + 1;
  const outerHz = (pit.hz ?? (pit.size ? pit.size[1] * 0.5 : 9)) + 1;
  const innerHx = Math.max(4, outerHx - 3);
  const innerHz = Math.max(3, outerHz - 3);
  const slopeX = Math.max(1, outerHx - innerHx);
  const slopeZ = Math.max(1, outerHz - innerHz);
  const pitDepth = Math.min(2.2, pit.maxDepth ?? 2.2) * 0.91 * f;
  const gx0 = clampI(Math.floor((cx - outerHx + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  const gx1 = clampI(Math.ceil((cx + outerHx + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  const gz0 = clampI(Math.floor((cz - outerHz + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  const gz1 = clampI(Math.ceil((cz + outerHz + W.HALF) / W.CELL), 1, W.CORE_CELLS - 1);
  let changed = 0;
  for (let gz = gz0; gz <= gz1; gz++) {
    const wz = -W.HALF + gz * W.CELL;
    const dz = Math.max(0, Math.abs(wz - cz) - innerHz);
    for (let gx = gx0; gx <= gx1; gx++) {
      const wx = -W.HALF + gx * W.CELL;
      const dx = Math.max(0, Math.abs(wx - cx) - innerHx);
      const t = clampI(1 - Math.max(dx / slopeX, dz / slopeZ), 0, 1);
      if (t <= 0) continue;
      let y;
      if (t < 0.42) {
        const u = t / 0.42;
        y = -pitDepth * 0.46 * (u * u * (3 - 2 * u));
      } else if (t < 0.58) {
        const u = (t - 0.42) / 0.16;
        y = -pitDepth * (0.46 + 0.04 * u);
      } else {
        const u = (t - 0.58) / 0.42;
        y = -pitDepth * (0.50 + 0.50 * (u * u * (3 - 2 * u)));
      }
      const gi = idx(gx, gz);
      if (Math.abs(height[gi] - y) > 0.005) {
        height[gi] = y;
        compaction[gi] = 0;
        changed++;
      }
    }
  }
  if (changed) {
    markDirtyRange(gx0, gx1, gz0, gz1);
    if (st.inited) scheduleFlush();
  }
  return { frac: f, changed, pitDepth: +pitDepth.toFixed(3) };
}

export function seedShowcase() {
  carvePitProgress(0.18);
  // Excavated spoil mound at building rim PIT_SPOIL_WEST for exc -> loa -> dmp relay
  deposit(-13.0, 2.5, 2.6, 5.5);
  // Light pre-compacted haul strip south of building
  for (let x = -4; x <= 8; x += 2.0) compact(x, 8.5, 1.4, 0.72);
  if (st.inited) {
    while (dirty.size) flushDirty(W.MAX_REBUILD);
  }
  seedHeight.set(height);
  seedCompaction.set(compaction);
}

/**
 * 序列化相对开局基线的地形高程/压实增量（清零 #15）
 */
export function exportDelta() {
  const out = [];
  for (let i = 0; i < V_TOTAL; i++) {
    const dh = height[i] - seedHeight[i];
    const dc = compaction[i] - seedCompaction[i];
    if (Math.abs(dh) > 0.004 || Math.abs(dc) > 0.004) {
      out.push([i, +height[i].toFixed(3), +compaction[i].toFixed(3)]);
    }
  }
  return out.length > 6000 ? out.slice(0, 6000) : out;
}

export function importDelta(delta) {
  height.set(seedHeight);
  compaction.set(seedCompaction);
  if (Array.isArray(delta)) {
    for (const entry of delta) {
      if (!Array.isArray(entry) || entry.length < 2) continue;
      const gi = entry[0] | 0;
      if (gi < 0 || gi >= V_TOTAL) continue;
      height[gi] = Number(entry[1]) || 0;
      if (entry.length >= 3) compaction[gi] = Number(entry[2]) || 0;
    }
  }
  for (let cid = 0; cid < W.CHUNKS * W.CHUNKS; cid++) dirty.add(cid);
  if (st.inited) {
    while (dirty.size) flushDirty(W.MAX_REBUILD);
  }
}

export function resetTerrain() {
  height.fill(0);
  baseHeight.fill(0);
  compaction.fill(0);
  seedShowcase();
  if (st.inited) {
    for (let cid = 0; cid < W.CHUNKS * W.CHUNKS; cid++) dirty.add(cid);
    while (dirty.size) flushDirty(W.MAX_REBUILD);
  }
}

/**
 * 清零 #17：不再暴力删除场景中所有 PlaneGeometry 网格
 */
export function init(THREE, scene, gradMap = null) {
  if (st.inited) return st.group;
  initColors(THREE);
  const tex = makeSoilTex(THREE);
  st.mat = new THREE.MeshToonMaterial(
    Object.assign({ vertexColors: true, gradientMap: gradMap }, tex ? { map: tex } : {})
  );
  st.group = new THREE.Group();
  st.group.name = 'WORLD_TERRAIN';
  createCoreChunks(THREE);
  const H = W.HALF;
  const O = W.OUTER_HALF;
  st.group.add(
    makeOuterStrip(THREE, -O, O, -O, -H),
    makeOuterStrip(THREE, -O, O, H, O),
    makeOuterStrip(THREE, -O, -H, -H, H),
    makeOuterStrip(THREE, H, O, -H, H)
  );
  scene.add(st.group);
  st.inited = true;
  seedShowcase();
  return st.group;
}

export function getStats() {
  return {
    chunks: st.chunks.length,
    dirty: dirty.size,
    rebuiltTotal: st.rebuiltTotal,
    volDelta: st.volDelta,
    ruts: st.ruts,
    hasTex: !!st.tex
  };
}

export const worldApi = {
  init,
  sampleHeight,
  sampleLayer,
  sampleCompaction,
  dig,
  deposit,
  compact,
  rut,
  flushDirty,
  flattenRect,
  carvePitProgress,
  exportDelta,
  importDelta,
  resetTerrain,
  seedShowcase,
  getStats
};
