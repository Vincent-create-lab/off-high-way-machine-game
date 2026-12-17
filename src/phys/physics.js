import { PALETTE } from '../geo/palette.js';
import { listMachines, onMachineRegistered } from '../registries/machineRegistry.js';
import { getActiveProject } from '../registries/projectRegistry.js';

const P_CFG = {
  FIXED: 1 / 60,
  MAX_SUB: 5,
  TURRET_Y: 1.0,
  SHOULDER_R: 0.65,
  SHOULDER_Y: 0.80,
  SHOULDER_X: 0.25,
  L1: 3.8,
  L2: 2.4,
  L3: 1.17,
  BUCKET_R: 0.45,
  TIP_LOCAL: [0, -0.94, 0.69],
  TIP_PHI: -2.203,
  AABB_HALF: [1.4, 1.5, 2.35],
  TRACK_PTS: [[-1.4, -1.8], [1.4, -1.8], [-1.4, 1.8], [1.4, 1.8], [-1.1, 0], [1.1, 0]],
  CONTACT_PTS: {
    exc: [[-1.4, -1.8], [1.4, -1.8], [-1.4, 1.8], [1.4, 1.8], [-1.1, 0], [1.1, 0]],
    loa: [[-1.08, -1.55], [1.08, -1.55], [-1.08, 1.55], [1.08, 1.55]],
    drl: [[-1.35, -2.2], [1.35, -2.2], [-1.35, 2.2], [1.35, 2.2]],
    gar: [[-1.02, -2.2], [1.02, -2.2], [-0.96, 2.42], [0.96, 2.42]],
    rol: [[-1.06, -1.65], [1.06, -1.65], [-1.05, 1.45], [1.05, 1.45]],
    crn: [[-1.14, -2.6], [1.14, -2.6], [-1.14, 2.55], [1.14, 2.55]]
  },
  FX_MAX: 220,
  SITE_BOUND: 33.5,
  SITE_BOUND_X: 35.5,
  SITE_BOUND_Z: 33.5,
  MASS_T: { exc: 21, loa: 17, drl: 90, gar: 16, rol: 20, crn: 48 },
  HULLS: {
    exc: { hx: 1.90, hz: 2.75, m: 21 },
    loa: { hx: 1.65, hz: 3.45, m: 17 },
    drl: { hx: 1.90, hz: 2.85, m: 90 },
    gar: { hx: 1.55, hz: 3.90, m: 16 },
    rol: { hx: 1.55, hz: 2.90, m: 20 },
    crn: { hx: 2.20, hz: 3.90, m: 48 }
  },
  STATICS: [
    [4.0, -21.5, 9.8, 5.5], [-23.0, -22.0, 4.2, 2.2], [-22.0, -7.5, 1.0, 1.0], [-24.5, 7.0, 2.1, 1.7],
    [21.5, -21.0, 2.2, 2.2], [-24.5, 22.5, 4.6, 3.5],
    [0, -32.6, 33.5, 0.9], [0, 32.6, 33.5, 0.9], [32.6, 0, 0.9, 33.5], [-32.6, 0, 0.9, 33.5]
  ]
};
P_CFG.R_MIN = Math.abs(P_CFG.L1 - P_CFG.L2) + 0.2;
P_CFG.R_MAX = P_CFG.L1 + P_CFG.L2 - 0.05;

const pState = {
  acc: 0,
  pitch: 0,
  roll: 0,
  lastIK: null,
  contacts: {
    grounded: false,
    supportY: 0,
    pitch: 0,
    roll: 0,
    slopeDeg: 0,
    aabb: { min: [0, 0, 0], max: [0, 0, 0] },
    trackPoints: [],
    bucketSphere: { center: [0, 0, 0], radius: P_CFG.BUCKET_R, groundY: 0, depth: 0, touching: false, layer: 'topsoil', normal: [0, 1, 0] }
  }
};

const pHealth = Object.fromEntries(
  Object.keys(P_CFG.MASS_T).map((k) => [k, { hp: 100, repairT: 0, degraded: false, smoking: false, stopped: false }])
);
const pBody = Object.fromEntries(
  Object.keys(P_CFG.MASS_T).map((k) => [k, { vx: 0, vz: 0, vyaw: 0, jx: 0, jz: 0 }])
);
const pBasePose = Object.fromEntries(
  Object.keys(P_CFG.MASS_T).map((k) => [k, { pitch: 0, roll: 0 }])
);
const pFx = {
  mounted: false, mesh: null, ring: null, ringT: 0, dummy: null, colTmp: null,
  pool: [], cursor: 0, maxActive: P_CFG.FX_MAX, hits: 0, seps: 0, maxPen: 0, shake: 0, prev: {}, cool: {}, emitAcc: 0, soilBursts: 0
};

export function syncMachinesFromRegistry() {
  for (const m of listMachines()) {
    const id = m.id;
    const mass = m.meta?.massT || 20;
    P_CFG.MASS_T[id] = mass;
    P_CFG.HULLS[id] = {
      hx: m.bounds?.halfW || 1.6,
      hz: m.bounds?.halfL || 2.8,
      m: mass
    };
    if (!P_CFG.CONTACT_PTS[id]) {
      const cx = Math.max(0.6, (m.bounds?.halfW || 1.4) * 0.72);
      const cz = Math.max(0.9, (m.bounds?.halfL || 2.4) * 0.65);
      P_CFG.CONTACT_PTS[id] = [[-cx, -cz], [cx, -cz], [-cx, cz], [cx, cz]];
    }
    if (!pHealth[id]) pHealth[id] = { hp: 100, repairT: 0, degraded: false, smoking: false, stopped: false };
    if (!pBody[id]) pBody[id] = { vx: 0, vz: 0, vyaw: 0, jx: 0, jz: 0 };
    if (!pBasePose[id]) pBasePose[id] = { pitch: 0, roll: 0 };
  }
}

