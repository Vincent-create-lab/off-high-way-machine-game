import { PALETTE, createSharedGradientMap } from '../../geo/palette.js';
import { cylGeo, mergeGeos } from '../../geo/builder.js';

export const SUPERMARKET_FOOTPRINT = { center: [3, -17], hall: { w: 38, d: 22, h: 8.5 }, dock: { cx: 26, cz: -17, w: 8, d: 14 }, plaza: { cx: 3, cz: 1, w: 38, d: 14 } };

function slabGeo(THREE, w, h, d, bevel = false) {
  const hw = w * 0.5, hd = d * 0.5, s = new THREE.Shape();
  s.moveTo(-hw, -hd); s.lineTo(hw, -hd); s.lineTo(hw, hd); s.lineTo(-hw, hd); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: bevel, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }).rotateX(-Math.PI * 0.5);
}
function rampGeo(THREE, len, h, d) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, 0.05); s.lineTo(0, h); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d * 0.5);
}
function bakeColor(THREE, geo, key) {
  const ng = geo.index ? geo.toNonIndexed() : geo; if (ng !== geo) geo.dispose();
  const n = ng.attributes.position.count, c = new Float32Array(n * 3), tmp = new THREE.Color(PALETTE[key]);
  for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
  ng.setAttribute('color', new THREE.BufferAttribute(c, 3)); return ng;
}
const addG = (bk, geo, key) => { (bk[key] || (bk[key] = [])).push(geo); };
const addP = (THREE, bk, x, y, z, w, h, d, key, bv = false) => addG(bk, slabGeo(THREE, w, h, d, bv).translate(x, y, z), key);

