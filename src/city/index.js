import { PALETTE } from '../geo/palette.js';
import { buildSkyline } from './skyline.js';
import { TRAFFIC_CFG, VEHICLE_KINDS, ctCarPose, buildTraffic, stepTraffic, getTrafficStats, getCarPoses, setMaxVehicles } from './traffic.js';

const ctSt = {
  mounted: false,
  group: null,
  lights: [],
  nsPhase: 'green',
  ewPhase: 'red',
  lastSig: '',
  t: 0,
  TH: null,
  sigCols: null,
  bulbIm: null,
  dummy: null,
  staticGeos: null,
  skyStats: null
};

const ctPut = (im, d, i, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => {
  d.position.set(x, y, z);
  d.rotation.set(0, ry, 0);
  d.scale.set(sx, sy, sz);
  d.updateMatrix();
  im.setMatrixAt(i, d.matrix);
};

function ctBoxGeo(THREE, w, h, d, bevel = false) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, hd);
  s.lineTo(-hw, hd);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: bevel,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 1
  });
  g.rotateX(-Math.PI * 0.5);
  return g;
}

function ctBakeCol(T, geo, colHex) {
  const ng = geo.index ? geo.toNonIndexed() : geo;
  if (ng !== geo) geo.dispose();
  const n = ng.attributes.position.count;
  const c = new Float32Array(n * 3);
  const tmp = new T.Color(colHex);
  for (let i = 0; i < n; i++) {
    c[i * 3] = tmp.r;
    c[i * 3 + 1] = tmp.g;
    c[i * 3 + 2] = tmp.b;
  }
  ng.setAttribute('color', new T.BufferAttribute(c, 3));
  return ng;
}

function ctMergeGeos(T, list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const col = parts.every((g) => g.attributes.color) ? new Float32Array(total * 3) : null;
  let off = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, off);
    norm.set(g.attributes.normal.array, off);
    if (col) col.set(g.attributes.color.array, off);
    off += g.attributes.position.array.length;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(norm, 3));
  if (col) out.setAttribute('color', new T.BufferAttribute(col, 3));
  return out;
}

function ctBuildRoads(T, root) {
  const P = PALETTE;
  const rg = new T.Group();
  rg.name = 'CITY_ROADS';
  const lineMat = new T.MeshBasicMaterial({ color: P.UI_TEXT });
  const yelMat = new T.MeshBasicMaterial({ color: P.YELLOW });
  const pushStatic = (list, h, y, col) =>
    list.forEach(([x, z, w, d]) => ctSt.staticGeos.push(ctBakeCol(T, ctBoxGeo(T, w, h, d).translate(x, y, z), col)));
  pushStatic(
    [
      [0, -48.0, 98, 2.0], [0, 48.0, 98, 2.0], [-48.0, 0, 2.0, 94], [48.0, 0, 2.0, 94],
      [0, -38.0, 80, 4.0], [0, 38.0, 80, 4.0], [-39.0, -16.1, 2.0, 39.8], [-39.0, 23.1, 2.0, 25.8], [39.0, 0, 2.0, 72.0]
    ],
    0.04,
    0,
    P.CONCRETE
  );
  pushStatic(
    [[0, -43.5, 94, 7.0], [0, 43.5, 94, 7.0], [-43.5, 0, 7.0, 80], [43.5, 0, 7.0, 80], [-39.0, 7.0, 2.4, 6.2]],
    0.025,
    0.005,
    P.ASPHALT
  );
  const yel = [];
  const wht = [];
  for (let p = -33; p <= 33; p += 4.5) yel.push([p, -43.5, 2.2, 0.24], [p, 43.5, 2.2, 0.24], [-43.5, p, 0.24, 2.2], [43.5, p, 0.24, 2.2]);
  for (let p = -32; p <= 32; p += 5.2) {
    for (const r of [40.4, 46.6]) {
      wht.push([p, -r, 2.2, 0.15], [p, r, 2.2, 0.15], [r, p, 0.15, 2.2]);
      if (r > 43 || p < 3.2 || p > 10.8) wht.push([-r, p, 0.15, 2.2]);
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      wht.push([sx * 36.8, sz * 43.5, 0.32, 6.4], [sx * 43.5, sz * 36.8, 6.4, 0.32]);
      for (let k = -2; k <= 2; k += 1) {
        wht.push([sx * 38.4, sz * 43.5 + k * 1.25, 1.85, 0.46], [sx * 43.5 + k * 1.25, sz * 38.4, 0.46, 1.85]);
      }
    }
  }
  const uMark = ctBoxGeo(T, 1, 0.015, 1);
  const dm = new T.Object3D();
  const mkIm = (arr, mat, name) => {
    const im = new T.InstancedMesh(uMark, mat, arr.length);
    im.name = name;
    arr.forEach(([x, z, w, d], i) => ctPut(im, dm, i, x, 0.028, z, w, 1, d));
    im.instanceMatrix.needsUpdate = true;
    rg.add(im);
  };
  mkIm(yel, yelMat, 'CITY_MARKS_YEL');
  mkIm(wht, lineMat, 'CITY_MARKS_WHT');
  root.add(rg);
}