onMachineRegistered(() => syncMachinesFromRegistry());

function getStatics() {
  const proj = getActiveProject();
  const base = proj?.statics?.length ? proj.statics : P_CFG.STATICS;
  const dyn = proj?.getDynamicStatics?.(window.EM?.props?.getStats?.()) || [];
  return dyn.length ? base.concat(dyn) : base;
}

function getStaticsForMachine(id) {
  const proj = getActiveProject();
  const propsStats = window.EM?.props?.getStats?.();
  if (typeof proj?.getMachineStatics === 'function') {
    const phaseIdx = window.EM?.ai?.getPhase?.()?.idx ?? 0;
    const base = proj.getMachineStatics(id, propsStats, phaseIdx);
    const fences = (proj.obstacles || [])
      .filter((o) => o.kind === 'fence')
      .map((o) => [o.cx, o.cz, o.hx, o.hz]);
    return fences.length ? base.concat(fences) : base;
  }
  return getStatics();
}

export function getSiteBound() {
  const proj = getActiveProject();
  return proj?.siteSize?.bound ?? proj?.siteSize?.boundZ ?? P_CFG.SITE_BOUND;
}

export function getSiteBounds() {
  const ss = getActiveProject()?.siteSize;
  const boundX = ss?.boundX ?? ss?.bound ?? P_CFG.SITE_BOUND_X;
  const boundZ = ss?.boundZ ?? ss?.bound ?? P_CFG.SITE_BOUND_Z;
  return { boundX, boundZ };
}