function mkCanvas(THREE, w, h, draw, extra = {}) {
  if (typeof document === 'undefined') return { mat: new THREE.MeshBasicMaterial({ color: PALETTE.UI_INK }), cv: null, ctx: null, tex: null };
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
  return { mat: new THREE.MeshBasicMaterial(Object.assign({ map: tex }, extra)), cv, ctx, tex };
}
const defaultBanner = (THREE, w, h, l1, l2) => mkCanvas(THREE, w, h, (ctx) => {
  ctx.fillStyle = PALETTE.UI_INK; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.TEAL; ctx.fillRect(0, 0, w, 10);
  ctx.strokeStyle = PALETTE.ORANGE; ctx.lineWidth = 4; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.YELLOW_LT; ctx.font = 'bold 18px sans-serif'; ctx.fillText(l1, w * 0.5, h * 0.40);
  ctx.fillStyle = PALETTE.CREAM; ctx.font = 'bold 14px sans-serif'; ctx.fillText(l2 || '', w * 0.5, h * 0.75);
});
const makeFasciaSignMat = (THREE) => mkCanvas(THREE, 1024, 160, (ctx) => {
  ctx.fillStyle = PALETTE.UI_INK; ctx.fillRect(0, 0, 1024, 160);
  ctx.fillStyle = PALETTE.TEAL; ctx.fillRect(0, 0, 152, 160);
  ctx.fillStyle = PALETTE.ORANGE; ctx.fillRect(0, 0, 1024, 9);
  ctx.fillStyle = PALETTE.GREEN_LT; ctx.fillRect(0, 151, 1024, 9);
  ctx.strokeStyle = PALETTE.CREAM; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(76, 80, 42, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.GREEN_LT; ctx.beginPath(); ctx.ellipse(76, 80, 16, 28, -0.45, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.CORAL; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(62, 98); ctx.lineTo(90, 62); ctx.stroke();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.YELLOW_LT; ctx.font = 'bold 62px sans-serif'; ctx.fillText('鲜达超级大卖场', 184, 76);
  ctx.fillStyle = PALETTE.CORAL; ctx.font = 'bold 42px sans-serif'; ctx.fillText('·', 636, 76);
  ctx.fillStyle = PALETTE.CREAM; ctx.font = 'bold 46px sans-serif'; ctx.fillText('FRESH MART', 668, 76);
  ctx.fillStyle = PALETTE.GREEN_LT; ctx.font = 'bold 20px sans-serif'; ctx.fillText('生鲜果蔬  ·  烘焙冷链  ·  品质百货  ·  新能源泊车', 188, 128);
}).mat;
const makeAisleSignMat = (THREE) => mkCanvas(THREE, 512, 128, (ctx) => {
  const bgs = [PALETTE.GREEN, PALETTE.ORANGE, PALETTE.TEAL, PALETTE.PURPLE];
  [['生鲜果蔬', 'FRESH'], ['烘焙乳品', 'DAIRY'], ['粮油百货', 'DAILY'], ['自助收银', 'PAY']].forEach(([zh, en], i) => {
    const x0 = i * 128; ctx.fillStyle = bgs[i]; ctx.fillRect(x0, 0, 128, 128);
    ctx.strokeStyle = PALETTE.CREAM; ctx.lineWidth = 4; ctx.strokeRect(x0 + 4, 4, 120, 120);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.CREAM; ctx.font = 'bold 24px sans-serif'; ctx.fillText(zh, x0 + 64, 46);
    ctx.fillStyle = PALETTE.YELLOW_LT; ctx.font = 'bold 18px sans-serif'; ctx.fillText(en, x0 + 64, 88);
  });
}, { side: THREE.DoubleSide }).mat;
const makeTotemSignMat = (THREE) => mkCanvas(THREE, 256, 512, (ctx) => {
  ctx.fillStyle = PALETTE.UI_INK; ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = PALETTE.TEAL; ctx.fillRect(0, 0, 256, 130); ctx.fillStyle = PALETTE.ORANGE; ctx.fillRect(0, 130, 256, 8);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.CREAM; ctx.font = 'bold 42px sans-serif'; ctx.fillText('鲜达大卖场', 128, 52);
  ctx.fillStyle = PALETTE.YELLOW_LT; ctx.font = 'bold 24px sans-serif'; ctx.fillText('FRESH MART', 128, 100);
  ctx.fillStyle = PALETTE.CORAL; ctx.font = 'bold 34px sans-serif'; ctx.fillText('P 顾客停车', 128, 224);
  ctx.fillStyle = PALETTE.GREEN_LT; ctx.font = 'bold 32px sans-serif'; ctx.fillText('EV 绿电快充', 128, 316);
  ctx.fillStyle = PALETTE.CREAM; ctx.font = 'bold 26px sans-serif'; ctx.fillText('↑ 主入口 20m', 128, 424);
}, { side: THREE.DoubleSide }).mat;

function buildP0ToP3(THREE, bks) {
  // P0: 38x22m chalk perimeter layout & dock outline on flat ground rim + corner stakes
  for (const z of [-11.1, 11.1]) addP(THREE, bks[0], 0, 0.015, z, 38.4, 0.03, 0.16, 'CLOUD');
  for (const x of [-19.1, 19.1]) addP(THREE, bks[0], x, 0.015, 0, 0.16, 0.03, 22.4, 'CLOUD');
  for (const z of [-7.1, 7.1]) addP(THREE, bks[0], 23.0, 0.015, z, 8.2, 0.03, 0.12, 'CLOUD');
  addP(THREE, bks[0], 27.1, 0.015, 0, 0.12, 0.03, 14.3, 'CLOUD');
  for (const [sx, sz] of [[-19.2, -11.2], [19.2, -11.2], [-19.2, 11.2], [19.2, 11.2], [27.2, -7.2], [27.2, 7.2]]) {
    addP(THREE, bks[0], sx, 0, sz, 0.12, 0.36, 0.12, 'RUST_DK');
    addP(THREE, bks[0], sx, 0.30, sz, 0.15, 0.08, 0.15, 'UI_WARN');
  }
  // P1: Pit rim coping + corner drainage sump box (leaves sunken terrain pit open in P0-P2)
  for (const z of [-10.9, 10.9]) addP(THREE, bks[1], 0, -0.15, z, 38.2, 0.34, 0.42, 'CONCRETE');
  for (const x of [-18.9, 18.9]) addP(THREE, bks[1], x, -0.15, 0, 0.42, 0.34, 22.1, 'CONCRETE');
  addP(THREE, bks[1], 13.2, -2.02, -5.2, 2.2, 0.62, 2.2, 'CONCRETE');
  addP(THREE, bks[1], 13.2, -1.52, -5.2, 1.72, 0.16, 1.72, 'WATER');
  for (let gx = 12.5; gx <= 13.95; gx += 0.35) addP(THREE, bks[1], gx, -1.40, -5.2, 0.06, 0.04, 1.8, 'IRON');
  addG(bks[1], new THREE.CylinderGeometry(0.14, 0.16, 0.85, 8).translate(13.8, -1.05, -5.8), 'STEEL');
  addP(THREE, bks[1], 23.0, 0, 0, 8.2, 0.14, 14.2, 'ROCK_DK');
  // P2: 4x7 = 28 cast-in-place pile caps & exposed rebar cages anchored in the -2m pit floor
  for (let ix = -18; ix <= 18; ix += 6) for (const iz of [-10.4, -3.5, 3.5, 10.4]) {
    const inPit = Math.abs(iz) < 8 && Math.abs(ix) < 18;
    const isColBase = Math.abs(iz) > 8 && !(iz > 0 && ix === 0);
    if (inPit) {
      addG(bks[2], new THREE.CylinderGeometry(0.38, 0.42, 1.72, 8).translate(ix, -1.18, iz), 'ROCK');
      addP(THREE, bks[2], ix, -0.58, iz, 1.12, 0.42, 1.12, 'CONCRETE');
      for (const ox of [-0.22, 0.22]) for (const oz of [-0.22, 0.22]) addG(bks[2], new THREE.CylinderGeometry(0.028, 0.028, 0.48, 5).translate(ix + ox, 0.02, iz + oz), 'RUST_DK');
      addP(THREE, bks[2], ix, 0.18, iz, 0.56, 0.04, 0.56, 'RUST_DK');
    } else {
      addG(bks[2], new THREE.CylinderGeometry(0.34, 0.38, 1.65, 8).translate(ix, -0.82, iz), 'ROCK');
      addP(THREE, bks[2], ix, -0.18, iz, 1.08, 0.34, 1.08, 'CONCRETE');
      const barH = isColBase ? 0.72 : 0.18;
      for (const ox of [-0.15, 0.15]) for (const oz of [-0.15, 0.15]) addG(bks[2], new THREE.CylinderGeometry(0.024, 0.024, barH, 5).translate(ix + ox, 0.14 + barH * 0.5, iz + oz), 'RUST_DK');
    }
  }
  // P3: Thick raft slab (y=-0.45..+0.42) sealing the pit + retail floor + east 1.2m dock & ramp
  addP(THREE, bks[3], 0, -0.45, 0, 38.2, 0.87, 22.2, 'CONCRETE');
  addP(THREE, bks[3], 0, 0.42, 0, 37.5, 0.04, 21.5, 'CLOUD');
  for (let ix = -18; ix <= 18; ix += 6) {
    addP(THREE, bks[3], ix, 0.42, -10.5, 0.64, 0.24, 0.64, 'CONCRETE');
    if (ix !== 0) addP(THREE, bks[3], ix, 0.42, 10.5, 0.64, 0.24, 0.64, 'CONCRETE');
  }
  addP(THREE, bks[3], 23.0, 0, 0, 8.2, 0.08, 14.2, 'ASPHALT');
  addP(THREE, bks[3], 22.9, 0.06, -1.4, 7.8, 0.24, 11.2, 'ROCK_DK');
  addP(THREE, bks[3], 22.9, 0.28, -1.4, 7.8, 0.92, 11.2, 'CONCRETE');
  addP(THREE, bks[3], 26.74, 1.15, -1.4, 0.16, 0.07, 11.2, 'YELLOW');
  addG(bks[3], rampGeo(THREE, 7.6, 1.2, 2.75).translate(19.1, 0.06, 5.58), 'CONCRETE');
}

function buildP4SteelFrame(THREE, bks) {
  for (let ix = -18; ix <= 18; ix += 6) {
    addP(THREE, bks[4], ix, 0.44, -10.55, 0.44, 8.02, 0.44, 'STEEL');
    if (ix !== 0) addP(THREE, bks[4], ix, 0.44, 10.55, Math.abs(ix) <= 6 ? 0.24 : 0.44, 8.02, Math.abs(ix) <= 6 ? 0.28 : 0.44, Math.abs(ix) <= 6 ? 'IRON' : 'STEEL');
    else addP(THREE, bks[4], 0, 7.42, 10.55, 12.2, 0.34, 0.30, 'IRON');
    addP(THREE, bks[4], ix, 8.24, 0, 0.22, 0.24, 21.4, 'STEEL');
    addP(THREE, bks[4], ix, 7.42, 0, 0.18, 0.18, 21.4, 'STEEL');
    for (let j = 0; j < 6; j++) {
      const z0 = -10.2 + j * 3.4;
      addG(bks[4], cylGeo(THREE, [ix, j % 2 ? 7.5 : 8.32, z0], [ix, j % 2 ? 8.32 : 7.5, z0 + 3.4], 0.055, 5), 'RUST');
    }
  }
  for (const pz of [-10.5, -5.2, 0, 5.2, 10.5]) addP(THREE, bks[4], 0, 8.36, pz, 37.8, 0.16, 0.18, 'RUST');
  // 20x4.8m cantilevered entrance canopy truss + 4 pairs of V-shaped steel columns
  addP(THREE, bks[4], 0, 5.06, 15.72, 20.0, 0.44, 0.22, 'IRON');
  addP(THREE, bks[4], 0, 5.06, 11.08, 20.0, 0.44, 0.20, 'STEEL');
  for (const rx of [-9.85, -4.9, 0, 4.9, 9.85]) addP(THREE, bks[4], rx, 5.06, 13.4, 0.22, 0.36, 4.75, 'STEEL');
  for (let bx = -9.6; bx < 9.5; bx += 1.6) addG(bks[4], cylGeo(THREE, [bx, 5.10, 15.84], [bx + 1.6, 5.46, 15.84], 0.036, 5), 'STEEL');
  for (const vx of [-8.4, -3.2, 3.2, 8.4]) {
    addP(THREE, bks[4], vx, 0.08, 14.55, 0.56, 0.22, 0.56, 'CONCRETE');
    addP(THREE, bks[4], vx, 0.28, 14.55, 0.34, 0.12, 0.34, 'IRON');
    addG(bks[4], cylGeo(THREE, [vx, 0.34, 14.55], [vx - 0.88, 5.08, 14.55], 0.11, 8), 'STEEL');
    addG(bks[4], cylGeo(THREE, [vx, 0.34, 14.55], [vx + 0.88, 5.08, 14.55], 0.11, 8), 'STEEL');
    addP(THREE, bks[4], vx - 0.88, 4.96, 14.55, 0.26, 0.16, 0.26, 'IRON');
    addP(THREE, bks[4], vx + 0.88, 4.96, 14.55, 0.26, 0.16, 0.26, 'IRON');
  }
}

function buildP5EnvelopeInteriorDock(THREE, bks, stage5) {
  [[-13.5, 0.42, 10.88, 11.0, 8.08, 0.28, 'CONCRETE'], [13.5, 0.42, 10.88, 11.0, 8.08, 0.28, 'CONCRETE'],
    [0, 7.40, 10.88, 16.2, 1.12, 0.28, 'IRON'], [-5.1, 0.42, 10.92, 5.8, 0.18, 0.24, 'ROCK_DK'],
    [5.1, 0.42, 10.92, 5.8, 0.18, 0.24, 'ROCK_DK'], [0, 0.42, -10.88, 38.0, 8.08, 0.28, 'CONCRETE'],
    [-18.88, 0.42, 0, 0.28, 8.08, 22.0, 'CONCRETE'], [18.88, 0.42, 0, 0.28, 8.08, 22.0, 'CONCRETE']]
    .forEach((a) => addP(THREE, bks[5], ...a));
  // Vertical metal sun-shading louvers & colorful wing awnings on south flanking wings & west/east walls
  for (const sx of [-13.5, 13.5]) {
    addP(THREE, bks[5], sx, 7.55, 11.05, 10.8, 0.72, 0.08, 'CREAM');
    addP(THREE, bks[5], sx, 7.22, 11.10, 10.8, 0.14, 0.12, 'TEAL');
    for (const ly of [1.45, 7.35]) addP(THREE, bks[5], sx, ly, 11.12, 9.6, 0.10, 0.28, 'IRON');
    for (let aw = 0; aw < 6; aw++) {
      const awCol = ['CORAL', 'CREAM', 'ORANGE', 'TEAL'][aw % 4];
      addG(bks[5], slabGeo(THREE, 1.56, 0.10, 1.15, false).rotateX(0.32).translate(sx - 3.9 + aw * 1.56, 4.45, 11.65), awCol);
    }
  }
  for (let i = 0; i < 11; i++) {
    const lx = 8.9 + i * 0.90, col = i % 3 === 0 ? 'IRON' : 'STEEL';
    addP(THREE, bks[5], -lx, 1.50, 11.16, 0.08, 5.88, 0.30, col);
    addP(THREE, bks[5], lx, 1.50, 11.16, 0.08, 5.88, 0.30, col);
  }
  for (let lz = -8.5; lz <= 8.6; lz += 1.4) {
    addP(THREE, bks[5], -19.12, 1.6, lz, 0.28, 5.8, 0.08, 'STEEL');
    addP(THREE, bks[5], 19.12, 4.9, lz, 0.26, 2.8, 0.08, 'STEEL');
  }
  // 16x6.8m glass curtain wall mullions, transoms & vibrant canopy awning soffit
  for (let mx = -8; mx <= 8; mx += 2) addP(THREE, bks[5], mx, 0.58, 10.98, 0.10, 6.84, 0.16, 'IRON');
  for (const ty of [0.58, 2.86, 5.10, 7.34]) addP(THREE, bks[5], 0, ty, 10.98, 16.1, 0.11, 0.16, 'IRON');
  for (const dx of [-2.06, 2.06]) addP(THREE, bks[5], dx, 0.44, 11.06, 0.14, 2.48, 0.18, 'ORANGE');
  addP(THREE, bks[5], 0, 2.84, 11.06, 4.26, 0.16, 0.18, 'ORANGE');
  addP(THREE, bks[5], 0, 5.44, 13.4, 20.1, 0.12, 4.86, 'CREAM');
  addP(THREE, bks[5], 0, 5.54, 15.80, 20.2, 0.10, 0.16, 'CORAL');
  const awningCols = ['CORAL', 'CREAM', 'TEAL', 'ORANGE'];
  for (let i = 0; i < 25; i++) addP(THREE, bks[5], -9.6 + i * 0.80, 4.96, 13.4, 0.36, 0.10, 4.46, awningCols[i % awningCols.length]);
  // Illuminated fascia signboard (1024x160 CanvasTexture) & transparent curtain wall + skylight glass
  addP(THREE, bks[5], 0, 7.28, 11.10, 14.8, 1.96, 0.22, 'IRON');
  const fascia = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 1.8), makeFasciaSignMat(THREE));
  fascia.name = 'BLD_FASCIA_SIGN'; fascia.position.set(0, 8.26, 11.25); stage5.add(fascia);
  const glsMesh = new THREE.Mesh(mergeGeos(THREE, [
    slabGeo(THREE, 16.0, 6.8, 0.06, false).translate(0, 0.60, 10.95),
    slabGeo(THREE, 14.6, 0.06, 2.35, false).rotateX(0.18).translate(0, 8.98, 1.15),
    slabGeo(THREE, 14.6, 0.06, 2.35, false).rotateX(-0.18).translate(0, 8.98, -1.15)
  ]), new THREE.MeshToonMaterial({ color: PALETTE.GLASS, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide }));
  glsMesh.name = 'BLD_CURTAIN_GLASS'; glsMesh.renderOrder = 2; stage5.add(glsMesh);
  // Visible interior: 6 retail shelf rows, rear fresh produce cases, 5 checkouts, hanging aisle signs & ceiling lights
  const mCols = ['CORAL', 'GREEN_LT', 'ORANGE', 'TEAL', 'PURPLE', 'CREAM'];
  [-11.5, -6.9, -2.3, 2.3, 6.9, 11.5].forEach((ax, ai) => {
    addP(THREE, bks[5], ax, 0.46, -0.7, 1.32, 0.20, 8.8, 'STEEL');
    addP(THREE, bks[5], ax, 0.66, -0.7, 0.34, 2.15, 8.6, 'CONCRETE');
    addP(THREE, bks[5], ax, 0.66, 3.82, 1.24, 1.95, 0.56, ai % 2 ? 'CORAL' : 'TEAL');
    for (let t = 0; t < 3; t++) {
      const sy = 0.96 + t * 0.62;
      addP(THREE, bks[5], ax, sy, -0.7, 1.28, 0.06, 8.5, 'CREAM');
      for (let s = 0; s < 3; s++) addP(THREE, bks[5], ax, sy + 0.06, -3.3 + s * 2.6, 1.16, 0.42, 2.25, mCols[(ai + t * 2 + s) % 6]);
    }
  });
  for (let bx = -13.0; bx <= 13.1; bx += 6.5) {
    [[0.46, -9.85, 6.1, 2.45, 1.15, 'CREAM'], [0.85, -9.32, 5.7, 1.65, 0.16, 'SKY_LOW'],
      [1.05, -9.22, 5.5, 0.32, 0.32, 'GREEN_LT'], [1.68, -9.22, 5.5, 0.30, 0.28, 'ORANGE'],
      [2.68, -9.22, 6.1, 0.28, 0.26, 'TEAL']].forEach(([y, z, w, h, d, k]) => addP(THREE, bks[5], bx, y, z, w, h, d, k));
  }
  [-6.0, -3.0, 0, 3.0, 6.0].forEach((cx) => {
    addP(THREE, bks[5], cx, 0.46, 7.3, 0.92, 0.90, 2.35, 'CREAM');
    addP(THREE, bks[5], cx, 1.36, 7.3, 0.54, 0.06, 1.85, 'IRON');
    addP(THREE, bks[5], cx, 1.26, 8.48, 0.94, 0.14, 0.08, 'TEAL');
    addP(THREE, bks[5], cx + 0.22, 1.42, 7.8, 0.34, 0.28, 0.10, 'IRON');
    addP(THREE, bks[5], cx - 0.34, 0.46, 8.2, 0.06, 2.1, 0.06, 'STEEL');
    addP(THREE, bks[5], cx - 0.34, 2.48, 8.2, 0.32, 0.30, 0.12, 'ORANGE');
  });
  const aisleGeos = [];
  [-6.9, -2.3, 2.3, 6.9].forEach((ax, i) => {
    for (const ox of [-0.8, 0.8]) addP(THREE, bks[5], ax + ox, 4.9, 3.8, 0.04, 2.5, 0.04, 'STEEL');
    const sg = new THREE.PlaneGeometry(2.1, 0.72).translate(ax, 4.55, 3.8), uv = sg.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setX(v, (i + uv.getX(v)) * 0.25);
    aisleGeos.push(sg);
  });
  stage5.add(new THREE.Mesh(mergeGeos(THREE, aisleGeos), makeAisleSignMat(THREE)));
  for (const lx of [-12, -6, 0, 6, 12]) addP(THREE, bks[5], lx, 7.26, -0.5, 0.44, 0.10, 17.6, 'YELLOW_LT');
  // Roof deck, parapet, skylight frame, solar PV array & 4 rooftop HVAC units
  addP(THREE, bks[5], 0, 8.46, 0, 38.2, 0.20, 22.2, 'ROCK');
  for (const z of [-11.0, 11.0]) {
    addP(THREE, bks[5], 0, 8.50, z, 38.3, 0.65, 0.28, 'CREAM');
    addP(THREE, bks[5], 0, 9.15, z, 38.45, 0.12, 0.38, z > 0 ? 'ORANGE' : 'TEAL');
  }
  for (const x of [-19.0, 19.0]) {
    addP(THREE, bks[5], x, 8.50, 0, 0.28, 0.65, 22.2, 'CREAM');
    addP(THREE, bks[5], x, 9.15, 0, 0.38, 0.12, 22.36, 'TEAL');
  }
  addP(THREE, bks[5], 0, 8.66, 0, 15.0, 0.22, 4.9, 'IRON');
  for (let rx = -7.2; rx <= 7.3; rx += 2.4) addP(THREE, bks[5], rx, 8.84, 0, 0.12, 0.56, 4.7, 'STEEL');
  for (const pz of [-6.8, 6.6]) {
    for (let px = -14.0; px <= 14.1; px += 4.0) {
      if (pz < 0 && Math.abs(px) > 11) continue;
      addP(THREE, bks[5], px, 8.66, pz, 3.2, 0.22, 1.9, 'STEEL');
      addG(bks[5], slabGeo(THREE, 3.45, 0.08, 2.35, false).rotateX(0.24).translate(px, 8.96, pz), 'WATER');
    }
  }
  for (const [hx, hz] of [[-14.6, -6.6], [14.6, -6.6], [-14.6, 0.2], [14.6, 0.2]]) {
    addP(THREE, bks[5], hx, 8.66, hz, 3.2, 1.18, 2.3, 'STEEL');
    addP(THREE, bks[5], hx, 8.90, hz + 1.16, 2.5, 0.62, 0.08, 'IRON');
    for (const fx of [-0.72, 0.72]) addG(bks[5], new THREE.CylinderGeometry(0.46, 0.50, 0.26, 10).translate(hx + fx, 9.96, hz), 'IRON');
  }
  // East cold-chain loading dock: 3 roller-shutter doors, bumpers, weather canopy & bollards
  for (const dz of [-4.6, -1.4, 1.8]) {
    addP(THREE, bks[5], 19.06, 1.22, dz, 0.16, 3.05, 2.75, 'IRON');
    addP(THREE, bks[5], 19.12, 1.24, dz, 0.12, 2.86, 2.46, 'STEEL');
    for (let ry = 1.65; ry <= 3.85; ry += 0.44) addP(THREE, bks[5], 19.18, ry, dz, 0.05, 0.08, 2.42, 'IRON');
    addP(THREE, bks[5], 26.2, 1.20, dz, 1.15, 0.06, 2.15, 'IRON');
    for (const bz of [-1.1, 1.1]) addP(THREE, bks[5], 26.86, 0.68, dz + bz, 0.24, 0.52, 0.26, 'IRON');
  }
  addG(bks[5], slabGeo(THREE, 6.6, 0.14, 11.4, false).rotateZ(-0.08).translate(22.3, 4.78, -1.4), 'TEAL');
  addP(THREE, bks[5], 25.55, 4.46, -1.4, 0.16, 0.18, 11.4, 'ORANGE');
  for (const tz of [-6.0, -2.9, 0.2, 3.3]) addG(bks[5], cylGeo(THREE, [19.06, 6.25, tz], [25.2, 4.62, tz], 0.045, 6), 'IRON');
  for (const [bx, bz] of [[27.05, -6.7], [27.05, 3.9], [27.05, 6.9], [23.2, 4.15], [19.5, 4.15]]) {
    const by = bx > 26.9 ? 0.55 : 1.72;
    addG(bks[5], new THREE.CylinderGeometry(0.09, 0.10, 1.05, 8).translate(bx, by, bz), 'YELLOW');
    addG(bks[5], new THREE.CylinderGeometry(0.095, 0.095, 0.10, 8).translate(bx, by + 0.50, bz), 'IRON');
  }
  addG(bks[5], cylGeo(THREE, [19.2, 2.15, 4.22], [26.8, 0.98, 4.22], 0.045, 6), 'YELLOW');
}