function ctBuildSignals(T, root) {
  const P = PALETTE;
  const dm = new T.Object3D();
  ctSt.sigCols = {
    red: new T.Color(P.UI_WARN),
    amb: new T.Color(P.YELLOW_LT),
    grn: new T.Color(P.GREEN),
    off: new T.Color(P.IRON)
  };
  const tlBase = ctMergeGeos(T, [
    ctBakeCol(T, new T.CylinderGeometry(0.11, 0.14, 4.4, 8).translate(0, 2.2, 0), P.STEEL),
    ctBakeCol(T, ctBoxGeo(T, 2.4, 0.12, 0.12).translate(1.1, 4.2, 0), P.STEEL),
    ctBakeCol(T, ctBoxGeo(T, 0.42, 1.1, 0.34).translate(1.8, 3.6, 0), P.IRON)
  ]);
  const corners = [[-39.4, -39.4, 0.8], [39.4, -39.4, -0.8], [-39.4, 39.4, 2.3], [39.4, 39.4, -2.3]];
  const bulbIm = new T.InstancedMesh(new T.IcosahedronGeometry(0.12, 0), new T.MeshBasicMaterial(), corners.length * 3);
  bulbIm.name = 'CITY_TL_BULBS';
  bulbIm.frustumCulled = false;
  ctSt.lights = corners.map(([x, z, yaw], idx) => {
    ctSt.staticGeos.push(tlBase.clone().rotateY(yaw).translate(x, 0, z));
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const wx = x + 1.8 * c + 0.19 * s;
    const wz = z - 1.8 * s + 0.19 * c;
    [0.85, 0.55, 0.25].forEach((dy, k) => {
      ctPut(bulbIm, dm, idx * 3 + k, wx, 3.6 + dy, wz);
      bulbIm.setColorAt(idx * 3 + k, ctSt.sigCols.off);
    });
    return { axis: idx % 2 === 0 ? 'NS' : 'EW', baseIdx: idx * 3 };
  });
  tlBase.dispose();
  bulbIm.instanceMatrix.needsUpdate = true;
  if (bulbIm.instanceColor) bulbIm.instanceColor.needsUpdate = true;
  root.add(bulbIm);
  ctSt.bulbIm = bulbIm;
  ctSt.lastSig = '';
}

function ctStep(dt) {
  if (!ctSt.mounted) return;
  const d = Math.min(0.05, Math.max(0, dt || 0));
  ctSt.t = (ctSt.t + d) % TRAFFIC_CFG.CYCLE;
  ctSt.nsPhase = ctSt.t < 10 ? 'green' : (ctSt.t < 12 ? 'yellow' : 'red');
  ctSt.ewPhase = ctSt.t < 12 ? 'red' : (ctSt.t < 22 ? 'green' : 'yellow');
  const sigKey = `${ctSt.nsPhase}:${ctSt.ewPhase}`;
  if (ctSt.bulbIm && ctSt.sigCols && sigKey !== ctSt.lastSig) {
    ctSt.lastSig = sigKey;
    const sc = ctSt.sigCols;
    for (const tl of ctSt.lights) {
      const ph = tl.axis === 'NS' ? ctSt.nsPhase : ctSt.ewPhase;
      ctSt.bulbIm.setColorAt(tl.baseIdx, ph === 'red' ? sc.red : sc.off);
      ctSt.bulbIm.setColorAt(tl.baseIdx + 1, ph === 'yellow' ? sc.amb : sc.off);
      ctSt.bulbIm.setColorAt(tl.baseIdx + 2, ph === 'green' ? sc.grn : sc.off);
    }
    if (ctSt.bulbIm.instanceColor) ctSt.bulbIm.instanceColor.needsUpdate = true;
  }
  stepTraffic(d, ctSt.nsPhase, ctSt.ewPhase);
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.cityState = JSON.stringify(ctGetStats());
}

function ctGetStats() {
  return {
    mounted: ctSt.mounted,
    nsPhase: ctSt.nsPhase,
    ewPhase: ctSt.ewPhase,
    ...(ctSt.skyStats || {}),
    ...getTrafficStats()
  };
}

function ctMount(T, scene) {
  if (ctSt.mounted || !scene || !T || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bucket') === '1')) {
    return ctSt.group;
  }
  ctSt.mounted = true;
  ctSt.TH = T;
  ctSt.dummy = new T.Object3D();
  ctSt.staticGeos = [];
  ctSt.group = new T.Group();
  ctSt.group.name = 'WORLD_CITY_RING';
  ctBuildRoads(T, ctSt.group);
  ctSt.skyStats = buildSkyline(T, ctSt.group, ctSt.staticGeos, { sampleMode: false });
  ctBuildSignals(T, ctSt.group);
  buildTraffic(T, ctSt.group);
  if (ctSt.staticGeos.length) {
    const sm = new T.Mesh(ctMergeGeos(T, ctSt.staticGeos), new T.MeshToonMaterial({ vertexColors: true }));
    sm.name = 'CITY_STATIC';
    ctSt.group.add(sm);
  }
  ctSt.staticGeos = null;
  ctStep(0.016);
  scene.add(ctSt.group);
  return ctSt.group;
}

export { ctBoxGeo, ctBakeCol, ctMergeGeos, ctCarPose, VEHICLE_KINDS };

export const cityApi = {
  init: ctMount,
  step: ctStep,
  getStats: ctGetStats,
  getPose: ctCarPose,
  getCarPoses,
  setMaxVehicles
};