export function clampP(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

export function clampToSite(pos, margin = 0) {
  const { boundX, boundZ } = getSiteBounds();
  const bx = Math.max(4, boundX - margin);
  const bz = Math.max(4, boundZ - margin);
  if (pos) {
    pos.x = clampP(pos.x, -bx, bx);
    pos.z = clampP(pos.z, -bz, bz);
  }
  return Math.min(bx, bz);
}

export function groundY(x, z) {
  const w = window.EM?.world;
  if (!w || !w.sampleHeight) return 0;
  try { return w.sampleHeight(x, z); } catch (_) { return 0; }
}

function groundNormal(x, z) {
  const e = 0.25;
  const nx = (groundY(x - e, z) - groundY(x + e, z)) / (2 * e);
  const nz = (groundY(x, z - e) - groundY(x, z + e)) / (2 * e);
  const inv = 1 / Math.hypot(nx, 1, nz);
  return [nx * inv, inv, nz * inv];
}

function worldToRigLocal(rig, wx, wy, wz) {
  if (!rig) return [wx, wy, wz];
  const r = rig.root;
  const v = r.position.clone().set(wx, wy, wz);
  r.updateMatrixWorld(true);
  r.worldToLocal(v);
  return [v.x, v.y, v.z];
}

function rigLocalToWorld(rig, lx, ly, lz) {
  if (!rig) return [lx, ly, lz];
  const r = rig.root;
  const v = r.position.clone().set(lx, ly, lz);
  r.updateMatrixWorld(true);
  r.localToWorld(v);
  return [v.x, v.y, v.z];
}

export function solveIK(target) {
  const tx = Array.isArray(target) ? target[0] : target.x;
  const ty = Array.isArray(target) ? target[1] : target.y;
  const tz = Array.isArray(target) ? target[2] : target.z;
  const rig = window.EM?.machines?.exc?.getRig?.() || null;
  const [lx, ly, lz] = worldToRigLocal(rig, tx, ty, tz);
  const swing = Math.atan2(-lx, -lz);
  const r = Math.max(0.2, Math.hypot(lx, lz) - P_CFG.SHOULDER_R);
  const h = ly - (P_CFG.TURRET_Y + P_CFG.SHOULDER_Y);
  let wr = r + P_CFG.L3 * 0.46;
  let wh = h + P_CFG.L3 * 0.89;
  let clamped = false;
  let d = Math.hypot(wr, wh);
  if (d < P_CFG.R_MIN || d > P_CFG.R_MAX) {
    const s = clampP(d, P_CFG.R_MIN, P_CFG.R_MAX) / (d || 1);
    wr *= s;
    wh *= s;
    d = Math.hypot(wr, wh);
    clamped = true;
  }
  const L1 = P_CFG.L1;
  const L2 = P_CFG.L2;
  const stick = clampP(-Math.acos(clampP((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1)), -2.35, -0.35);
  const boom = clampP(Math.atan2(wh, wr) + Math.acos(clampP((d * d + L1 * L1 - L2 * L2) / (2 * L1 * d), -1, 1)), -0.65, 1.25);
  const bucket = clampP(-(boom + stick) + 0.15, -1.2, 2.2);
  const a2 = boom + stick;
  const a3 = a2 + bucket + P_CFG.TIP_PHI;
  const tr = P_CFG.SHOULDER_R + L1 * Math.cos(boom) + L2 * Math.cos(a2) + P_CFG.L3 * Math.cos(a3);
  const tyL = P_CFG.TURRET_Y + P_CFG.SHOULDER_Y + L1 * Math.sin(boom) + L2 * Math.sin(a2) + P_CFG.L3 * Math.sin(a3);
  const [wx, wy, wz] = rigLocalToWorld(rig, -Math.sin(swing) * tr, tyL, -Math.cos(swing) * tr);
  return (pState.lastIK = { boom, stick, bucket, swing, clamped, tip: { x: wx, y: wy, z: wz } });
}

function applyArmPose(rig, ik) {
  if (!rig.boomPivot || !rig.stickPivot || !rig.bucketPivot) return P_CFG.TIP_LOCAL;
  rig.boomPivot.rotation.x = ik.boom;
  rig.stickPivot.rotation.x = ik.stick;
  rig.bucketPivot.rotation.x = ik.bucket;
  return P_CFG.TIP_LOCAL;
}

function groundRig(rig) {
  const root = rig.root;
  const yaw = root.rotation.y;
  const cY = Math.cos(yaw);
  const sY = Math.sin(yaw);
  const samples = P_CFG.TRACK_PTS.map(([lx, lz]) => {
    const wx = root.position.x + lx * cY + lz * sY;
    const wz = root.position.z - lx * sY + lz * cY;
    return [lx, lz, wx, wz, groundY(wx, wz)];
  });
  const hF = (samples[0][4] + samples[1][4]) * 0.5;
  const hB = (samples[2][4] + samples[3][4]) * 0.5;
  const hL = (samples[0][4] + samples[2][4] + samples[4][4]) / 3;
  const hR = (samples[1][4] + samples[3][4] + samples[5][4]) / 3;
  pState.pitch += (clampP(Math.atan2(hF - hB, 3.6), -0.45, 0.45) - pState.pitch) * 0.3;
  pState.roll += (clampP(Math.atan2(hR - hL, 2.5), -0.35, 0.35) - pState.roll) * 0.3;
  pBasePose.exc.pitch = pState.pitch;
  pBasePose.exc.roll = pState.roll;
  root.rotation.order = 'YXZ';
  root.rotation.x = clampP(pState.pitch + pBody.exc.jx, -0.5, 0.5);
  root.rotation.z = clampP(pState.roll + pBody.exc.jz, -0.4, 0.4);
  let supportY = groundY(root.position.x, root.position.z);
  const sP = Math.sin(root.rotation.x);
  const cP = Math.cos(root.rotation.x);
  const sR = Math.sin(root.rotation.z);
  for (const [lx, lz, , , hy] of samples) {
    const dy = lx * sR * cP - lz * sP;
    if (hy - dy > supportY) supportY = hy - dy;
  }
  root.position.y = supportY;
  return { samples, supportY };
}

function groundMultiPoint(id, r, dt) {
  const pts = P_CFG.CONTACT_PTS[id] || [[-1.0, -1.6], [1.0, -1.6], [-1.0, 1.6], [1.0, 1.6]];
  const yaw = r.rotation.y;
  const cY = Math.cos(yaw);
  const sY = Math.sin(yaw);
  const hy = pts.map(([lx, lz]) => groundY(r.position.x + lx * cY + lz * sY, r.position.z - lx * sY + lz * cY));
  const spanZ = Math.max(0.5, Math.abs(pts[2][1] - pts[0][1]));
  const spanX = Math.max(0.5, Math.abs(pts[1][0] - pts[0][0]));
  const hF = (hy[0] + hy[1]) * 0.5;
  const hB = (hy[2] + hy[3]) * 0.5;
  const hL = (hy[0] + hy[2]) * 0.5;
  const hR = (hy[1] + hy[3]) * 0.5;
  const tPitch = clampP(Math.atan2(hF - hB, spanZ), -0.4, 0.4);
  const tRoll = clampP(Math.atan2(hR - hL, spanX), -0.32, 0.32);
  const base = pBasePose[id] || (pBasePose[id] = { pitch: 0, roll: 0 });
  const alpha = Math.min(1, Math.max(0.35, (dt || 0.016) * 14));
  base.pitch += (tPitch - base.pitch) * alpha;
  base.roll += (tRoll - base.roll) * alpha;
  const b = pBody[id] || { jx: 0, jz: 0 };
  r.rotation.order = 'YXZ';
  r.rotation.x = clampP(base.pitch + b.jx, -0.45, 0.45);
  r.rotation.z = clampP(base.roll + b.jz, -0.35, 0.35);
  const sP = Math.sin(r.rotation.x);
  const cP = Math.cos(r.rotation.x);
  const sR = Math.sin(r.rotation.z);
  let supportY = groundY(r.position.x, r.position.z);
  for (let i = 0; i < pts.length; i++) {
    const [lx, lz] = pts[i];
    const dy = lx * sR * cP - lz * sP;
    if (hy[i] - dy > supportY) supportY = hy[i] - dy;
  }
  r.position.y = supportY;
  return supportY;
}

function updateContacts(rig, gInfo, localTip) {
  const r = rig.root;
  const c = pState.contacts;
  const H = P_CFG.AABB_HALF;
  r.updateMatrixWorld(true);
  const tipW = r.position.clone().set(...localTip);
  (rig.bucketPivot || rig.turret).localToWorld(tipW);
  const gTip = groundY(tipW.x, tipW.z);
  const depth = gTip - (tipW.y - P_CFG.BUCKET_R);
  c.grounded = true;
  c.supportY = gInfo.supportY;
  c.pitch = pState.pitch;
  c.roll = pState.roll;
  c.slopeDeg = Math.hypot(pState.pitch, pState.roll) * (180 / Math.PI);
  const cy = Math.abs(Math.cos(r.rotation.y));
  const sy = Math.abs(Math.sin(r.rotation.y));
  const ex = H[0] * cy + H[2] * sy;
  const ez = H[0] * sy + H[2] * cy;
  c.aabb.min = [r.position.x - ex, r.position.y, r.position.z - ez];
  c.aabb.max = [r.position.x + ex, r.position.y + H[1] * 2, r.position.z + ez];
  c.trackPoints = gInfo.samples.map(([lx, lz, wx, wz, hy]) => ({ lx, lz, wx, wz, groundY: hy }));
  c.bucketSphere = {
    center: [tipW.x, tipW.y, tipW.z],
    radius: P_CFG.BUCKET_R,
    groundY: gTip,
    depth,
    touching: depth >= -0.08,
    layer: window.EM?.world?.sampleLayer ? window.EM.world.sampleLayer(tipW.x, tipW.z) : 'topsoil',
    normal: groundNormal(tipW.x, tipW.z)
  };
}

export function fxInit(THREE, scene) {
  if (pFx.mounted || !scene || !THREE || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bucket') === '1')) return null;
  pFx.mounted = true;
  pFx.dummy = new THREE.Object3D();
  pFx.colTmp = new THREE.Color(PALETTE.SKY_WARM);
  pFx.mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: PALETTE.UI_TEXT, transparent: true, opacity: 0.85 }),
    P_CFG.FX_MAX
  );
  pFx.mesh.name = 'PHYS_FX_PARTICLES';
  pFx.mesh.frustumCulled = false;
  pFx.pool = Array.from({ length: P_CFG.FX_MAX }, () => ({ x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxL: 1, s: 1, g: 0 }));
  pFx.dummy.scale.set(0, 0, 0);
  pFx.dummy.updateMatrix();
  for (let i = 0; i < P_CFG.FX_MAX; i++) {
    pFx.mesh.setMatrixAt(i, pFx.dummy.matrix);
    pFx.mesh.setColorAt?.(i, pFx.colTmp);
  }
  pFx.mesh.instanceMatrix.needsUpdate = true;
  if (pFx.mesh.instanceColor) pFx.mesh.instanceColor.needsUpdate = true;
  if (typeof THREE.RingGeometry === 'function') {
    const rg = new THREE.RingGeometry(0.72, 0.96, 28);
    rg.rotateX(-Math.PI * 0.5);
    pFx.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: PALETTE.YELLOW_LT, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    pFx.ring.name = 'PHYS_GROUND_RING';
    pFx.ring.visible = false;
    scene.add(pFx.ring);
  }
  scene.add(pFx.mesh);
  return pFx.mesh;
}

