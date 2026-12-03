import { PALETTE } from '../geo/palette.js';
import { getActiveProject } from '../registries/projectRegistry.js';
import { SUPERMARKET_STATICS } from '../projects/supermarket/index.js';
import { buildSupermarketBuilding } from '../projects/supermarket/building.js';

const PR_MACH_IDS = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
const PR_SEEDS = [
  ['cone', -14.0, 10.5], ['cone', -5.5, 11.0], ['cone', 3.0, 10.2], ['cone', 11.5, 10.5],
  ['cone', 23.5, 9.5], ['cone', -21.0, 2.5], ['cone', -19.5, 13.5], ['cone', 26.0, 1.5],
  ['crate', -16.5, 19.5], ['crate', -15.2, 20.2], ['crate', 15.5, 16.5], ['crate', 25.5, 4.5], ['crate', -18.0, 17.5],
  ['rock', 1.5, 14.5], ['rock', 5.0, 15.2], ['rock', -8.5, 15.8], ['rock', 10.5, 18.5], ['rock', -10.5, 11.8]
];
const PR_CFG = { TOWER: [-27.0, -7.5], GATE: [-37.1, 7.0], WASH: [-30.5, 7.0], BLD: [3.0, -17.0], OFFICE: [-27.5, -24.5], YARD: [-24.0, 26.0], SAND_YARD: [-10.5, 28.5], REBAR: [-27.5, -15.5], PARK: [29.0, 26.5], CRANE: [34.0, -24.0], PLANT: [28.0, -31.8], HULL_R: 2.25 };
const PR_ZONES = [
  ['A 基坑开挖', 3.0, 13.5, 9.0, 6.4, 'UI_WARN'], ['B 土方装运', -12.0, 15.0, 12.0, 7.0, 'YELLOW'],
  ['C 桩基成孔', 26.5, 11.5, 8.0, 7.4, 'SKY_LOW'], ['D 清运通道', -23.5, 6.0, 7.0, 16.0, 'GREEN'],
  ['E 地坪压实', 6.0, 23.5, 14.0, 6.0, 'CONCRETE'], ['F 钢构吊装', 30.5, 1.5, 8.0, 10.0, 'RUST']
];
const prSt = {
  mounted: false, hooked: false, keysBound: false, group: null,
  items: [], hits: 0, slumps: 0, slumpM3: 0, slumpAcc: 0, bldPhase: 0, phaseOverride: null,
  fac: { tower: true, gate: false, wash: false, gateManual: null, washManual: null },
  gateArm: null, gateAng: 0, towerLamps: [], towerBeam: null, washMist: [], bldStages: [], bldMeshes: [], bldMerged: null, bldScaff: null,
  pBoard: null, pBoardMesh: null, progBoard: null, lastPct: -1, lastDone: false, propIms: null, propDummy: null,
  activeZone: null, activeZoneIdx: -1, celebrate: null, flagsIm: null, flagDummy: null, updateFlags: null, staticGeos: null, t: 0
};

function prClamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function prMat(THREE, key, extra) {
  const P = window.EM.look.PALETTE;
  return new THREE.MeshToonMaterial(Object.assign({ color: P[key] }, extra || {}));
}
function prExtrudeBox(THREE, w, h, d, bevel = true) {
  const hw = w * 0.5, hd = d * 0.5, s = new THREE.Shape();
  s.moveTo(-hw, -hd); s.lineTo(hw, -hd); s.lineTo(hw, hd); s.lineTo(-hw, hd); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: bevel, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  g.rotateX(-Math.PI * 0.5);
  return g;
}
function prCylBetween(THREE, a, b, r, seg = 6) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(...va.add(vb).multiplyScalar(0.5).toArray());
}

function prSyncProp(p) {
  const d = prSt.propDummy, ims = prSt.propIms?.[p.kind];
  if (!d || !ims) return;
  d.position.set(p.x, p.y, p.z); d.rotation.set(p.rx, 0, p.rz); d.scale.set(1, 1, 1); d.updateMatrix();
  for (const im of ims) im.setMatrixAt(p.kIdx, d.matrix);
}

function prBuildProps(THREE, root) {
  const cnt = { cone: 0, crate: 0, rock: 0 }, spec = { cone: [0.25, 3], crate: [0.42, 12], rock: [0.34, 18] };
  PR_SEEDS.forEach(([k]) => { cnt[k]++; });
  prSt.propDummy = new THREE.Object3D();
  const vMat = new THREE.MeshToonMaterial({ vertexColors: true });
  const mkIm = (g, mat, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; root.add(m); return m; };
  prSt.propIms = {
    cone: [mkIm(prMergeGeos(THREE, [
      prBakeColor(THREE, prExtrudeBox(THREE, 0.46, 0.05, 0.46), 'IRON'),
      prBakeColor(THREE, new THREE.ConeGeometry(0.18, 0.68, 10).translate(0, 0.36, 0), 'UI_WARN'),
      prBakeColor(THREE, new THREE.CylinderGeometry(0.11, 0.14, 0.16, 10).translate(0, 0.42, 0), 'UI_TEXT')
    ]), vMat, cnt.cone)],
    crate: [mkIm(prMergeGeos(THREE, [
      prBakeColor(THREE, prExtrudeBox(THREE, 0.78, 0.66, 0.78), 'RUST'),
      prBakeColor(THREE, prExtrudeBox(THREE, 0.82, 0.1, 0.82, false).translate(0, 0.28, 0), 'STEEL')
    ]), vMat, cnt.crate)],
    rock: [mkIm(new THREE.IcosahedronGeometry(0.32, 0).scale(1.15, 0.78, 0.95).translate(0, 0.23, 0), prMat(THREE, 'ROCK'), cnt.rock)]
  };
  const ki = { cone: 0, crate: 0, rock: 0 };
  prSt.items = PR_SEEDS.map(([kind, x, z], i) => {
    const y = window.EM.world?.sampleHeight?.(x, z) || 0, [r, m] = spec[kind];
    const p = { id: i, kind, kIdx: ki[kind]++, r, m, x, y, z, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0, vrx: 0, vrz: 0 };
    prSyncProp(p); return p;
  });
  Object.values(prSt.propIms).flat().forEach((im) => { im.instanceMatrix.needsUpdate = true; });
}