function buildP6Plaza(THREE, bks, stage6) {
  addP(THREE, bks[6], 0, 0, 18.0, 38.0, 0.08, 14.0, 'ASPHALT');
  for (const cx of [-18.95, 18.95]) addP(THREE, bks[6], cx, 0.04, 18.0, 0.22, 0.14, 14.0, 'CONCRETE');
  addP(THREE, bks[6], 0, 0.06, 14.2, 11.2, 0.10, 6.4, 'CONCRETE');
  addP(THREE, bks[6], 0, 0.15, 14.2, 10.6, 0.03, 5.8, 'CLOUD');
  addP(THREE, bks[6], 0, 0.06, 23.4, 9.2, 0.10, 3.0, 'CONCRETE');
  for (let zx = -3.3; zx <= 3.4; zx += 1.1) addP(THREE, bks[6], zx, 0.085, 19.6, 0.56, 0.025, 3.2, 'UI_TEXT');
  const drawBank = (x0, count, step, zc, len, ev = false) => {
    for (let i = 0; i <= count; i++) addP(THREE, bks[6], x0 + i * step, 0.085, zc, 0.12, 0.025, len, 'UI_TEXT');
    for (let i = 0; i < count; i++) {
      const sx = x0 + (i + 0.5) * step;
      addP(THREE, bks[6], sx, 0.08, zc + (zc > 18 ? 1.85 : -1.85), 1.6, 0.12, 0.18, 'CONCRETE');
      if (ev) addP(THREE, bks[6], sx, 0.082, zc, step - 0.35, 0.02, len - 0.4, 'GREEN');
    }
  };
  drawBank(-18.4, 5, 2.6, 22.1, 4.5); drawBank(5.4, 5, 2.6, 22.1, 4.5);
  drawBank(-17.8, 2, 2.8, 14.1, 4.4, true); drawBank(12.2, 2, 2.8, 14.1, 4.4);
  for (const ex of [-16.6, -13.4]) {
    addP(THREE, bks[6], ex, 0.08, 12.15, 0.24, 3.15, 0.24, 'STEEL');
    addG(bks[6], cylGeo(THREE, [ex, 2.55, 12.2], [ex, 3.20, 14.8], 0.075, 6), 'STEEL');
    addP(THREE, bks[6], ex, 0.08, 12.65, 0.46, 1.55, 0.32, 'CREAM');
    addP(THREE, bks[6], ex, 0.95, 12.82, 0.32, 0.42, 0.06, 'GREEN_LT');
  }
  addG(bks[6], slabGeo(THREE, 6.2, 0.12, 4.6, false).rotateX(0.14).translate(-15.0, 3.22, 14.0), 'TEAL');
  addG(bks[6], slabGeo(THREE, 6.35, 0.08, 4.75, false).rotateX(0.14).translate(-15.0, 3.16, 14.0), 'CREAM');
  const corralGlass = [];
  for (const kx of [-10.8, 10.8]) {
    addP(THREE, bks[6], kx, 0.08, 14.3, 2.2, 0.08, 3.8, 'CREAM');
    for (const ox of [-1.02, 1.02]) {
      for (const oz of [-1.75, 1.75]) addG(bks[6], new THREE.CylinderGeometry(0.055, 0.055, 2.2, 6).translate(kx + ox, 1.18, 14.3 + oz), 'STEEL');
      addP(THREE, bks[6], kx + ox, 0.65, 14.3, 0.06, 0.12, 3.5, 'TEAL');
    }
    for (let c = 0; c < 4; c++) {
      addP(THREE, bks[6], kx, 0.42, 13.1 + c * 0.58, 0.64, 0.48, 0.72, 'STEEL');
      addP(THREE, bks[6], kx, 0.94, 13.45 + c * 0.58, 0.66, 0.06, 0.06, 'ORANGE');
    }
    corralGlass.push(slabGeo(THREE, 2.35, 0.06, 3.95, false).rotateZ(kx < 0 ? 0.10 : -0.10).translate(kx, 2.32, 14.3));
  }
  const pGlass = new THREE.Mesh(mergeGeos(THREE, corralGlass), new THREE.MeshToonMaterial({ color: PALETTE.GLASS, transparent: true, opacity: 0.40, depthWrite: false, side: THREE.DoubleSide }));
  pGlass.name = 'BLD_PLAZA_GLASS'; pGlass.renderOrder = 2; stage6.add(pGlass);
  const flowerCols = ['PINK', 'CORAL', 'RED', 'PURPLE', 'ORANGE', 'YELLOW_LT'];
  [[-6.8, 16.5, 2.4, 1.6], [6.8, 16.5, 2.4, 1.6], [-18.1, 18.2, 1.5, 2.2], [18.1, 18.2, 1.5, 2.2]].forEach(([px, pz, pw, pd], pi) => {
    addP(THREE, bks[6], px, 0.08, pz, pw, 0.40, pd, 'TERRACOTTA');
    addP(THREE, bks[6], px, 0.44, pz, pw + 0.12, 0.08, pd + 0.12, 'CREAM');
    addP(THREE, bks[6], px, 0.48, pz, pw - 0.28, 0.10, pd - 0.28, 'DIRT_WET');
    addG(bks[6], new THREE.IcosahedronGeometry(0.56, 0).scale(1.2, 0.65, 0.95).translate(px, 0.78, pz), 'GREEN_LT');
    addG(bks[6], new THREE.CylinderGeometry(0.08, 0.11, 1.6, 6).translate(px, 1.25, pz), 'RUST_DK');
    addG(bks[6], new THREE.IcosahedronGeometry(0.82, 1).scale(1.0, 0.85, 1.0).translate(px, 2.35, pz), pi % 2 ? 'GREEN' : 'GREEN_LT');
    for (let fl = 0; fl < 6; fl++) {
      const ang = (fl / 6) * Math.PI * 2 + pi * 0.4;
      const fx = px + Math.cos(ang) * (pw * 0.28), fz = pz + Math.sin(ang) * (pd * 0.28);
      addG(bks[6], new THREE.IcosahedronGeometry(0.14, 0).translate(fx, 0.72 + (fl % 2) * 0.12, fz), flowerCols[(pi * 2 + fl) % flowerCols.length]);
    }
  });
  addP(THREE, bks[6], 4.0, 0.14, 23.6, 1.45, 0.34, 0.56, 'CREAM');
  addP(THREE, bks[6], 4.0, 0.48, 23.6, 1.28, 3.85, 0.34, 'IRON');
  addP(THREE, bks[6], 4.65, 0.48, 23.6, 0.10, 3.85, 0.38, 'CORAL');
  const totemFace = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 3.65), makeTotemSignMat(THREE));
  totemFace.position.set(4.0, 2.40, 23.79); stage6.add(totemFace);
}