export function fxSetTargetRing(x, z, vis = true, ttl = 2.6) {
  if (!pFx.ring) return;
  pFx.ring.visible = !!vis;
  pFx.ringT = vis ? ttl : 0;
  if (vis) pFx.ring.position.set(x, groundY(x, z) + 0.08, z);
}

export function fxSetMaxParticles(n) {
  const cap = Math.max(20, Math.min(P_CFG.FX_MAX, n | 0));
  pFx.maxActive = cap;
  if (pFx.cursor >= cap) pFx.cursor = 0;
  for (let i = cap; i < pFx.pool.length; i++) {
    pFx.pool[i].life = 0;
    if (pFx.mesh && pFx.dummy) {
      pFx.dummy.scale.set(0, 0, 0);
      pFx.dummy.updateMatrix();
      pFx.mesh.setMatrixAt(i, pFx.dummy.matrix);
    }
  }
  if (pFx.mesh) {
    pFx.mesh.count = cap;
    if (pFx.mesh.instanceMatrix) pFx.mesh.instanceMatrix.needsUpdate = true;
  }
  return cap;
}

export function fxSpawn(x, y, z, vx, vy, vz, life = 1.4, s = 1.2, g = 0, col = 'SKY_WARM') {
  if (!pFx.pool.length) pFx.pool = Array.from({ length: P_CFG.FX_MAX }, () => ({ x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxL: 1, s: 1, g: 0 }));
  const cap = Math.max(20, Math.min(P_CFG.FX_MAX, pFx.maxActive || P_CFG.FX_MAX));
  const i = pFx.cursor % cap;
  pFx.cursor = (i + 1) % cap;
  pFx.pool[i] = { x, y, z, vx, vy, vz, life, maxL: life, s, g };
  if (pFx.mesh?.setColorAt && pFx.colTmp && PALETTE[col]) {
    pFx.colTmp.set(PALETTE[col]);
    pFx.mesh.setColorAt(i, pFx.colTmp);
    if (pFx.mesh.instanceColor) pFx.mesh.instanceColor.needsUpdate = true;
  }
  return i;
}