function prBuildFacilities(THREE, root) {
  const P = window.EM.look.PALETTE, addS = (g, x, y, z, k) => prSt.staticGeos.push(prBakeColor(THREE, g.translate(x, y, z), k));
  const tg = new THREE.Group(); tg.name = 'SITE_TOWER';
  const ty = window.EM.world?.sampleHeight?.(...PR_CFG.TOWER) || 0;
  tg.position.set(PR_CFG.TOWER[0], ty, PR_CFG.TOWER[1]);
  addS(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 8).translate(0, 3.1, 0), PR_CFG.TOWER[0], ty, PR_CFG.TOWER[1], 'STEEL');
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.2, 6.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: P.YELLOW_LT, transparent: true, opacity: 0.18 }));
  beam.position.set(1.2, 3.1, 0); beam.rotation.z = 0.38;
  prSt.towerBeam = beam;
  const lpIm = new THREE.InstancedMesh(prExtrudeBox(THREE, 0.28, 0.24, 0.26, false), new THREE.MeshBasicMaterial({ color: P.YELLOW_LT }), 2), pd = new THREE.Object3D();
  [-0.32, 0.32].forEach((lz, i) => { pd.position.set(0.25, 6.1, lz); pd.updateMatrix(); lpIm.setMatrixAt(i, pd.matrix); });
  lpIm.instanceMatrix.needsUpdate = true; tg.add(beam, lpIm); prSt.towerLamps = [lpIm];
  const gg = new THREE.Group(); gg.name = 'SITE_GATE';
  const gy = window.EM.world?.sampleHeight?.(...PR_CFG.GATE) || 0;
  gg.position.set(PR_CFG.GATE[0], gy, PR_CFG.GATE[1]);
  [-1.8, 1.8].forEach((dz) => addS(new THREE.CylinderGeometry(0.11, 0.12, 1.6, 8).translate(0, 0.8, dz), PR_CFG.GATE[0], gy, PR_CFG.GATE[1], 'YELLOW'));
  const arm = new THREE.Group(); arm.position.set(0, 1.15, -1.7);
  const bar = new THREE.Mesh(prExtrudeBox(THREE, 0.12, 0.12, 3.5, false), prMat(THREE, 'UI_WARN')); bar.position.set(0, -0.06, 1.75);
  arm.add(bar); gg.add(arm); prSt.gateArm = arm;
  const wg = new THREE.Group(); wg.name = 'SITE_WASH';
  const wy = window.EM.world?.sampleHeight?.(...PR_CFG.WASH) || 0, wx = PR_CFG.WASH[0], wz = PR_CFG.WASH[1];
  wg.position.set(wx, wy, wz);
  addS(prExtrudeBox(THREE, 3.6, 0.14, 2.8, false), wx, wy, wz, 'CONCRETE');
  addS(prExtrudeBox(THREE, 3.1, 0.16, 2.3, false), wx, wy, wz, 'WATER');
  for (let gz = -1.05; gz <= 1.06; gz += 0.35) addS(prExtrudeBox(THREE, 3.05, 0.032, 0.08, false).translate(0, 0.165, gz), wx, wy, wz, 'IRON');
  for (const gx of [-0.72, 0.72]) addS(prExtrudeBox(THREE, 0.22, 0.038, 2.65, false).translate(gx, 0.165, 0), wx, wy, wz, 'YELLOW');
  addS(prExtrudeBox(THREE, 0.65, 0.92, 0.52, false).translate(-1.72, 0.02, 1.68), wx, wy, wz, 'WATER_LT');
  addS(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 6).rotateX(Math.PI * 0.5).translate(-1.7, 0.48, 1.32), wx, wy, wz, 'STEEL');
  prSt.washMist = [];
  for (const sx of [-1.7, 1.7]) {
    const dir = sx > 0 ? -1 : 1;
    addS(new THREE.CylinderGeometry(0.08, 0.09, 1.4, 8).translate(sx, 0.7, 0), wx, wy, wz, 'STEEL');
    for (const sz of [-0.96, 0.96]) addS(new THREE.CylinderGeometry(0.055, 0.065, 1.25, 6).translate(sx, 0.62, sz), wx, wy, wz, 'STEEL');
    for (const py of [0.46, 1.04]) {
      addS(new THREE.CylinderGeometry(0.045, 0.045, 2.1, 6).rotateX(Math.PI * 0.5).translate(sx, py, 0), wx, wy, wz, 'STEEL');
      for (const nz of [-0.68, 0, 0.68]) {
        addS(new THREE.CylinderGeometry(0.022, 0.042, 0.16, 6).rotateZ(-dir * 1.18).translate(sx + dir * 0.09, py, nz), wx, wy, wz, 'YELLOW_LT');
        addS(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 6).rotateZ(Math.PI * 0.5).translate(sx + dir * 0.03, py, nz), wx, wy, wz, 'IRON');
      }
    }
    const mist = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 8, 1, true), new THREE.MeshBasicMaterial({ color: P.SKY_LOW, transparent: true, opacity: 0.25 }));
    mist.position.set(sx * 0.65, 0.9, 0); mist.rotation.z = sx > 0 ? 1.1 : -1.1; mist.visible = false;
    wg.add(mist); prSt.washMist.push(mist);
  }
  const fx = -35.0, fz = 0.8, fy = window.EM.world?.sampleHeight?.(fx, fz) || 0;
  addS(prExtrudeBox(THREE, 1.18, 0.24, 1.18, false), fx, fy, fz, 'CONCRETE');
  addS(prExtrudeBox(THREE, 0.76, 0.22, 0.76, false).translate(0, 0.24, 0), fx, fy, fz, 'CONCRETE');
  addS(new THREE.CylinderGeometry(0.052, 0.088, 6.7, 8).translate(0, 3.65, 0), fx, fy, fz, 'STEEL');
  addS(new THREE.SphereGeometry(0.13, 8, 6).translate(0, 7.06, 0), fx, fy, fz, 'YELLOW_LT');
  for (let s = 0; s < 3; s++) {
    const fdx = 0.36 + s * 0.56, fdz = (s % 2 ? 0.07 : -0.04);
    addS(prExtrudeBox(THREE, 0.58, 0.36, 0.04, false).rotateY(s % 2 ? -0.14 : 0.12).translate(fdx, 6.32, fdz), fx, fy, fz, 'UI_WARN');
    addS(prExtrudeBox(THREE, 0.58, 0.22, 0.045, false).rotateY(s % 2 ? -0.14 : 0.12).translate(fdx, 6.1, fdz), fx, fy, fz, 'YELLOW_LT');
    addS(prExtrudeBox(THREE, 0.58, 0.34, 0.04, false).rotateY(s % 2 ? -0.14 : 0.12).translate(fdx, 5.76, fdz), fx, fy, fz, 'UI_WARN');
  }
  root.add(tg, gg, wg);
}

function prMergeGeos(THREE, list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0; for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), norm = new Float32Array(total * 3);
  const col = parts.every((g) => g.attributes.color) ? new Float32Array(total * 3) : null;
  const uv = parts.every((g) => g.attributes.uv) ? new Float32Array(total * 2) : null;
  let off = 0, uvOff = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, off); norm.set(g.attributes.normal.array, off);
    if (col) col.set(g.attributes.color.array, off);
    if (uv) { uv.set(g.attributes.uv.array, uvOff); uvOff += g.attributes.uv.array.length; }
    off += g.attributes.position.array.length; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

function prBakeColor(THREE, geo, key) {
  const P = window.EM.look.PALETTE, ng = geo.index ? geo.toNonIndexed() : geo;
  if (ng !== geo) geo.dispose();
  const n = ng.attributes.position.count, c = new Float32Array(n * 3), tmp = new THREE.Color(P[key]);
  for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
  ng.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return ng;
}

function prAddPart(THREE, bucket, x, y, z, w, h, d, key, bevel = true) {
  const g = prExtrudeBox(THREE, w, h, d, bevel).translate(x, y, z);
  (bucket[key] || (bucket[key] = [])).push(g);
}