function buildScaffoldAndCelebrate(THREE, bld, bks, grad) {
  for (const fx of [-18.4, -9.2, 0, 9.2, 18.4]) addG(bks[7], new THREE.CylinderGeometry(0.055, 0.065, 1.45, 6).translate(fx, 9.92, 11.12), 'STEEL');
  addP(THREE, bks[7], 0, 0.18, 11.9, 4.2, 0.03, 1.8, 'RUST');
  const scG = new THREE.Group(); scG.name = 'BLD_SCAFFOLD'; scG.visible = false;
  const scBk = {}, netGeos = [];
  const addBay = (x0, z0, x1, z1, nx, nz) => {
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, len = Math.hypot(x1 - x0, z1 - z0), isX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (const [px, pz] of [[x0, z0], [x1, z1]]) {
      addG(scBk, new THREE.CylinderGeometry(0.04, 0.04, 7.6, 5).translate(px, 3.8, pz), 'STEEL');
      addG(scBk, new THREE.CylinderGeometry(0.035, 0.035, 7.6, 5).translate(px - nx * 0.65, 3.8, pz - nz * 0.65), 'STEEL');
    }
    for (const y of [2.4, 4.8, 7.2]) addG(scBk, cylGeo(THREE, [x0, y, z0], [x1, y, z1], 0.03, 5), 'STEEL');
    addG(scBk, cylGeo(THREE, [x0, 2.4, z0], [x1, 4.8, z1], 0.025, 4), 'YELLOW_DK');
    for (const y of [2.36, 4.76]) addP(THREE, scBk, cx - nx * 0.32, y, cz - nz * 0.32, isX ? len : 0.52, 0.06, isX ? 0.52 : len, 'RUST');
    const ng = new THREE.PlaneGeometry(len - 0.1, 4.8); if (!isX) ng.rotateY(Math.PI * 0.5);
    netGeos.push(ng.translate(cx + nx * 0.05, 4.8, cz + nz * 0.05));
  };
  // Full perimeter pit safety guardrails (visible P1-P4, auto-hidden P5-P7 with scaffold)
  for (const z of [-11.25, 11.25]) {
    for (const ry of [0.55, 1.05]) addP(THREE, scBk, 0, ry, z, 38.5, 0.07, 0.07, 'YELLOW');
    for (let px = -19.2; px <= 19.3; px += 3.84) addP(THREE, scBk, px, 0, z, 0.10, 1.14, 0.10, 'RUST_DK');
  }
  for (const x of [-19.25, 19.25]) {
    for (const ry of [0.55, 1.05]) addP(THREE, scBk, x, ry, 0, 0.07, 0.07, 22.5, 'YELLOW');
    for (let pz = -11.2; pz <= 11.3; pz += 3.73) addP(THREE, scBk, x, 0, pz, 0.10, 1.14, 0.10, 'RUST_DK');
  }
  for (let i = 0; i < 3; i++) { addBay(-18.8 + i * 2.8, 11.45, -16.0 + i * 2.8, 11.45, 0, 1); addBay(10.4 + i * 2.8, 11.45, 13.2 + i * 2.8, 11.45, 0, 1); }
  for (let i = 0; i < 6; i++) addBay(-19.45, -10.5 + i * 3.5, -19.45, -7.0 + i * 3.5, -1, 0);
  for (let i = 0; i < 9; i++) addBay(-18.0 + i * 4.0, -11.45, -14.0 + i * 4.0, -11.45, 0, -1);
  const scVerts = [];
  for (const [k, gs] of Object.entries(scBk)) for (const g of gs) scVerts.push(bakeColor(THREE, g, k));
  scG.add(new THREE.Mesh(mergeGeos(THREE, scVerts), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad })));
  scG.add(new THREE.Mesh(mergeGeos(THREE, netGeos), new THREE.MeshToonMaterial({ color: PALETTE.GREEN, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })));
  bld.add(scG);
  const cg = new THREE.Group(); cg.name = 'BLD_CELEBRATE'; cg.visible = false;
  const glowGeos = [slabGeo(THREE, 37.8, 0.14, 0.14).translate(0, 9.10, 11.18), slabGeo(THREE, 19.8, 0.10, 0.10).translate(0, 4.98, 15.84)];
  for (const lx of [-12, -6, 0, 6, 12]) glowGeos.push(slabGeo(THREE, 0.32, 0.07, 17.2).translate(lx, 7.21, -0.5));
  for (const fx of [-18.4, -9.2, 0, 9.2, 18.4]) glowGeos.push(new THREE.SphereGeometry(0.11, 7, 5).translate(fx, 10.68, 11.12));
  cg.add(new THREE.Mesh(mergeGeos(THREE, glowGeos), new THREE.MeshBasicMaterial({ color: PALETTE.YELLOW_LT })));
  const celGeos = [], bCols = ['CORAL', 'ORANGE', 'TEAL', 'RED', 'PURPLE', 'PINK', 'CREAM', 'GREEN_LT'];
  for (let i = 0; i < 19; i++) {
    const u = i / 18;
    celGeos.push(bakeColor(THREE, new THREE.SphereGeometry(0.28, 8, 6).translate(-4.2 + u * 8.4, 0.55 + Math.sin(u * Math.PI) * 4.05, 16.05), bCols[i % bCols.length]));
  }
  [[-17.1, 22.0, 'RED'], [-11.9, 22.0, 'TEAL'], [-6.7, 22.0, 'CREAM'], [6.7, 22.0, 'ROYAL_BLUE'],
    [11.9, 22.0, 'CORAL'], [-16.4, 14.1, 'GREEN_LT'], [-13.6, 14.1, 'PURPLE'], [16.4, 14.1, 'ORANGE']].forEach(([cx, cz, col]) => {
    celGeos.push(bakeColor(THREE, slabGeo(THREE, 1.56, 0.56, 3.2, true).translate(cx, 0.36, cz), col));
    celGeos.push(bakeColor(THREE, slabGeo(THREE, 1.32, 0.48, 1.55, true).translate(cx, 0.90, cz - 0.1), 'GLASS'));
    for (const wx of [-0.74, 0.74]) for (const wz of [-1.0, 1.0]) celGeos.push(bakeColor(THREE, new THREE.CylinderGeometry(0.26, 0.26, 0.18, 8).rotateZ(Math.PI * 0.5).translate(cx + wx, 0.32, cz + wz), 'IRON'));
  });
  [[-2.8, 14.8, 'CORAL'], [-1.4, 15.6, 'TEAL'], [0.4, 14.2, 'ORANGE'], [1.9, 15.2, 'PURPLE'],
    [3.1, 13.4, 'PINK'], [-0.6, 12.6, 'RED'], [-2.2, 17.5, 'GREEN_LT'], [1.4, 18.4, 'CREAM'],
    [2.6, 16.8, 'SKY_BLUE'], [-3.8, 13.5, 'YELLOW'], [0.8, 20.6, 'MINT'], [-1.1, 22.8, 'CORAL']].forEach(([sx, sz, col]) => {
    celGeos.push(bakeColor(THREE, new THREE.CylinderGeometry(0.16, 0.21, 0.96, 6).translate(sx, 0.64, sz), col));
    celGeos.push(bakeColor(THREE, new THREE.SphereGeometry(0.16, 7, 5).translate(sx, 1.28, sz), 'CREAM'));
  });
  const celMesh = new THREE.Mesh(mergeGeos(THREE, celGeos), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad }));
  celMesh.castShadow = true; celMesh.receiveShadow = true; cg.add(celMesh);
  const fCount = 24, fShape = new THREE.Shape();
  fShape.moveTo(-0.28, 0); fShape.lineTo(0.28, 0); fShape.lineTo(0, -0.56); fShape.closePath();
  const flagsIm = new THREE.InstancedMesh(new THREE.ShapeGeometry(fShape), new THREE.MeshBasicMaterial({ color: PALETTE.CLOUD, side: THREE.DoubleSide }), fCount);
  flagsIm.name = 'BLD_CELEBRATE_FLAGS';
  const fCols = [PALETTE.CORAL, PALETTE.ORANGE, PALETTE.TEAL, PALETTE.RED, PALETTE.PURPLE, PALETTE.PINK, PALETTE.CREAM, PALETTE.GREEN_LT], fc = new THREE.Color(), flagDummy = new THREE.Object3D();
  for (let i = 0; i < fCount; i++) flagsIm.setColorAt(i, fc.set(fCols[i % fCols.length]));
  if (flagsIm.instanceColor) flagsIm.instanceColor.needsUpdate = true;
  const updateFlags = (t = 0) => {
    for (let i = 0; i < fCount; i++) {
      const u = i / (fCount - 1), segU = (u * 4) % 1;
      flagDummy.position.set(-18.0 + u * 36.0, 10.42 - Math.sin(segU * Math.PI) * 0.28, 11.14);
      flagDummy.rotation.set(0.20 * Math.sin(t * 3.8 + i * 0.55), 0, 0.14 * Math.cos(t * 3.1 + i * 0.8));
      flagDummy.updateMatrix(); flagsIm.setMatrixAt(i, flagDummy.matrix);
    }
    flagsIm.instanceMatrix.needsUpdate = true;
  };
  updateFlags(0); cg.add(flagsIm); bld.add(cg);
  return { bldScaff: scG, celebrate: cg, flagsIm, flagDummy, updateFlags };
}