export function fxSoilBurst(ev) {
  if (!ev) return;
  pFx.soilBursts++;
  const y = groundY(ev.x, ev.z) + 0.14;
  const isDig = ev.kind === 'dig';
  const clodCol = ev.layer === 'rock' ? 'ROCK' : (ev.layer === 'clay' ? 'RUST' : 'DIRT_WET');
  const n = Math.min(12, Math.max(5, Math.round((ev.volume || 0.2) * 18)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
    const sp = (isDig ? 2.4 : 1.8) + Math.random() * 1.8;
    fxSpawn(ev.x, y, ev.z, Math.cos(a) * sp, (isDig ? 2.4 : 1.5) + Math.random() * 1.8, Math.sin(a) * sp, 1.05, 1.35, 9.8, clodCol);
  }
  for (let i = 0; i < 5; i++) {
    fxSpawn(ev.x + (Math.random() - 0.5) * 0.8, y + 0.1, ev.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.6, 0.65 + Math.random() * 0.5, (Math.random() - 0.5) * 1.6, 1.6, 1.85, -0.35, 'SKY_WARM');
  }
}

function fxStep(dt) {
  pFx.emitAcc += dt;
  if (pFx.ring && pFx.ring.visible && pFx.ringT > 0) {
    pFx.ringT -= dt;
    const s = 1 + Math.sin(pFx.ringT * 7) * 0.12;
    pFx.ring.scale.set(s, 1, s);
    pFx.ring.position.y = groundY(pFx.ring.position.x, pFx.ring.position.z) + 0.08;
    if (pFx.ringT <= 0) pFx.ring.visible = false;
  }
  if (pFx.emitAcc >= 0.14) {
    pFx.emitAcc = 0;
    const bs = pState.contacts.bucketSphere;
    if (bs.touching) {
      for (let i = 0; i < 2; i++) {
        fxSpawn(bs.center[0], bs.center[1], bs.center[2], (Math.random() - 0.5) * 2.2, 1.8 + Math.random() * 1.4, (Math.random() - 0.5) * 2.2, 0.9, 1.15, 9.8, 'DIRT_WET');
        fxSpawn(bs.center[0], Math.max(bs.groundY, bs.center[1]) + 0.15, bs.center[2], (Math.random() - 0.5) * 1.4, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 1.4, 1.8, 1.6, -0.4, 'SKY_WARM');
      }
    }
    for (const id of ['exc', 'loa', 'gar', 'rol', 'mix', 'dmp']) {
      const m = window.EM?.machines?.[id];
      const r = m?.getRig?.()?.root;
      const spd = Math.abs(m?.getDebug?.()?.v || 0);
      if (r && spd > 0.35) {
        const cy = Math.cos(r.rotation.y);
        const sy = Math.sin(r.rotation.y);
        for (const sx of [-1.02, 1.02]) window.EM?.world?.rut?.(r.position.x + sx * cy, r.position.z - sx * sy, 0.36, 0.015);
        fxSpawn(r.position.x + sy * 1.4, r.position.y + 0.18, r.position.z + cy * 1.4, (Math.random() - 0.5) * 1.1, 0.45, (Math.random() - 0.5) * 1.1, 1.1, 1.35, -0.25, 'DIRT_DRY');
      }
    }
    const rol = window.EM?.machines?.rol;
    const rp = rol?.getRig?.()?.root?.position;
    if (rp && rol?.getState?.()?.vibOn) fxSpawn(rp.x, rp.y + 0.2, rp.z, (Math.random() - 0.5) * 1.2, 0.6, (Math.random() - 0.5) * 1.2, 1.3, 1.4, -0.3, 'DIRT_DRY');
    for (const id of Object.keys(pHealth)) {
      const mp = pHealth[id].smoking && window.EM?.machines?.[id]?.getRig?.()?.root?.position;
      if (mp) for (let i = 0; i < 2; i++) fxSpawn(mp.x, mp.y + 2.2, mp.z, (Math.random() - 0.5) * 0.6, 1.2, (Math.random() - 0.5) * 0.6, 1.6, 1.8, -1.6, 'IRON');
    }
  }
  if (!pFx.mesh || !pFx.dummy) return;
  for (let i = 0; i < pFx.pool.length; i++) {
    const p = pFx.pool[i];
    if (p.life > 0) {
      p.life -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const gy = groundY(p.x, p.z);
      if (p.y < gy) { p.y = gy; p.vy *= -0.35; p.vx *= 0.72; p.vz *= 0.72; }
      const sc = Math.max(0, p.s * (p.life / p.maxL));
      pFx.dummy.position.set(p.x, p.y, p.z);
      pFx.dummy.scale.set(sc, sc, sc);
    } else pFx.dummy.scale.set(0, 0, 0);
    pFx.dummy.updateMatrix();
    pFx.mesh.setMatrixAt(i, pFx.dummy.matrix);
  }
  pFx.mesh.instanceMatrix.needsUpdate = true;
}

export function physApplyImpact(idA, idB, dv, wx = 0, wy = 1, wz = 0) {
  syncMachinesFromRegistry();
  const mA = (P_CFG.MASS_T[idA] || 20) * 1000;
  const mB = idB ? (P_CFG.MASS_T[idB] || 20) * 1000 : 0;
  const mEff = idB ? (mA * mB) / (mA + mB) : mA;
  const eKj = +(0.5 * mEff * dv * dv / 1000).toFixed(2);
  const tier = eKj < 5 ? 'light' : (eKj <= 40 ? 'medium' : 'heavy');
  const dmg = tier === 'light' ? 0 : (tier === 'medium' ? Math.round(3 + ((eKj - 5) / 35) * 5) : Math.min(35, Math.round(15 + (eKj - 40) * 0.25)));
  const plInvolves = [idA, idB].some((id) => window.EM?.machines?.[id]?.getState?.()?.ctrlMode === 'PLAYER');
  if (plInvolves) {
    if (tier === 'medium') pFx.shake = Math.max(pFx.shake, 0.14);
    else if (tier === 'heavy') pFx.shake = Math.max(pFx.shake, 0.28);
  }
  const nSpk = tier === 'light' ? 0 : (tier === 'medium' ? 6 : 10);
  for (let i = 0; i < 6; i++) fxSpawn(wx, wy, wz, (Math.random() - 0.5) * 3, 1.5 + Math.random(), (Math.random() - 0.5) * 3, 1.2, 1.4, 2, tier === 'heavy' ? 'IRON' : 'SKY_WARM');
  for (let i = 0; i < nSpk; i++) fxSpawn(wx, wy + 0.3, wz, (Math.random() - 0.5) * 5, 2 + Math.random() * 2, (Math.random() - 0.5) * 5, 0.6, 0.9, 9.8, tier === 'heavy' ? 'UI_WARN' : 'YELLOW_LT');
  if (plInvolves) for (const id of [idA, idB]) if (id && pHealth[id]) pHealth[id].hp = Math.max(0, pHealth[id].hp - dmg);
  pFx.hits++;
  window.EM?.core?.emit?.('collision', { tier, eKj, dmg: plInvolves ? dmg : 0, a: idA, b: idB || 'static', playerInvolved: plInvolves });
  return { tier, eKj, dmg: plInvolves ? dmg : 0 };
}

export function physObbSat(ax, az, ayaw, ha, bx, bz, byaw, hb) {
  const ca = Math.cos(ayaw), sa = Math.sin(ayaw), cb = Math.cos(byaw), sb = Math.sin(byaw);
  const axes = [[ca, -sa], [sa, ca], [cb, -sb], [sb, cb]];
  const dx = ax - bx, dz = az - bz;
  let best = { pen: Infinity, nx: 1, nz: 0 };
  for (const [ux, uz] of axes) {
    const rA = ha.hx * Math.abs(ux * ca - uz * sa) + ha.hz * Math.abs(ux * sa + uz * ca);
    const rB = hb.hx * Math.abs(ux * cb - uz * sb) + hb.hz * Math.abs(ux * sb + uz * cb);
    const d = dx * ux + dz * uz;
    const ov = rA + rB - Math.abs(d);
    if (ov <= 0) return null;
    if (ov < best.pen) {
      const s = d >= 0 ? 1 : -1;
      best = { pen: ov, nx: ux * s, nz: uz * s };
    }
  }
  return best;
}

function physSolvePair(a, ra, ha, b, rb, hb, rbYaw, vel, dt, isStatic, iter = 0) {
  const hit = physObbSat(ra.position.x, ra.position.z, ra.rotation.y, ha, rb.x, rb.z, rbYaw, hb);
  if (!hit) return;
  pFx.seps++;
  pFx.maxPen = Math.max(pFx.maxPen, hit.pen);
  const immA = !isStatic && !!window.EM?.machines?.[a]?.isImmobileDuringWork?.();
  const immB = !isStatic && !!window.EM?.machines?.[b]?.isImmobileDuringWork?.();
  const iA = 1 / (immA ? 1e6 : ha.m);
  const iB = isStatic ? 0 : 1 / (immB ? 1e6 : hb.m);
  const tot = iA + iB;
  const push = hit.pen + 0.015;
  ra.position.x += hit.nx * push * (iA / tot);
  ra.position.z += hit.nz * push * (iA / tot);
  if (isStatic) {
    window.EM?.machines?.[a]?.onWallHit?.(hit.nx, hit.nz, hit.pen);
  } else {
    rb.x -= hit.nx * push * (iB / tot);
    rb.z -= hit.nz * push * (iB / tot);
  }
  if (iter !== 0 || hit.pen < 0.04) return;
  const va = vel[a] || [0, 0];
  const vb = isStatic ? [0, 0] : (vel[b] || [0, 0]);
  const vn = (va[0] - vb[0]) * hit.nx + (va[1] - vb[1]) * hit.nz;
  if (vn < -0.05) {
    const j = -(1 + 0.25) * Math.min(vn, -0.3) / tot;
    const ba = pBody[a];
    if (!immA) {
      ba.vx += hit.nx * j * iA;
      ba.vz += hit.nz * j * iA;
      ba.vyaw = clampP(ba.vyaw + (hit.nx * Math.sin(ra.rotation.y) - hit.nz * Math.cos(ra.rotation.y)) * 0.12, -0.6, 0.6);
    }
    ba.jx += hit.nz * 0.03;
    ba.jz -= hit.nx * 0.03;
    if (!isStatic) {
      const bb = pBody[b];
      if (!immB) {
        bb.vx -= hit.nx * j * iB;
        bb.vz -= hit.nz * j * iB;
        bb.vyaw = clampP(bb.vyaw - (hit.nx * Math.sin(rbYaw) - hit.nz * Math.cos(rbYaw)) * 0.12, -0.6, 0.6);
      }
      bb.jx -= hit.nz * 0.03;
      bb.jz += hit.nx * 0.03;
    }
    const ck = isStatic ? a : (a < b ? `${a}_${b}` : `${b}_${a}`);
    const plInvolves = [a, isStatic ? null : b].some((id) => id && window.EM?.machines?.[id]?.getState?.()?.ctrlMode === 'PLAYER');
    const shouldEmit = plInvolves
      ? (hit.pen > 0.06 && Math.abs(vn) > 0.85)
      : (hit.pen > 0.14 && Math.abs(vn) > 1.5);
    if (shouldEmit && (pFx.cool[ck] || 0) <= 0) {
      pFx.cool[ck] = 4.0;
      physApplyImpact(a, isStatic ? null : b, Math.min(4.5, Math.abs(vn)), (ra.position.x + rb.x) * 0.5, ra.position.y + 0.8, (ra.position.z + rb.z) * 0.5);
    }
  }
}

function physResolveCollisions(dt) {
  syncMachinesFromRegistry();
  const ids = Object.keys(P_CFG.MASS_T);
  const vel = {};
  const roots = {};
  const dtV = Math.max(0.012, dt);
  const proj = getActiveProject();
  const statics = getStatics();
  const { boundX, boundZ } = getSiteBounds();
  pFx.maxPen = 0;

  for (const id of ids) {
    const m = window.EM?.machines?.[id];
    const r = m?.getRig?.()?.root;
    if (!r) continue;
    roots[id] = r;
    const b = pBody[id];
    const damp = Math.exp(-5.5 * dt);
    if (m?.isImmobileDuringWork?.()) {
      b.vx = 0;
      b.vz = 0;
      b.vyaw = 0;
    } else {
      r.position.x += b.vx * dt;
      r.position.z += b.vz * dt;
      r.rotation.y += b.vyaw * dt;
      b.vx *= damp;
      b.vz *= damp;
      b.vyaw *= damp;
    }
    b.jx *= Math.exp(-8 * dt);
    b.jz *= Math.exp(-8 * dt);
    const pr = pFx.prev[id];
    vel[id] = pr ? [(r.position.x - pr[0]) / dtV, (r.position.z - pr[1]) / dtV] : [0, 0];
  }
  for (const k in pFx.cool) if (pFx.cool[k] > 0) pFx.cool[k] -= dt;

  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i], b = ids[j];
        if (roots[a] && roots[b]) {
          physSolvePair(a, roots[a], P_CFG.HULLS[a], b, roots[b].position, P_CFG.HULLS[b], roots[b].rotation.y, vel, dt, false, it);
        }
      }
    }
    for (const id of ids) {
      if (!roots[id]) continue;
      const mStatics = typeof proj?.getMachineStatics === 'function' ? getStaticsForMachine(id) : statics;
      for (const [sx, sz, hx, hz] of mStatics) {
        physSolvePair(id, roots[id], P_CFG.HULLS[id], 'static', { x: sx, z: sz }, { hx, hz, m: 1e9 }, 0, vel, dt, true, it);
      }
      const p = roots[id].position;
      const isPlayerCtrl = window.EM?.machines?.[id]?.getState?.()?.ctrlMode === 'PLAYER';
      const roadLegal = proj?.ROAD_LEGAL_MACHINES
        ? proj.ROAD_LEGAL_MACHINES.has(id)
        : (id === 'gar' || id === 'dmp' || id === 'mix' || id === 'crn');
      const nearWestGate = p.x < -34.0 && p.z >= 3.8 && p.z <= 10.2;
      const nearEastGate = p.x > 34.0 && p.z >= 1.0 && p.z <= 8.0;
      const offSite = !!proj?.isInOffSiteRoadNetwork?.(p.x, p.z) || !!proj?.isInWestGateCorridor?.(p.x, p.z);

      if (roadLegal && (nearWestGate || nearEastGate || offSite)) {
        if (typeof proj?.clampToOffSiteCorridor === 'function') {
          const prevX = p.x;
          const prevZ = p.z;
          proj.clampToOffSiteCorridor(p);
          if (Math.abs(p.x - prevX) > 0.01) pBody[id].vx *= -0.3;
          if (Math.abs(p.z - prevZ) > 0.01) pBody[id].vz *= -0.3;
        } else {
          const minX = -60.5;
          const maxX = 60.5;
          const zLo = Math.abs(p.x) > 39.2 ? -47.6 : (p.x < -35.8 ? 4.4 : (p.x > 35.8 ? 1.5 : -boundZ));
          const zHi = Math.abs(p.x) > 39.2 ? 47.6 : (p.x < -35.8 ? 9.6 : (p.x > 35.8 ? 7.5 : boundZ));
          if (p.x < minX || p.x > maxX || p.z < zLo || p.z > zHi) {
            p.x = clampP(p.x, minX, maxX);
            p.z = clampP(p.z, zLo, zHi);
            pBody[id].vx *= -0.3;
            pBody[id].vz *= -0.3;
          }
        }
      } else {
        const tryingGateExit = !roadLegal && isPlayerCtrl && (
          (p.x < -boundX - 0.01 && p.z >= 3.8 && p.z <= 10.2) ||
          (p.x > boundX + 0.01 && p.z >= 1.0 && p.z <= 8.0)
        );
        if (tryingGateExit && (pFx.cool[`viol:${id}`] || 0) <= 0) {
          pFx.cool[`viol:${id}`] = 4.0;
          window.EM?.core?.emit?.('violation', { id, kind: 'offsite_restricted', toasted: true });
          window.EM?.toast?.('⚠ 履带/场内重机禁止驶出工地进入市政道路（-8分）', 3200);
        }
        if (Math.abs(p.x) > boundX || Math.abs(p.z) > boundZ) {
          const nx = Math.abs(p.x) > boundX ? -Math.sign(p.x) : 0;
          const nz = Math.abs(p.z) > boundZ ? -Math.sign(p.z) : 0;
          p.x = clampP(p.x, -boundX, boundX);
          p.z = clampP(p.z, -boundZ, boundZ);
          pBody[id].vx *= -0.3;
          pBody[id].vz *= -0.3;
          window.EM?.machines?.[id]?.onWallHit?.(nx, nz, 0.05);
        }
      }
    }
  }
  window.EM?.destructibles?.step?.(dt);
  for (const id of ids) {
    if (!roots[id]) continue;
    if (id === 'exc') {
      const excRig = window.EM?.machines?.exc?.getRig?.();
      if (excRig) groundRig(excRig);
    } else {
      groundMultiPoint(id, roots[id], dt);
    }
    window.EM?.city?.checkMachineCollision?.(id, roots[id], P_CFG.HULLS[id], vel[id]);
    const roadLegal = proj?.ROAD_LEGAL_MACHINES
      ? proj.ROAD_LEGAL_MACHINES.has(id)
      : (id === 'gar' || id === 'dmp' || id === 'mix' || id === 'crn');
    const isPlayerCtrl = window.EM?.machines?.[id]?.getState?.()?.ctrlMode === 'PLAYER';
    if (roadLegal && isPlayerCtrl && pFx.prev[id]) {
      window.EM?.city?.checkRedLightViolation?.(id, pFx.prev[id], [roots[id].position.x, roots[id].position.z]);
    }
    pFx.prev[id] = [roots[id].position.x, roots[id].position.z];
  }
}