function prFlushBucket(THREE, parent, bucket) {
  const all = [];
  for (const [key, geos] of Object.entries(bucket)) for (const g of geos) all.push(prBakeColor(THREE, g, key));
  if (all.length) parent.add(new THREE.Mesh(prMergeGeos(THREE, all), new THREE.MeshToonMaterial({ vertexColors: true })));
}

function prDrawBanner(cv, ctx, line1, line2) {
  const P = window.EM.look.PALETTE, w = cv.width, h = cv.height;
  ctx.fillStyle = P.UI_INK; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = P.YELLOW; ctx.lineWidth = 4; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = P.YELLOW_LT; ctx.font = `bold ${h > 80 ? 22 : 18}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (line2) {
    ctx.fillText(line1, w * 0.5, h * 0.36);
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(line2, w * 0.5, h * 0.72);
  } else ctx.fillText(line1, w * 0.5, h * 0.52);
}

function prMakeDynBanner(THREE, w, h, line1, line2) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); prDrawBanner(cv, ctx, line1, line2);
  const tex = new THREE.CanvasTexture(cv);
  return { mat: new THREE.MeshBasicMaterial({ map: tex }), cv, ctx, tex };
}
function prMakeBannerMat(THREE, w, h, line1, line2) { return prMakeDynBanner(THREE, w, h, line1, line2).mat; }

function prBuildFenceAndZones(THREE, root) {
  const P = window.EM.look.PALETTE, fg = new THREE.Group(); fg.name = 'SITE_FENCE_ZONES';
  const bk = {};
  const span = (x, z, w, d) => {
    prAddPart(THREE, bk, x, 0.02, z, w, 0.24, d, 'CONCRETE', false);
    prAddPart(THREE, bk, x, 0.26, z, w, 1.45, d, 'SKY_LOW', false);
    prAddPart(THREE, bk, x, 1.72, z, w, 0.2, d, 'YELLOW', false);
  };
  [[0, -36.0, 76.2, 0.28], [0, 36.0, 76.2, 0.28], [38.0, 0, 0.28, 72.0], [-38.0, -16.1, 0.28, 39.8], [-38.0, 23.1, 0.28, 25.8]].forEach((s) => span(...s));
  for (const dz of [3.8, 10.2]) prAddPart(THREE, bk, -38.0, 0, dz, 0.58, 4.5, 0.58, 'YELLOW', false);
  prAddPart(THREE, bk, -38.0, 4.15, 7.0, 0.68, 0.72, 7.2, 'IRON', false);
  for (const [rx, rz, rw, rd] of [[-20.5, 4.0, 3.6, 54.0], [32.8, 4.5, 3.4, 34.0], [5.5, 9.3, 56.0, 2.4], [2.5, 31.8, 56.0, 3.2]]) prAddPart(THREE, bk, rx, 0.01, rz, rw, 0.04, rd, 'ROCK', false);
  prAddPart(THREE, bk, -33.2, 0.015, 7.0, 9.8, 0.03, 4.4, 'CONCRETE', false);
  for (let i = -2; i <= 2; i++) prAddPart(THREE, bk, -30.2, 0.032, 7.0 + i * 0.68, 1.55, 0.015, 0.28, 'YELLOW_LT', false);

  const og = new THREE.Group(); og.name = 'SITE_OFFICE';
  const [ox, oz] = PR_CFG.OFFICE, oy = window.EM.world?.sampleHeight?.(ox, oz) || 0;
  og.position.set(ox, oy, oz);
  [
    [0, 0, 0, 7.8, 2.55, 3.3, 'CLOUD', true], [0, 2.55, 0, 8.1, 0.22, 3.5, 'WATER_LT', false],
    [0, 2.77, 0, 7.8, 2.45, 3.3, 'CLOUD', true], [0, 5.22, 0, 8.3, 0.26, 3.8, 'WATER_LT', false],
    [-1.2, 0.95, 1.67, 4.2, 0.95, 0.08, 'GLASS', false], [0.2, 3.6, 1.67, 5.6, 0.95, 0.08, 'GLASS', false],
    [-3.1, 0.1, 1.68, 0.9, 1.95, 0.08, 'YELLOW_DK', false], [-3.1, 2.8, 1.68, 0.9, 1.95, 0.08, 'YELLOW_DK', false],
    [0, 2.65, 2.0, 7.8, 0.14, 0.85, 'STEEL', false], [0, 3.45, 2.4, 7.8, 0.06, 0.06, 'YELLOW', false],
    [4.25, 1.3, 0, 0.75, 0.14, 2.8, 'IRON', false], [2.4, 3.8, -1.72, 0.72, 0.52, 0.26, 'STEEL', false], [3.3, 3.8, -1.72, 0.72, 0.52, 0.26, 'STEEL', false]
  ].forEach(([x, y, z, w, h, d, k, bv]) => prAddPart(THREE, bk, ox + x, oy + y, oz + z, w, h, d, k, bv));
  for (let bx = -3.6; bx <= 3.6; bx += 1.2) prAddPart(THREE, bk, ox + bx, oy + 2.79, oz + 2.4, 0.05, 0.7, 0.05, 'YELLOW', false);
  for (const sx of [-2.4, -0.8, 0.8, 2.4]) prAddPart(THREE, bk, ox + sx, oy + 5.46, oz + 1.66, 0.08, 1.14, 0.08, 'STEEL', false);
  prAddPart(THREE, bk, ox, oy + 5.56, oz + 1.66, 5.45, 0.07, 0.07, 'STEEL', false);
  prAddPart(THREE, bk, ox, oy + 6.56, oz + 1.66, 5.45, 0.07, 0.07, 'STEEL', false);
  for (const sx of [-2.4, 2.4]) (bk.STEEL || (bk.STEEL = [])).push(prCylBetween(THREE, [ox + sx, oy + 6.45, oz + 1.64], [ox + sx, oy + 5.48, oz + 0.42], 0.042, 6));
  const oCv = document.createElement('canvas'); oCv.width = 512; oCv.height = 160;
  const oCtx = oCv.getContext('2d');
  oCtx.fillStyle = P.UI_INK; oCtx.fillRect(0, 0, 512, 104);
  oCtx.strokeStyle = P.YELLOW; oCtx.lineWidth = 6; oCtx.strokeRect(4, 4, 504, 96);
  oCtx.fillStyle = P.YELLOW_LT; oCtx.font = 'bold 44px sans-serif'; oCtx.textAlign = 'center'; oCtx.textBaseline = 'middle';
  oCtx.fillText('项目经理部', 256, 38);
  oCtx.fillStyle = P.UI_TEXT; oCtx.font = 'bold 21px sans-serif'; oCtx.fillText('工程指挥中心 · SITE HQ', 256, 78);
  oCtx.fillStyle = P.WATER; oCtx.fillRect(0, 104, 512, 56);
  oCtx.fillStyle = P.YELLOW; oCtx.fillRect(0, 104, 512, 5); oCtx.fillRect(0, 155, 512, 5);
  oCtx.fillStyle = P.YELLOW_LT; oCtx.font = 'bold 24px sans-serif'; oCtx.fillText('安全第一 · 预防为主 · 标准化文明工地', 256, 132);
  const oTopG = new THREE.PlaneGeometry(5.35, 1.04).rotateX(-0.18).translate(0, 6.08, 1.74), oUv1 = oTopG.attributes.uv;
  for (let v = 0; v < oUv1.count; v++) oUv1.setY(v, (56 + oUv1.getY(v) * 104) / 160);
  const oRailG = new THREE.PlaneGeometry(7.3, 0.50).translate(0, 3.13, 2.45), oUv2 = oRailG.attributes.uv;
  for (let v = 0; v < oUv2.count; v++) oUv2.setY(v, (oUv2.getY(v) * 56) / 160);
  const oSign = new THREE.Mesh(prMergeGeos(THREE, [oTopG, oRailG]), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(oCv), side: THREE.DoubleSide }));
  og.add(oSign);
  fg.add(og);

  const zCv = document.createElement('canvas'); zCv.width = 512; zCv.height = 256;
  const zCtx = zCv.getContext('2d'), zGeos = [];
  PR_ZONES.forEach(([lbl, zx, zz, zw, zd, col], i) => {
    [[zx, 0.02, zz - zd * 0.5, zw, 0.03, 0.12], [zx, 0.02, zz + zd * 0.5, zw, 0.03, 0.12], [zx - zw * 0.5, 0.02, zz, 0.12, 0.03, zd], [zx + zw * 0.5, 0.02, zz, 0.12, 0.03, zd]].forEach((a) => prAddPart(THREE, bk, ...a, col, false));
    const px = zx - zw * 0.45, pz = zz + zd * 0.45, cx = (i % 3) * 170, cy = (i / 3 | 0) * 96;
    prAddPart(THREE, bk, px, 0, pz, 0.1, 1.25, 0.1, 'STEEL', false);
    zCtx.fillStyle = P.UI_INK; zCtx.fillRect(cx, cy, 170, 96);
    zCtx.strokeStyle = P.YELLOW; zCtx.lineWidth = 3; zCtx.strokeRect(cx + 3, cy + 3, 164, 90);
    zCtx.fillStyle = P.YELLOW_LT; zCtx.font = 'bold 20px sans-serif'; zCtx.textAlign = 'center'; zCtx.textBaseline = 'middle';
    zCtx.fillText(lbl, cx + 85, cy + 48);
    const sg = new THREE.PlaneGeometry(1.5, 0.55).translate(px, 1.25, pz + 0.08), uv = sg.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (cx + uv.getX(v) * 170) / 512, 1 - (cy + (1 - uv.getY(v)) * 96) / 256);
    zGeos.push(sg);
  });
  zCtx.drawImage(prMakeDynBanner(THREE, 256, 64, '超级市场建设工程', '安全文明标准化施工区').cv, 0, 192, 512, 64);
  const gSign = new THREE.PlaneGeometry(5.6, 0.75).rotateY(Math.PI * 0.5).translate(-37.62, 4.2, 7.0), guv = gSign.attributes.uv;
  for (let v = 0; v < guv.count; v++) guv.setXY(v, guv.getX(v), 1 - (192 + (1 - guv.getY(v)) * 64) / 256);
  zGeos.push(gSign);
  fg.add(new THREE.Mesh(prMergeGeos(THREE, zGeos), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(zCv) })));
  const azGeo = new THREE.BufferGeometry();
  azGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3));
  azGeo.setIndex([0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 3, 6, 7, 3, 7, 0, 0, 7, 4]);
  const az = new THREE.Mesh(azGeo, new THREE.MeshBasicMaterial({ color: P.YELLOW_LT, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  az.name = 'SITE_ACTIVE_ZONE'; fg.add(az); prSt.activeZone = az;
  for (const [key, geos] of Object.entries(bk)) for (const g of geos) prSt.staticGeos.push(prBakeColor(THREE, g, key));
  root.add(fg);
}

function prBuildMarket(THREE, root) {
  const res = buildSupermarketBuilding(THREE, root, {
    sampleHeight: window.EM.world?.sampleHeight,
    makeDynBanner: prMakeDynBanner
  });
  if (!res) return;
  prSt.bldStages = res.bldStages || [];
  prSt.bldMeshes = res.bldMeshes || [];
  prSt.bldMerged = res.bldMerged || null;
  prSt.bldScaff = res.bldScaff || null;
  prSt.celebrate = res.celebrate || null;
  prSt.flagsIm = res.flagsIm || null;
  prSt.flagDummy = res.flagDummy || null;
  prSt.pBoard = res.pBoard || null;
  prSt.pBoardMesh = res.pBoardMesh || null;
  prSt.updateFlags = res.updateFlags || null;
}

function prBuildSiteDetails(THREE, root) {
  const P = window.EM.look.PALETTE, yg = new THREE.Group(); yg.name = 'SITE_YARD';
  const yx = PR_CFG.YARD[0], yy = window.EM.world?.sampleHeight?.(...PR_CFG.YARD) || 0, yz = PR_CFG.YARD[1];
  yg.position.set(yx, yy, yz);
  const pipeG = new THREE.CylinderGeometry(0.16, 0.16, 5.2, 8).rotateZ(Math.PI * 0.5);
  for (let i = 0; i < 12; i++) prSt.staticGeos.push(prBakeColor(THREE, pipeG.clone().translate(yx - 0.2, yy + 0.16 + Math.floor(i / 4) * 0.29, yz - 1.9 + (i % 4) * 0.35), 'RUST'));
  pipeG.dispose();
  for (let i = 0; i < 6; i++) prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 2.2, 0.14, 1.1, false).rotateY(i % 2 ? 0.14 : -0.1).translate(yx + 2.4, yy + i * 0.15, yz - 1.6), 'YELLOW_DK'));
  for (let i = 0; i < 4; i++) prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 1.1, 0.72, 0.9, false).translate(yx + 1.7 + (i % 2) * 1.25, yy, yz + 1.0 + (i >> 1) * 1.05), 'RUST_DK'));
  for (let i = 0; i < 5; i++) prSt.staticGeos.push(prBakeColor(THREE, new THREE.IcosahedronGeometry(0.45, 0).scale(1.15, 0.42, 0.85).rotateY(i * 0.4).translate(yx - 2.4 + (i % 3) * 0.78, yy + 0.19 + Math.floor(i / 3) * 0.32, yz + 1.4 + (i % 2) * 0.45), 'CONCRETE'));
  const [sx, sz] = PR_CFG.REBAR, sy = window.EM.world?.sampleHeight?.(sx, sz) || 0;
  for (const px of [-2.4, 2.4]) for (const pz of [-1.5, 1.5]) prSt.staticGeos.push(prBakeColor(THREE, new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6).translate(sx + px, sy + 1.3, sz + pz), 'YELLOW'));
  prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 5.6, 0.14, 3.8, false).rotateX(0.08).translate(sx, sy + 2.65, sz), 'WATER_LT'));
  prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 3.8, 0.78, 0.9, false).translate(sx, sy, sz - 0.3), 'IRON'));
  for (let ri = 0; ri < 4; ri++) prSt.staticGeos.push(prBakeColor(THREE, new THREE.CylinderGeometry(0.055, 0.055, 3.6, 6).rotateZ(Math.PI * 0.5).translate(sx, sy + 0.84, sz - 0.55 + ri * 0.16), 'RUST_DK'));

  const [tcx, tcz] = PR_CFG.CRANE, tcy = window.EM.world?.sampleHeight?.(tcx, tcz) || 0;
  const addSt = (g, k) => prSt.staticGeos.push(prBakeColor(THREE, g, k));
  addSt(prExtrudeBox(THREE, 3.8, 0.55, 3.8, false).translate(tcx, tcy, tcz), 'CONCRETE');
  for (const bx of [-1.1, 1.1]) for (const bz of [-1.1, 1.1]) addSt(prExtrudeBox(THREE, 1.15, 0.45, 1.15, false).translate(tcx + bx, tcy + 0.55, tcz + bz), 'ROCK_DK');
  for (const cx of [-0.58, 0.58]) for (const cz of [-0.58, 0.58]) addSt(new THREE.CylinderGeometry(0.075, 0.085, 15.0, 6).translate(tcx + cx, tcy + 8.0, tcz + cz), 'YELLOW');
  for (let ly = 1.5; ly <= 14.5; ly += 2.2) {
    addSt(prExtrudeBox(THREE, 1.24, 0.09, 0.09, false).translate(tcx, tcy + ly, tcz - 0.58), 'YELLOW_DK');
    addSt(prExtrudeBox(THREE, 1.24, 0.09, 0.09, false).translate(tcx, tcy + ly, tcz + 0.58), 'YELLOW_DK');
    addSt(prCylBetween(THREE, [tcx - 0.58, tcy + ly, tcz + 0.58], [tcx + 0.58, tcy + ly + 2.0, tcz + 0.58], 0.04, 5), 'YELLOW_DK');
    addSt(prCylBetween(THREE, [tcx + 0.58, tcy + ly, tcz - 0.58], [tcx - 0.58, tcy + ly + 2.0, tcz - 0.58], 0.04, 5), 'YELLOW_DK');
  }
  addSt(new THREE.CylinderGeometry(0.82, 0.86, 0.55, 10).translate(tcx, tcy + 15.65, tcz), 'IRON');
  addSt(prExtrudeBox(THREE, 1.35, 1.65, 1.25, true).translate(tcx - 0.25, tcy + 15.8, tcz + 1.15), 'CLOUD');
  addSt(prExtrudeBox(THREE, 0.08, 1.05, 0.95, false).translate(tcx - 0.94, tcy + 16.25, tcz + 1.15), 'GLASS');
  for (const ax of [-0.55, 0.55]) addSt(prCylBetween(THREE, [tcx + ax, tcy + 16.0, tcz - 0.45], [tcx, tcy + 19.1, tcz], 0.075, 6), 'YELLOW');
  for (const ax of [-0.55, 0.55]) addSt(prCylBetween(THREE, [tcx + ax, tcy + 16.0, tcz + 0.45], [tcx, tcy + 19.1, tcz], 0.075, 6), 'YELLOW');
  for (const jz of [-0.46, 0.46]) addSt(prExtrudeBox(THREE, 16.5, 0.14, 0.14, false).translate(tcx - 8.25, tcy + 16.05, tcz + jz), 'YELLOW');
  addSt(prExtrudeBox(THREE, 16.2, 0.14, 0.14, false).translate(tcx - 8.1, tcy + 17.05, tcz), 'YELLOW');
  for (let jx = 1.5; jx <= 15.5; jx += 2.8) {
    addSt(prCylBetween(THREE, [tcx - jx, tcy + 16.1, tcz + 0.45], [tcx - jx + 1.4, tcy + 17.05, tcz], 0.04, 5), 'YELLOW_DK');
    addSt(prCylBetween(THREE, [tcx - jx, tcy + 16.1, tcz - 0.45], [tcx - jx + 1.4, tcy + 17.05, tcz], 0.04, 5), 'YELLOW_DK');
  }
  addSt(prExtrudeBox(THREE, 6.2, 0.24, 1.05, false).translate(tcx + 3.1, tcy + 16.05, tcz), 'YELLOW_DK');
  for (let cw = 0; cw < 4; cw++) addSt(prExtrudeBox(THREE, 0.46, 1.15, 1.38, false).translate(tcx + 4.2 + cw * 0.56, tcy + 16.02, tcz), 'CONCRETE');
  addSt(prCylBetween(THREE, [tcx, tcy + 19.05, tcz], [tcx - 15.2, tcy + 17.08, tcz], 0.036, 5), 'STEEL');
  addSt(prCylBetween(THREE, [tcx, tcy + 19.05, tcz], [tcx - 8.2, tcy + 17.08, tcz], 0.036, 5), 'STEEL');
  addSt(prCylBetween(THREE, [tcx, tcy + 19.05, tcz], [tcx + 5.9, tcy + 16.28, tcz], 0.04, 5), 'STEEL');
  const hkx = tcx - 9.2;
  addSt(prExtrudeBox(THREE, 0.85, 0.26, 0.96, false).translate(hkx, tcy + 15.82, tcz), 'IRON');
  for (const cz of [-0.14, 0.14]) addSt(new THREE.CylinderGeometry(0.022, 0.022, 5.1, 5).translate(hkx, tcy + 13.25, tcz + cz), 'IRON');
  addSt(prExtrudeBox(THREE, 0.56, 0.65, 0.46, true).translate(hkx, tcy + 10.35, tcz), 'YELLOW');
  addSt(new THREE.CylinderGeometry(0.07, 0.09, 0.45, 6).translate(hkx, tcy + 10.12, tcz), 'IRON');

  const [cpx, cpz] = PR_CFG.PLANT, cpy = window.EM.world?.sampleHeight?.(cpx, cpz) || 0;
  addSt(prExtrudeBox(THREE, 8.2, 0.16, 5.6, false).translate(cpx, cpy, cpz), 'CONCRETE');
  for (const szOff of [-1.25, 1.25]) {
    const slx = cpx - 2.3, slz = cpz + szOff;
    addSt(new THREE.CylinderGeometry(1.06, 1.06, 6.0, 12).translate(slx, cpy + 5.15, slz), 'SKY_LOW');
    addSt(new THREE.CylinderGeometry(1.10, 1.10, 0.24, 12).translate(slx, cpy + 7.2, slz), 'YELLOW');
    addSt(new THREE.CylinderGeometry(1.06, 0.26, 1.35, 12).translate(slx, cpy + 1.5, slz), 'STEEL');
    addSt(new THREE.CylinderGeometry(0.08, 0.08, 7.6, 6).translate(slx + 1.12, cpy + 4.1, slz), 'STEEL');
    for (const lx of [-0.72, 0.72]) for (const lz of [-0.72, 0.72]) addSt(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 6).translate(slx + lx, cpy + 1.2, slz + lz), 'IRON');
  }
  const mx = cpx + 0.9, mz = cpz - 0.15;
  for (const lx of [-1.25, 1.25]) for (const lz of [-1.25, 1.25]) addSt(new THREE.CylinderGeometry(0.11, 0.12, 3.6, 6).translate(mx + lx, cpy + 1.9, mz + lz), 'IRON');
  addSt(prExtrudeBox(THREE, 3.0, 3.3, 3.0, true).translate(mx, cpy + 3.55, mz), 'WATER_LT');
  addSt(prExtrudeBox(THREE, 3.16, 0.22, 3.16, false).translate(mx, cpy + 6.82, mz), 'YELLOW');
  addSt(prExtrudeBox(THREE, 1.7, 0.9, 0.08, false).translate(mx, cpy + 4.85, mz + 1.52), 'GLASS');
  addSt(new THREE.CylinderGeometry(0.62, 0.34, 1.05, 8).translate(mx, cpy + 3.05, mz), 'STEEL');
  for (const hx of [2.6, 3.6]) {
    addSt(prExtrudeBox(THREE, 1.0, 1.45, 1.9, false).translate(cpx + hx, cpy + 0.16, cpz + 1.45), 'ROCK_DK');
    addSt(prExtrudeBox(THREE, 0.84, 0.35, 1.65, false).translate(cpx + hx, cpy + 1.52, cpz + 1.45), 'CONCRETE');
  }
  addSt(prCylBetween(THREE, [cpx + 3.1, cpy + 1.2, cpz + 1.3], [mx + 0.2, cpy + 5.3, mz + 0.3], 0.22, 6), 'IRON');
  addSt(prCylBetween(THREE, [cpx + 3.1, cpy + 1.45, cpz + 1.3], [mx + 0.2, cpy + 5.55, mz + 0.3], 0.06, 5), 'STEEL');

  // SITE_SAND_YARD: U-shaped concrete aggregate & sand bunker with golden sand + crushed rock mounds
  const [syx, syz] = PR_CFG.SAND_YARD, syy = window.EM.world?.sampleHeight?.(syx, syz) || 0;
  addSt(prExtrudeBox(THREE, 9.0, 0.14, 4.8, false).translate(syx, syy, syz), 'CONCRETE');
  addSt(prExtrudeBox(THREE, 9.0, 1.35, 0.36, false).translate(syx, syy + 0.14, syz + 2.22), 'CONCRETE');
  for (const dx of [-4.32, 0.0, 4.32]) addSt(prExtrudeBox(THREE, 0.36, 1.35, 4.6, false).translate(syx + dx, syy + 0.14, syz), 'CONCRETE');
  for (let i = 0; i < 4; i++) {
    addSt(new THREE.IcosahedronGeometry(1.45 - i * 0.18, 0).scale(1.35, 0.72, 1.05).translate(syx - 2.15 + (i % 2) * 0.45, syy + 0.65 + i * 0.24, syz + 0.15), 'YELLOW_LT');
    addSt(new THREE.IcosahedronGeometry(1.35 - i * 0.16, 0).scale(1.3, 0.68, 1.0).translate(syx + 2.15 - (i % 2) * 0.4, syy + 0.6 + i * 0.22, syz + 0.15), 'ROCK');
  }
  for (const px of [-4.32, 4.32]) addSt(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6).translate(syx + px, syy + 1.1, syz - 2.25), 'YELLOW');
  addSt(prExtrudeBox(THREE, 8.9, 0.26, 0.22, false).translate(syx, syy + 2.15, syz - 2.25), 'YELLOW_DK');

  const bg = new THREE.Group(); bg.name = 'SITE_BILLBOARD';
  const pb = prMakeDynBanner(THREE, 256, 80, '工程进度 0%', '实时施工进度看板'); prSt.progBoard = pb;
  const pm0 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.5), pb.mat); pm0.position.set(0, 1.15, 35.6); pm0.rotation.y = Math.PI; bg.add(pm0);
  const bCv = document.createElement('canvas'); bCv.width = 256; bCv.height = 160;
  const bCtx = bCv.getContext('2d'), bGeos = [];
  [[-16, '安全生产 人人有责', '安全第一 · 规范作业', 0], [16, '招商热线 400-888-0000', '超市商业综合体 · 虚位以待', 80]].forEach(([bx, l1, l2, oy]) => {
    bCtx.drawImage(prMakeDynBanner(THREE, 256, 80, l1, l2).cv, 0, oy);
    const g = new THREE.PlaneGeometry(4.6, 1.5).rotateY(Math.PI).translate(bx, 1.15, 35.6), uv = g.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, uv.getX(v), 1 - (oy + (1 - uv.getY(v)) * 80) / 160);
    bGeos.push(g);
  });
  bg.add(new THREE.Mesh(prMergeGeos(THREE, bGeos), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bCv) })));

  const pg = new THREE.Group(); pg.name = 'SITE_POWER';
  const wPts = [];
  [-30, -15, 0, 15, 30].forEach((pz) => {
    prSt.staticGeos.push(prBakeColor(THREE, new THREE.CylinderGeometry(0.14, 0.18, 7.6, 8).translate(-39.7, 3.8, pz), 'CONCRETE'));
    prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 1.8, 0.14, 0.16, false).translate(-39.7, 7.1, pz), 'STEEL'));
  });
  for (const wx of [-40.4, -39.0]) for (let s = 0; s < 4; s++) for (let k = 0; k < 8; k++) {
    const u0 = k / 8, u1 = (k + 1) / 8;
    wPts.push(new THREE.Vector3(wx, 7.1 - Math.sin(u0 * Math.PI) * 0.6, -30 + (s + u0) * 15), new THREE.Vector3(wx, 7.1 - Math.sin(u1 * Math.PI) * 0.6, -30 + (s + u1) * 15));
  }
  pg.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wPts), new THREE.LineBasicMaterial({ color: P.IRON })));

  const pk = new THREE.Group(); pk.name = 'SITE_PARK';
  const [pkx, pkz] = PR_CFG.PARK;
  prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 7.4, 0.06, 7.2, false).translate(pkx, 0, pkz), 'ASPHALT'));
  for (let i = 0; i < 5; i++) prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 0.12, 0.02, 4.4, false).translate(pkx - 2.7 + i * 1.35, 0.06, pkz), 'UI_TEXT'));
  [pkx - 2.02, pkx + 0.68].forEach((cx) => {
    prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 1.18, 0.56, 2.8, true).translate(cx, 0.24, pkz), 'STEEL'));
    prSt.staticGeos.push(prBakeColor(THREE, prExtrudeBox(THREE, 1.04, 0.46, 1.45, true).translate(cx, 0.80, pkz + 0.2), 'RUST'));
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.9, 0.9]) prSt.staticGeos.push(prBakeColor(THREE, new THREE.CylinderGeometry(0.24, 0.24, 0.16, 8).rotateZ(Math.PI * 0.5).translate(cx + dx, 0.24, pkz + dz), 'IRON'));
  });
  root.add(yg, bg, pg, pk);
}

function prStepProps(dt) {
  const bPos = window.EM.phys?.contacts?.bucketSphere?.center;
  const proj = getActiveProject();
  const statics = proj?.getInteriorStatics ? proj.getInteriorStatics(prGetStats()) : SUPERMARKET_STATICS;
  for (const p of prSt.items) {
    for (const id of PR_MACH_IDS) {
      const mPos = window.EM.machines[id]?.getRig?.()?.root?.position;
      if (!mPos) continue;
      const dx = p.x - mPos.x, dz = p.z - mPos.z, d = Math.hypot(dx, dz), minD = PR_CFG.HULL_R + p.r;
      if (d < minD) {
        const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, imp = (minD - d) * 4.5 + 2.4 / Math.sqrt(p.m);
        p.vx += nx * imp; p.vz += nz * imp; p.vy = Math.max(p.vy, 1.6);
        p.vrx += nz * 4; p.vrz -= nx * 4; prSt.hits++;
      }
    }
    if (bPos && Math.hypot(p.x - bPos[0], p.z - bPos[2]) < 0.85 + p.r && Math.abs(p.y - bPos[1]) < 1.2) {
      const bx = p.x - bPos[0], bz = p.z - bPos[2], bd = Math.hypot(bx, bz) || 1;
      p.vx += (bx / bd) * 3.5; p.vz += (bz / bd) * 3.5; p.vy = Math.max(p.vy, 2.2); prSt.hits++;
    }
    p.vy -= 9.8 * dt; p.x = prClamp(p.x + p.vx * dt, -36.5, 36.5); p.z = prClamp(p.z + p.vz * dt, -34.5, 34.5); p.y += p.vy * dt;
    for (let pass = 0; pass < 2; pass++) {
      let pushed = false;
      for (const [sx, sz, hx, hz] of statics) {
        const dx = p.x - sx, dz = p.z - sz;
        const ox = hx + p.r - Math.abs(dx), oz = hz + p.r - Math.abs(dz);
        if (ox > 0 && oz > 0) {
          pushed = true;
          if (ox < oz) {
            p.x += dx >= 0 ? ox : -ox;
            p.vx = -p.vx * 0.35;
          } else {
            p.z += dz >= 0 ? oz : -oz;
            p.vz = -p.vz * 0.35;
          }
        }
      }
      if (!pushed) break;
      p.x = prClamp(p.x, -36.5, 36.5);
      p.z = prClamp(p.z, -34.5, 34.5);
    }
    const gy = window.EM.world?.sampleHeight?.(p.x, p.z) || 0;
    if (p.y <= gy) { p.y = gy; if (p.vy < -1.2) p.vy *= -0.35; else p.vy = 0; p.vx *= 0.84; p.vz *= 0.84; p.vrx *= 0.78; p.vrz *= 0.78; }
    else { p.vx *= 0.99; p.vz *= 0.99; }
    p.rx = prClamp(p.rx + p.vrx * dt, -1.2, 1.2);
    p.rz = prClamp(p.rz + p.vrz * dt, -1.2, 1.2);
    prSyncProp(p);
  }
  if (prSt.propIms) Object.values(prSt.propIms).flat().forEach((im) => { im.instanceMatrix.needsUpdate = true; });
}

function prStepFacilities(dt) {
  let nearGate = false, nearWash = false;
  for (const id of PR_MACH_IDS) {
    const mp = window.EM.machines[id]?.getRig?.()?.root?.position;
    if (!mp) continue;
    if (Math.hypot(mp.x - PR_CFG.GATE[0], mp.z - PR_CFG.GATE[1]) < 5.5) nearGate = true;
    if (Math.hypot(mp.x - PR_CFG.WASH[0], mp.z - PR_CFG.WASH[1]) < 3.8) nearWash = true;
  }
  prSt.fac.gate = prSt.fac.gateManual !== null ? prSt.fac.gateManual : nearGate;
  prSt.fac.wash = prSt.fac.washManual !== null ? prSt.fac.washManual : nearWash;
  prSt.gateAng += ((prSt.fac.gate ? -1.32 : 0) - prSt.gateAng) * Math.min(1, dt * 6);
  if (prSt.gateArm) prSt.gateArm.rotation.x = prSt.gateAng;
  if (prSt.towerBeam) prSt.towerBeam.visible = prSt.fac.tower;
  const P = window.EM.look.PALETTE;
  for (const lp of prSt.towerLamps) if (lp.material?.color?.set) lp.material.color.set(prSt.fac.tower ? P.YELLOW_LT : P.STEEL);
  for (const ms of prSt.washMist) ms.visible = prSt.fac.wash;
}

function prSlumpStep(dt) {
  prSt.slumpAcc += dt;
  if (prSt.slumpAcc < 1.0 || !window.EM.world?.dig) return;
  prSt.slumpAcc = 0;
  const w = window.EM.world, probes = [[-11.0, 14.5], [-11.6, 14.5], [-10.4, 14.5], [-11.0, 13.9], [-11.0, 15.1], [3.0, 13.5], [18.0, 22.0]];
  for (const [px, pz] of probes) {
    if (w.sampleCompaction(px, pz) >= 0.35) continue;
    const h0 = w.sampleHeight(px, pz);
    for (const [ox, oz] of [[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]]) {
      const dh = h0 - w.sampleHeight(px + ox, pz + oz);
      if (dh > 0.5) {
        const res = w.dig(px, pz, 0.55, Math.min(0.18, (dh - 0.5) * 0.25) * 0.55);
        if (res.volume > 0.001) { w.deposit(px + ox, pz + oz, 0.65, res.volume); prSt.slumps++; prSt.slumpM3 += res.volume; }
        break;
      }
    }
  }
}

function prSyncMarket(dt) {
  prSt.t += dt;
  const ov = prSt.phaseOverride !== null;
  const lvl = ov ? prSt.phaseOverride : prClamp((window.EM.score?.levelFrac?.() || 0) * 8, 0, 8);
  prSt.bldPhase = ov ? prSt.phaseOverride : +lvl.toFixed(3);
  const pct = Math.round(prClamp((lvl / 8) * 100, 0, 100)), done = !!window.EM.score?.isDone?.();
  if (pct !== prSt.lastPct || done !== prSt.lastDone) {
    prSt.lastPct = pct; prSt.lastDone = done;
    const subs = ['基础施工中', '一层地坪浇筑', '二层钢柱吊装', '屋架结构合龙', '桁架檩条安装', '幕墙屋面封闭', '场坪道路完工', '竣工开业就绪'];
    const sub = subs[Math.min(7, Math.floor(lvl))] || '施工推进中';
    const b1 = (done || pct >= 100) ? ['超级市场盛大开业!', '欢迎光临 · 竣工交付'] : [`超市主工程 · 进度 ${pct}%`, sub];
    const b2 = (done || pct >= 100) ? ['工程进度 100%', '超级市场盛大开业!'] : [`工程进度 ${pct}%`, '实时施工进度看板'];
    for (const [b, l1, l2] of [[prSt.pBoard, ...b1], [prSt.progBoard, ...b2]]) {
      if (b) { prDrawBanner(b.cv, b.ctx, l1, l2); b.tex.needsUpdate = true; }
    }
  }
  const full = Math.floor(lvl), sub = lvl - full, k = Math.min(1, dt * 5);
  for (let i = 0; i < prSt.bldStages.length; i++) {
    const sg = prSt.bldStages[i]; if (!sg) continue;
    const on = ov ? i <= prSt.phaseOverride : (i < full || (i === full && (sub > 0 || i === 0)));
    sg.visible = on;
    if (on) {
      const tgt = (!ov && i === full) ? (0.15 + 0.85 * sub) : 1;
      sg.scale.y += (tgt - sg.scale.y) * k;
    } else sg.scale.y = 0.02;
  }
  if (prSt.activeZone) {
    const pi = ov ? (prSt.phaseOverride | 0) : (window.EM.ai?.getPhase?.().idx || 0);
    const zi = Math.max(0, PR_MACH_IDS.indexOf(window.EM.core?.state?.data?.phases?.[pi]?.lead || 'exc'));
    if (zi !== prSt.activeZoneIdx) {
      prSt.activeZoneIdx = zi;
      const [, zx, zz, zw, zd] = PR_ZONES[zi], hx = zw * 0.5 + 0.32, hz = zd * 0.5 + 0.32, b = 0.28, pos = prSt.activeZone.geometry.attributes.position, a = pos.array;
      [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz], [-hx + b, -hz + b], [hx - b, -hz + b], [hx - b, hz - b], [-hx + b, hz - b]].forEach(([px, pz], i) => { a[i * 3] = px; a[i * 3 + 1] = 0; a[i * 3 + 2] = pz; });
      pos.needsUpdate = true; prSt.activeZone.geometry.computeBoundingSphere(); prSt.activeZone.position.set(zx, 0.08, zz);
    }
    const pulse = 0.5 + 0.5 * Math.sin(prSt.t * 4.2);
    prSt.activeZone.material.opacity = 0.35 + 0.45 * pulse; prSt.activeZone.scale.setScalar(1 + 0.015 * pulse);
  }
  if (prSt.pBoardMesh) prSt.pBoardMesh.visible = !done && lvl < 5;
  if (prSt.bldMerged) {
    const mergedOn = done || prSt.phaseOverride === 7;
    prSt.bldMerged.visible = mergedOn;
    for (const m of prSt.bldMeshes) if (m) m.visible = !mergedOn;
  }
  if (prSt.bldScaff) {
    const showSc = !done && (ov ? (prSt.phaseOverride >= 1 && prSt.phaseOverride <= 4) : (lvl >= 1 && lvl < 5));
    prSt.bldScaff.visible = showSc;
    if (showSc) {
      const scTgt = ov ? Math.min(1, 0.45 + prSt.phaseOverride * 0.14) : Math.min(1, 0.45 + lvl * 0.14);
      prSt.bldScaff.scale.y += (scTgt - prSt.bldScaff.scale.y) * k;
    } else prSt.bldScaff.scale.y = 0.02;
  }
  if (prSt.celebrate) {
    const showCel = done || lvl >= 7.8 || prSt.phaseOverride === 7; prSt.celebrate.visible = showCel;
    if (showCel) {
      if (prSt.updateFlags) {
        prSt.updateFlags(prSt.t);
      } else if (prSt.flagsIm && prSt.flagDummy) {
        const fd = prSt.flagDummy, cnt = prSt.flagsIm.count || 16;
        for (let i = 0; i < cnt; i++) {
          fd.position.set(-8.4 + i * 1.12, 6.72 - Math.sin((i / Math.max(1, cnt - 1)) * Math.PI) * 0.22, 5.12);
          fd.rotation.set(0.18 * Math.sin(prSt.t * 3.8 + i * 0.65), 0, 0.12 * Math.cos(prSt.t * 3.1 + i));
          fd.updateMatrix(); prSt.flagsIm.setMatrixAt(i, fd.matrix);
        }
        prSt.flagsIm.instanceMatrix.needsUpdate = true;
      }
    }
  }
}

function prToggleFacility(kind) {
  if (kind === 'tower') prSt.fac.tower = !prSt.fac.tower;
  else if (kind === 'gate') prSt.fac.gate = prSt.fac.gateManual = !(prSt.fac.gateManual ?? prSt.fac.gate);
  else if (kind === 'wash') prSt.fac.wash = prSt.fac.washManual = !(prSt.fac.washManual ?? prSt.fac.wash);
  prStepFacilities(0.05);
  return Object.assign({}, prSt.fac);
}

function prNudgeProp(i, vx, vy, vz) {
  const p = prSt.items[i]; if (!p) return null;
  p.vx += vx; p.vy += vy; p.vz += vz; return { x: p.x, y: p.y, z: p.z };
}

function prGetStats() {
  const moving = prSt.items.filter((p) => Math.hypot(p.vx, p.vy, p.vz) > 0.05).length;
  const bldVisible = prSt.bldStages.filter((s) => s?.visible).length;
  return {
    count: prSt.items.length, hits: prSt.hits, moving, bldPhase: prSt.bldPhase, bldVisible,
    slumps: prSt.slumps, slumpM3: +prSt.slumpM3.toFixed(3),
    yard: prSt.mounted ? 1 : 0, boards: prSt.mounted ? 3 : 0, poles: prSt.mounted ? 5 : 0, parked: prSt.mounted ? 2 : 0,
    facilities: { tower: prSt.fac.tower, gate: prSt.fac.gate, wash: prSt.fac.wash }
  };
}

function prStep(dt) {
  const d = Math.min(0.05, Math.max(0, dt || 0));
  prStepProps(d); prStepFacilities(d); prSlumpStep(d); prSyncMarket(d);
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.propsState = JSON.stringify(prGetStats());
}

function prMount(THREE, scene) {
  if (prSt.mounted || !scene || !THREE || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bucket') === '1')) return prSt.group;
  prSt.mounted = true; prSt.group = new THREE.Group(); prSt.group.name = 'WORLD_PROPS_SITE'; prSt.staticGeos = [];
  prBuildFenceAndZones(THREE, prSt.group); prBuildProps(THREE, prSt.group); prBuildFacilities(THREE, prSt.group); prBuildMarket(THREE, prSt.group); prBuildSiteDetails(THREE, prSt.group);
  if (prSt.staticGeos.length) { const sm = new THREE.Mesh(prMergeGeos(THREE, prSt.staticGeos), new THREE.MeshToonMaterial({ vertexColors: true })); sm.name = 'SITE_STATIC'; prSt.group.add(sm); }
  prSt.staticGeos = null;
  scene.add(prSt.group);
  return prSt.group;
}

export function handlePropKey(e) {
  if (e.code === 'KeyL') prToggleFacility('tower');
  else if (e.code === 'KeyG') prToggleFacility('gate');
  else if (e.code === 'KeyK') prToggleFacility('wash');
}

export const propsApi = {
  init: prMount,
  step: prStep,
  toggleFacility: prToggleFacility,
  prToggleFacility,
  setPhaseOverride: (v) => {
    prSt.phaseOverride = v === null || v === undefined ? null : prClamp(v | 0, 0, 7);
    prSyncMarket(1);
    return prGetStats().bldPhase;
  },
  nudgeProp: prNudgeProp,
  getStats: prGetStats,
  getProps: () => prSt.items.map((p) => ({ id: p.id, kind: p.kind, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }))
};
