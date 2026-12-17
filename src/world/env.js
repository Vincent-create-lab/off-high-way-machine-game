import { PALETTE, createSharedGradientMap } from '../geo/palette.js';
import { extrudeBevel, taperAlong } from '../geo/builder.js';
import { ctBoxGeo, ctBakeCol, ctMergeGeos } from '../city/index.js';

const EN_CFG = { SKY_R: 468, WATER_X: 172, ROAD_Z: -132 };
const enSt = { mounted: false, hooked: false, TH: null, group: null, dummy: null, grad: null, t: 0, clouds: null, birds: null, birdData: [], peds: null, pedData: [], carIm: null, carData: [], boats: null, boatData: [], waves: null, waveData: [], turbBlades: null, turbData: [], parkedIm: null, parkedBays: [], farN: 0 };
const enToon = (T, color, ext) => new T.MeshToonMaterial(Object.assign({ color }, enSt.grad ? { gradientMap: enSt.grad } : null, ext));
const enToonVtx = (T) => new T.MeshToonMaterial(Object.assign({ vertexColors: true }, enSt.grad ? { gradientMap: enSt.grad } : null));
function enAdd(T, G, geo, mat, x, y, z, rx = 0, name = '') {
  const m = new T.Mesh(geo, mat); if (rx) m.rotation.x = rx; m.position.set(x, y, z); if (name) m.name = name; G.add(m); return m;
}
function enInst(T, G, geo, mat, n, name, fn) {
  const im = new T.InstancedMesh(geo, mat, n), d = new T.Object3D(), c = new T.Color();
  for (let i = 0; i < n; i++) fn(i, d, c, im);
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  if (name) im.name = name; G.add(im); return im;
}
function enLoop(im, list, dm, fn) {
  if (!im) return;
  for (let i = 0; i < list.length; i++) { fn(list[i], i, dm); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }
  im.instanceMatrix.needsUpdate = true;
}
function enSky(T, G, P) {
  const geo = new T.SphereGeometry(EN_CFG.SKY_R, 20, 14), pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const top = new T.Color(P.SKY_TOP), low = new T.Color(P.SKY_LOW), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(low).lerp(top, Math.pow(Math.max(0, Math.min(1, pos.getY(i) / EN_CFG.SKY_R)), 0.6));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  enAdd(T, G, geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }), 0, 0, 0, 0, 'ENV_SKY');
  for (const [r, op, dw, nm] of [[19, 0.95, true, 'ENV_SUN_CORE'], [48, 0.16, false, 'ENV_SUN_HALO']]) {
    const m = enAdd(T, G, new T.CircleGeometry(r, 20), new T.MeshBasicMaterial({ color: P.SKY_WARM, fog: false, transparent: true, opacity: op, depthWrite: dw }), -150, 240, 170, 0, nm);
    m.lookAt(0, 0, 0);
  }
}
function enClouds(T, G, P) {
  enSt.clouds = enInst(T, G, new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial({ color: P.CLOUD, transparent: true, opacity: 0.55 }), 30, 'ENV_CLOUDS', (i, d, _, im) => {
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 250;
    d.position.set(Math.cos(a) * r, 132 + Math.random() * 64, Math.sin(a) * r);
    d.scale.set(20 + Math.random() * 26, 4 + Math.random() * 3, 14 + Math.random() * 12);
    d.rotation.y = Math.random() * 3; d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
}
function enHills(T, G, P) {
  enInst(T, G, new T.ConeGeometry(1, 1, 7), enToon(T, P.CLOUD), 48, 'ENV_HILLS', (i, d, c, im) => {
    const far = i >= 26, k = far ? i - 26 : i, n = far ? 22 : 26, r0 = far ? 350 : 270, r1 = far ? 452 : 330, h0 = far ? 58 : 26, h1 = far ? 124 : 62;
    const a = (k / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.18, r = r0 + Math.random() * (r1 - r0), h = h0 + Math.random() * (h1 - h0);
    d.position.set(Math.cos(a) * r, h * 0.5 - 3, Math.sin(a) * r);
    d.scale.set(28 + Math.random() * 46, h, 28 + Math.random() * 46); d.rotation.y = Math.random() * 3; d.updateMatrix();
    im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.set(far ? P.HILL_FAR : P.HILL));
  });
}
function enRiver(T, G, P) {
  const stat = [
    ctBakeCol(T, new T.PlaneGeometry(300, 720).rotateX(-Math.PI / 2).translate(322, -2.6, 0), P.WATER),
    ctBakeCol(T, new T.PlaneGeometry(180, 13).rotateX(-Math.PI / 2).translate(212, 6.2, -34), P.CONCRETE),
    ctBakeCol(T, new T.PlaneGeometry(92, 720).rotateX(-Math.PI / 2).translate(122, -1.2, 0), P.GREEN),
    ctBakeCol(T, new T.PlaneGeometry(170, 720).rotateX(-Math.PI / 2).translate(480, -1.2, 0), P.GREEN),
    ctBakeCol(T, new T.CylinderGeometry(3.2, 4.4, 720, 7).rotateX(Math.PI / 2).translate(EN_CFG.WATER_X, -2, 0), P.ROCK)
  ];
  for (let i = 0; i < 4; i++) stat.push(ctBakeCol(T, new T.CylinderGeometry(1.5, 1.9, 9, 7).translate(160 + i * 36, 1.4, -34), P.CONCRETE));
  for (const dz of [-6.7, 6.7]) stat.push(ctBakeCol(T, ctBoxGeo(T, 180, 1.1, 0.4).translate(212, 6.2, -34 + dz), P.STEEL));
  enAdd(T, G, ctMergeGeos(T, stat), enToonVtx(T), 0, 0, 0, 0, 'ENV_RIVER_STATIC');
  enSt.waves = enInst(T, G, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: P.WATER_LT, transparent: true, opacity: 0.55 }), 18, 'ENV_RIVER_WAVES', (i, d, _, im) => {
    const w = { x: 222 + ((i * 37) % 136), z: -270 + i * 31, len: 10 + (i % 4) * 4, wid: 1.4 + (i % 3) * 0.5, spd: 2.2 + (i % 3) * 0.9 };
    enSt.waveData.push(w); d.position.set(w.x, -2.54, w.z); d.scale.set(w.wid, 1, w.len); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
  for (let i = 0; i < 3; i++) enSt.boatData.push({ x: 232 + i * 22, z: -120 + i * 120, dir: i % 2 ? 1 : -1 });
  const boatGeo = ctMergeGeos(T, [
    ctBakeCol(T, ctBoxGeo(T, 7, 1.1, 2.6).translate(0, -0.15, 0), P.ROYAL_BLUE),
    ctBakeCol(T, ctBoxGeo(T, 7.1, 0.35, 2.7).translate(0, 0.55, 0), P.CORAL),
    ctBakeCol(T, ctBoxGeo(T, 2.4, 1.7, 2.2).translate(-1.2, 1.45, 0), P.CREAM),
    ctBakeCol(T, ctBoxGeo(T, 2.6, 0.25, 2.4).translate(-1.2, 2.38, 0), P.TEAL)
  ]);
  enSt.boats = enInst(T, G, boatGeo, enToonVtx(T), 3, 'ENV_BOATS', () => {});
}
function enFarCity(T, G, P) {
  const cols = [P.CREAM, P.TERRACOTTA, P.SKY_BLUE, P.MINT, P.CORAL, P.STEEL]; let k = 0;
  const im = enInst(T, G, ctBoxGeo(T, 1, 1, 1), enToon(T, P.CLOUD), 64, 'ENV_FAR_CITY', (i, d, c, m) => {
    const a = (i / 64) * Math.PI * 2 + Math.random() * 0.05; if (Math.cos(a) > 0.45) return;
    const r = 132 + Math.random() * 108;
    d.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); d.scale.set(9 + Math.random() * 13, 16 + Math.random() * 58, 9 + Math.random() * 11);
    d.rotation.y = a + Math.PI / 2; d.updateMatrix(); m.setMatrixAt(k, d.matrix); m.setColorAt(k, c.set(cols[i % cols.length])); k++;
  });
  im.count = enSt.farN = k;
  const twGeos = [];
  const twCols = [P.CREAM, P.SKY_BLUE, P.TERRACOTTA];
  for (let i = 0; i < 3; i++) {
    const x = -152 - i * 24, z = -44 + i * 92, hh = 48 + i * 12;
    twGeos.push(
      ctBakeCol(T, ctBoxGeo(T, 16, hh, 16).translate(x, 0, z), twCols[i % twCols.length]),
      ctBakeCol(T, new T.CylinderGeometry(0.4, 0.6, 14, 5).translate(x, hh, z), P.IRON)
    );
  }
  enAdd(T, G, ctMergeGeos(T, twGeos), enToonVtx(T), 0, 0, 0, 0, 'ENV_FAR_TOWERS');
}
function enRoad(T, G, P) {
  const z = EN_CFG.ROAD_Z, cols = [P.RED, P.CORAL, P.TEAL, P.YELLOW, P.ROYAL_BLUE, P.CREAM, P.ORANGE, P.PURPLE];
  const rdGeos = [
    ctBakeCol(T, ctBoxGeo(T, 780, 1.2, 17).translate(0, 10, z), P.CONCRETE),
    ctBakeCol(T, ctBoxGeo(T, 780, 1.4, 0.5).translate(0, 11.2, z - 8.1), P.STEEL),
    ctBakeCol(T, ctBoxGeo(T, 780, 1.4, 0.5).translate(0, 11.2, z + 8.1), P.STEEL)
  ];
  for (let i = 0; i < 15; i++) rdGeos.push(ctBakeCol(T, new T.CylinderGeometry(1.6, 2.2, 11, 6).translate(-364 + i * 52, 4.5, z), P.CONCRETE));
  enAdd(T, G, ctMergeGeos(T, rdGeos), enToonVtx(T), 0, 0, 0, 0, 'ENV_EXPRESSWAY');
  enSt.carIm = enInst(T, G, ctBoxGeo(T, 1, 1, 1), enToon(T, P.CLOUD), 14, 'ENV_TRAFFIC', (i, d, c, im) => {
    const dir = i % 2 ? 1 : -1; enSt.carData.push({ x: -360 + i * 52, dir, spd: 15 + (i % 3) * 3 });
    im.setColorAt(i, c.set(cols[i % cols.length])); d.position.set(-360 + i * 52, 11.2, z + (dir > 0 ? -3.6 : 3.6));
    d.rotation.set(0, dir > 0 ? 0 : Math.PI, 0); d.scale.set(4.4, 1.5, 2); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
}
function enWindmills(T, G, P) {
  const spots = [[-205, 8, -210, 0.7], [-95, 10, -255, 0.25], [105, 9, -250, -0.35], [-235, 9, 105, 1.15]];
  enInst(T, G, new T.CylinderGeometry(0.65, 1.35, 34, 6), enToon(T, P.STEEL), 4, 'ENV_TURBINE_TOWERS', (i, d, _, im) => {
    const [x, y, z, ry] = spots[i];
    enSt.turbData.push({ x, y, z, ry, a: i * 1.1, spd: 0.95 + (i % 2) * 0.25 });
    d.position.set(x, y + 17, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
  enSt.turbBlades = enInst(T, G, new T.ConeGeometry(1.05, 13, 4).scale(1, 1, 0.2).translate(0, 6.5, 0), enToon(T, P.CLOUD), 12, 'ENV_TURBINE_BLADES', () => {});
}
function enPedPose(u) {
  const R = 48.3;
  const un = ((u % 4) + 4) % 4;
  const seg = Math.floor(un);
  const t = un - seg;
  if (seg === 0) return { x: -R + t * 2 * R, z: R, ry: Math.PI * 0.5 };
  if (seg === 1) return { x: R, z: R - t * 2 * R, ry: 0 };
  if (seg === 2) return { x: R - t * 2 * R, z: -R, ry: -Math.PI * 0.5 };
  return { x: -R, z: -R + t * 2 * R, ry: Math.PI };
}
function enLife(T, G, P) {
  enSt.birds = enInst(T, G, new T.ConeGeometry(0.42, 1.7, 3), enToon(T, P.IRON), 14, 'ENV_BIRDS', (i) => {
    enSt.birdData.push({ a: Math.random() * 6.28, r: 46 + Math.random() * 52, y: 26 + Math.random() * 16, s: (i % 2 ? 1 : -1) * (0.12 + Math.random() * 0.1) });
  });
  const pCols = [P.CORAL, P.TEAL, P.YELLOW, P.ROYAL_BLUE, P.PINK, P.ORANGE, P.MINT, P.PURPLE, P.RED, P.CREAM];
  const cCols = [P.RED, P.TEAL, P.CORAL, P.ROYAL_BLUE, P.CREAM, P.YELLOW, P.PURPLE, P.MINT];
  enSt.peds = enInst(T, G, new T.CapsuleGeometry(0.22, 0.82, 3, 5), enToon(T, P.CLOUD), 18, 'ENV_PEDS', (i, _, c, im) => {
    enSt.pedData.push({ u: (i / 18) * 4, s: (0.045 + (i % 3) * 0.012) * (i % 2 ? 1 : -1) });
    im.setColorAt(i, c.set(pCols[i % pCols.length]));
  });
  const parkedGeo = ctMergeGeos(T, [
    extrudeBevel(T, [[-2.0, 0.16], [-2.0, 0.68], [-1.15, 0.78], [1.25, 0.78], [2.0, 0.68], [2.0, 0.16]], 1.74, 0.03, 'x'),
    taperAlong(extrudeBevel(T, [[-0.95, 0.76], [-0.52, 1.28], [0.72, 1.28], [1.24, 0.78]], 1.46, 0.025, 'x'), 0.88, 0.76, 1.28, 'x')
  ]);
  const bays = [
    [28, -54.5, Math.PI * 0.5], [-26, -54.5, Math.PI * 0.5],
    [54.5, -24, 0], [54.5, 2, 0],
    [-54.5, -24, 0], [-54.5, 2, 0],
    [2, 54.5, Math.PI * 0.5], [-24, 54.5, Math.PI * 0.5]
  ];
  enSt.parkedBays = bays;
  enSt.parkedIm = enInst(T, G, parkedGeo, enToon(T, P.CLOUD), bays.length, 'ENV_PARKED', (i, d, c, im) => {
    const [bx, bz, ry] = bays[i];
    d.position.set(bx, 0.02, bz); d.rotation.set(0, ry, 0); d.scale.set(1, 1, 1); d.updateMatrix();
    im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.set(cCols[i % cCols.length]));
  });
}
function enStep(dt) {
  if (!enSt.mounted) return;
  const d = Math.min(0.06, dt || 0), t = (enSt.t += d), dm = enSt.dummy;
  if (enSt.clouds) enSt.clouds.position.x = Math.sin(t * 0.006) * 24;
  for (const b of enSt.boatData) { b.z += b.dir * d * 2.2; if (b.z > 360) b.z = -360; else if (b.z < -360) b.z = 360; }
  enLoop(enSt.boats, enSt.boatData, dm, (b, _, m) => { m.position.set(b.x, -2.2, b.z); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); });
  enLoop(enSt.birds, enSt.birdData, dm, (b, i, m) => {
    b.a += b.s * d; m.position.set(Math.cos(b.a) * b.r, b.y + Math.sin(t * 1.6 + i) * 1.4, Math.sin(b.a) * b.r);
    m.rotation.set(0, -b.a, Math.PI / 2); m.scale.set(1, 1, 1 + 0.35 * Math.sin(t * 7 + i));
  });
  enLoop(enSt.peds, enSt.pedData, dm, (p, i, m) => {
    p.u = (p.u + p.s * d + 4) % 4;
    const pose = enPedPose(p.u);
    m.position.set(pose.x, 0.95 + Math.abs(Math.sin(t * 4 + i)) * 0.04, pose.z);
    m.rotation.set(0, pose.ry, 0); m.scale.set(1, 1, 1);
  });
  enLoop(enSt.carIm, enSt.carData, dm, (c, _, m) => {
    c.x += c.dir * c.spd * d; if (c.x > 380) c.x = -380; else if (c.x < -380) c.x = 380;
    m.position.set(c.x, 11.2, EN_CFG.ROAD_Z + (c.dir > 0 ? -3.6 : 3.6)); m.rotation.set(0, c.dir > 0 ? 0 : Math.PI, 0); m.scale.set(4.4, 1.5, 2);
  });
  enLoop(enSt.waves, enSt.waveData, dm, (w, i, m) => {
    w.z += w.spd * d; if (w.z > 280) w.z = -280;
    m.position.set(w.x, -2.54, w.z); m.rotation.set(0, 0, 0); m.scale.set(w.wid * (0.75 + 0.35 * Math.sin(t * 2.4 + i)), 1, w.len);
  });
  if (enSt.turbBlades && enSt.turbData.length) {
    dm.rotation.order = 'YXZ'; dm.scale.set(1, 1, 1);
    enSt.turbData.forEach((w, ti) => {
      w.a += w.spd * d; dm.position.set(w.x + Math.sin(w.ry) * 1.2, w.y + 34, w.z + Math.cos(w.ry) * 1.2);
      for (let b = 0; b < 3; b++) { dm.rotation.set(0, w.ry, w.a + b * 2.094395); dm.updateMatrix(); enSt.turbBlades.setMatrixAt(ti * 3 + b, dm.matrix); }
    });
    dm.rotation.order = 'XYZ'; enSt.turbBlades.instanceMatrix.needsUpdate = true;
  }
}
function enGetStats() {
  return { mounted: enSt.mounted, clouds: 30, hills: 48, farBuildings: enSt.farN, birds: enSt.birdData.length, peds: enSt.pedData.length, traffic: enSt.carData.length, boats: enSt.boatData.length, waves: enSt.waveData.length, turbines: enSt.turbData.length, drawCalls: 17 };
}
function enMount(T, scene) {
  if (enSt.mounted || !scene || !T || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bucket') === '1')) return enSt.group;
  enSt.mounted = true; enSt.TH = T; enSt.dummy = new T.Object3D(); enSt.group = new T.Group(); enSt.group.name = 'WORLD_ENV';
  enSt.grad = typeof createSharedGradientMap === 'function' ? createSharedGradientMap(T) : null;
  const P = window.EM?.look?.PALETTE || PALETTE, G = enSt.group;
  [enSky, enClouds, enHills, enRiver, enFarCity, enRoad, enWindmills, enLife].forEach((fn) => fn(T, G, P));
  scene.add(G); enStep(0.016);
  G.traverse((o) => { if (o.isInstancedMesh && /^ENV_(BANKS|BRIDGE|ROAD_PILLARS|ROAD_RAILS|FAR_|TURBINE_TOWERS)/.test(o.name)) o.computeBoundingSphere(); });
  return G;
}

function enSetQualityTier(tier) {
  if (!enSt.group) return tier;
  const t = tier === 'low' ? 'low' : (tier === 'balanced' ? 'balanced' : 'high');
  const hideBalanced = new Set([
    'ENV_BIRDS', 'ENV_BOATS', 'ENV_RIVER_WAVES', 'ENV_TURBINE_TOWERS',
    'ENV_TURBINE_BLADES', 'ENV_FAR_CITY', 'ENV_FAR_TOWERS', 'ENV_TRAFFIC',
    'ENV_CLOUDS', 'ENV_PEDS', 'ENV_PARKED', 'ENV_EXPRESSWAY', 'ENV_SUN_HALO'
  ]);
  const hideLow = new Set([
    ...hideBalanced,
    'ENV_HILLS', 'ENV_RIVER_STATIC'
  ]);
  enSt.group.traverse((o) => {
    if (!o.name || o === enSt.group) return;
    if (t === 'high') o.visible = true;
    else if (t === 'balanced') o.visible = !hideBalanced.has(o.name);
    else o.visible = !hideLow.has(o.name);
  });
  return t;
}

export const envApi = {
  init: enMount,
  step: enStep,
  getStats: enGetStats,
  setQualityTier: enSetQualityTier,
  getParkedCarsRef: () => ({ im: enSt.parkedIm, bays: enSt.parkedBays })
};