export function physStepHealth(dt) {
  syncMachinesFromRegistry();
  let minHp = 100;
  let smk = 0;
  for (const id of Object.keys(pHealth)) {
    const h = pHealth[id];
    h.degraded = h.hp < 60;
    h.smoking = h.hp < 30;
    h.stopped = h.hp <= 0;
    if (h.stopped) {
      h.repairT += dt;
      if (h.repairT >= 30) {
        h.hp = 100;
        h.repairT = 0;
        h.stopped = h.smoking = h.degraded = false;
      }
    }
    if (h.hp < minHp) minHp = h.hp;
    if (h.smoking) smk++;
  }
  const stats = {
    activeParticles: pFx.pool.filter((p) => p.life > 0).length,
    maxParticles: pFx.maxActive,
    soilBursts: pFx.soilBursts,
    collisions: pFx.hits,
    seps: pFx.seps,
    maxPen: +pFx.maxPen.toFixed(3),
    shake: +pFx.shake.toFixed(3),
    minHp,
    smokingCount: smk
  };
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.physFx = JSON.stringify(stats);
  return stats;
}

/**
 * 清零 #9：统一查询机械健康状态及限速比例
 */
export function getHealthState(id) {
  const h = pHealth[id] || { hp: 100, repairT: 0, degraded: false, smoking: false, stopped: false };
  h.degraded = h.hp < 60;
  h.smoking = h.hp < 30;
  h.stopped = h.hp <= 0;
  const speedScale = h.stopped ? 0 : (h.degraded ? 0.6 : 1);
  return { ...h, speedScale };
}