export function buildSupermarketBuilding(THREE, root, opts = {}) {
  const sampleHeight = opts.sampleHeight || (() => 0), makeDynBanner = opts.makeDynBanner || defaultBanner;
  const [cx, cz] = SUPERMARKET_FOOTPRINT.center;
  const bld = new THREE.Group(); bld.name = 'SITE_SUPERMARKET';
  bld.position.set(cx, Math.max(0, sampleHeight(cx, cz + 12) || 0), cz);
  const bks = Array.from({ length: 8 }, () => ({})), bldStages = [], bldMeshes = [];
  for (let i = 0; i < 8; i++) {
    const sg = new THREE.Group(); sg.name = `BLD_P${i}`; sg.visible = i === 0; sg.scale.y = i === 0 ? 1 : 0.02;
    bld.add(sg); bldStages[i] = sg;
  }
  const pBoard = makeDynBanner(THREE, 256, 80, '鲜达大卖场 · 进度 0%', '基础放线准备中');
  const pBoardMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.45), pBoard.mat);
  pBoardMesh.position.set(11.5, 1.55, 11.65); bldStages[0].add(pBoardMesh);
  buildP0ToP3(THREE, bks); buildP4SteelFrame(THREE, bks);
  buildP5EnvelopeInteriorDock(THREE, bks, bldStages[5]); buildP6Plaza(THREE, bks, bldStages[6]);
  const grad = typeof createSharedGradientMap === 'function' ? createSharedGradientMap(THREE) : null;
  const { bldScaff, celebrate, flagsIm, flagDummy, updateFlags } = buildScaffoldAndCelebrate(THREE, bld, bks, grad);
  const bldAll = [];
  for (let i = 0; i < 8; i++) {
    const arr = [];
    for (const [key, geos] of Object.entries(bks[i])) for (const g of geos) { const bg = bakeColor(THREE, g, key); arr.push(bg); bldAll.push(bg.clone()); }
    if (arr.length) {
      const m = new THREE.Mesh(mergeGeos(THREE, arr), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad }));
      m.castShadow = true; m.receiveShadow = true; bldStages[i].add(m); bldMeshes[i] = m;
    }
  }
  const bldMerged = new THREE.Mesh(mergeGeos(THREE, bldAll), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad }));
  bldMerged.name = 'BLD_MERGED'; bldMerged.visible = false; bldMerged.castShadow = true; bldMerged.receiveShadow = true;
  bld.add(bldMerged); root.add(bld);
  return { group: bld, bldStages, bldMeshes, bldMerged, bldScaff, celebrate, flagsIm, flagDummy, pBoard, pBoardMesh, updateFlags };
}