function fixedTick() {
  const rig = window.EM?.machines?.exc?.getRig?.();
  if (!rig) return;
  const gInfo = groundRig(rig);
  const r = rig.root;
  const ik = pState.lastIK || solveIK({ x: r.position.x, y: groundY(r.position.x, r.position.z) + 0.42, z: r.position.z - 4.7 });
  updateContacts(rig, gInfo, applyArmPose(rig, ik));
}

export function step(dt) {
  const st = window.EM?.core?.state || { paused: false, mode: 'Sandbox', timeScale: 1 };
  if (st.paused) return 0;
  const rawDt = Math.min(0.05, Math.max(0, dt || 0));
  const scale = st.mode === 'Sandbox' ? st.timeScale : 1;
  pState.acc += rawDt * scale;
  let sub = 0;
  while (pState.acc >= P_CFG.FIXED && sub < P_CFG.MAX_SUB) {
    fixedTick();
    pState.acc -= P_CFG.FIXED;
    sub++;
  }
  if (pState.acc >= P_CFG.FIXED) pState.acc %= P_CFG.FIXED;
  physResolveCollisions(rawDt * scale);
  fxStep(rawDt * scale);
  physStepHealth(rawDt * scale);
  if (pFx.shake > 0.005) {
    if (window.EM?.camera?.position) {
      window.EM.camera.position.x += (Math.random() - 0.5) * pFx.shake;
      window.EM.camera.position.y += (Math.random() - 0.5) * pFx.shake;
    }
    pFx.shake = Math.max(0, pFx.shake - rawDt * 0.8);
  } else pFx.shake = 0;
  return sub;
}

export const physApi = {
  step,
  resolveNow: () => { physResolveCollisions(0.016); return pFx.maxPen; },
  solveIK,
  groundY,
  clampToSite,
  getSiteBound,
  getSiteBounds,
  getStatics,
  getBasePose: () => pBasePose,
  getContactPts: () => P_CFG.CONTACT_PTS,
  getHealthState,
  getContacts: () => pState.contacts,
  contacts: pState.contacts,
  initFX: fxInit,
  setMaxParticles: fxSetMaxParticles,
  getMaxParticles: () => pFx.maxActive,
  fxSoilBurst,
  spawnFX: fxSpawn,
  setTargetRing: fxSetTargetRing,
  applyImpact: physApplyImpact,
  obbSat: physObbSat,
  getBody: () => pBody,
  getHealth: () => pHealth,
  getHulls: () => P_CFG.HULLS,
  setHullHalfSize(id, hx, hz) {
    const h = P_CFG.HULLS[id];
    if (!h) return false;
    if (Number.isFinite(hx) && hx > 0.2) h.hx = hx;
    if (Number.isFinite(hz) && hz > 0.2) h.hz = hz;
    return true;
  },
  getFXStats: () => physStepHealth(0),
  syncMachinesFromRegistry
};
