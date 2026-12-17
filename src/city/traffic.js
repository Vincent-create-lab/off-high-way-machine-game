import { PALETTE } from '../geo/palette.js';
import { extrudeBevel, taperAlong, lathePart, cylGeo, mergeGeos } from '../geo/builder.js';

export const TRAFFIC_CFG = {
  ROAD_MID: 43.5,
  IN_R: 41.75,
  OUT_R: 45.25,
  CORNER_R: 5.5,
  CORNER_C: 38.0,
  STOP_LINE: 37.8,
  CYCLE: 24
};

export const VEHICLE_KINDS = ['sedan', 'hatch', 'suv', 'taxi', 'bus', 'van'];

function boxGeo(T, w, h, d, bevel = 0.02) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const s = new T.Shape();
  s.moveTo(-hw, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, hd);
  s.lineTo(-hw, hd);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1
  });
  g.rotateX(-Math.PI * 0.5);
  return g;
}

function bakeCol(T, geo, hex) {
  const ng = geo.index ? geo.toNonIndexed() : geo;
  if (ng !== geo) geo.dispose();
  const n = ng.attributes.position.count;
  const c = new Float32Array(n * 3);
  const tmp = new T.Color(hex);
  for (let i = 0; i < n; i++) {
    c[i * 3] = tmp.r;
    c[i * 3 + 1] = tmp.g;
    c[i * 3 + 2] = tmp.b;
  }
  ng.setAttribute('color', new T.BufferAttribute(c, 3));
  return ng;
}

// Continuous C1 rounded-corner perimeter loop (R = 5.5m centerline corner radius)
export function ctCarPose(loop, s) {
  const out = loop === 'OUT';
  const L = out ? TRAFFIC_CFG.OUT_R : TRAFFIC_CFG.IN_R;
  const C = TRAFFIC_CFG.CORNER_C; // 38.0 (43.5 - 5.5)
  const rc = Math.abs(L - C); // OUT: 7.25m, IN: 3.75m
  const S = C * 2; // 76.0m straight leg
  const A = Math.PI * 0.5 * rc;
  const segLen = S + A;
  const P = 4 * segLen;
  const sn = ((s % 4) + 4) % 4;
  const dist = (sn / 4) * P;
  const seg = Math.min(3, Math.floor(dist / segLen));
  const rem = dist - seg * segLen;
  const inCorner = rem > S;
  const alpha = inCorner ? (rem - S) / rc : 0;

  let x = 0;
  let z = 0;
  let tx = 0;
  let tz = 0;
  let axis = 'CORNER';
  let distToStop = -1;

  if (out) {
    if (!inCorner) {
      if (seg === 0) { x = -L; z = -C + rem; tx = 0; tz = 1; axis = 'NS'; distToStop = TRAFFIC_CFG.STOP_LINE - z; }
      else if (seg === 1) { x = -C + rem; z = L; tx = 1; tz = 0; axis = 'EW'; distToStop = TRAFFIC_CFG.STOP_LINE - x; }
      else if (seg === 2) { x = L; z = C - rem; tx = 0; tz = -1; axis = 'NS'; distToStop = z + TRAFFIC_CFG.STOP_LINE; }
      else { x = C - rem; z = -L; tx = -1; tz = 0; axis = 'EW'; distToStop = x + TRAFFIC_CFG.STOP_LINE; }
    } else {
      const ctrs = [[-C, C, Math.PI], [C, C, Math.PI * 0.5], [C, -C, 0], [-C, -C, -Math.PI * 0.5]];
      const [cx, cz, th0] = ctrs[seg];
      const th = th0 - alpha;
      x = cx + rc * Math.cos(th);
      z = cz + rc * Math.sin(th);
      tx = Math.sin(th);
      tz = -Math.cos(th);
    }
  } else {
    if (!inCorner) {
      if (seg === 0) { x = -L; z = C - rem; tx = 0; tz = -1; axis = 'NS'; distToStop = z + TRAFFIC_CFG.STOP_LINE; }
      else if (seg === 1) { x = -C + rem; z = -L; tx = 1; tz = 0; axis = 'EW'; distToStop = TRAFFIC_CFG.STOP_LINE - x; }
      else if (seg === 2) { x = L; z = -C + rem; tx = 0; tz = 1; axis = 'NS'; distToStop = TRAFFIC_CFG.STOP_LINE - z; }
      else { x = C - rem; z = L; tx = -1; tz = 0; axis = 'EW'; distToStop = x + TRAFFIC_CFG.STOP_LINE; }
    } else {
      const ctrs = [[-C, -C, Math.PI], [C, -C, -Math.PI * 0.5], [C, C, 0], [-C, C, Math.PI * 0.5]];
      const [cx, cz, th0] = ctrs[seg];
      const th = th0 + alpha;
      x = cx + rc * Math.cos(th);
      z = cz + rc * Math.sin(th);
      tx = -Math.sin(th);
      tz = Math.cos(th);
    }
  }

  return { x, z, tx, tz, yaw: Math.atan2(-tx, -tz), axis, distToStop, onCorner: inCorner, loopLen: P };
}

function addWheelArchPts(pts, zCenter, rArch, yBase) {
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    pts.push([zCenter + Math.cos(a) * rArch, yBase + Math.sin(a) * rArch]);
  }
}

function commonCarTrim(T, w, wb, wr, rArch, frontZ, rearZ, mirrorZ, mirrorY, hlY) {
  return [
    bakeCol(T, new T.CylinderGeometry(rArch * 0.94, rArch * 0.94, w * 0.94, 10).rotateZ(Math.PI * 0.5).translate(0, wr + 0.04, -wb), PALETTE.IRON),
    bakeCol(T, new T.CylinderGeometry(rArch * 0.94, rArch * 0.94, w * 0.94, 10).rotateZ(Math.PI * 0.5).translate(0, wr + 0.04, wb), PALETTE.IRON),
    bakeCol(T, boxGeo(T, w * 0.98, 0.16, 0.12).translate(0, 0.22, frontZ), PALETTE.IRON),
    bakeCol(T, boxGeo(T, w * 0.98, 0.16, 0.12).translate(0, 0.24, rearZ), PALETTE.IRON),
    bakeCol(T, boxGeo(T, w * 0.34, 0.18, 0.06).translate(0, hlY - 0.06, frontZ - 0.02), PALETTE.STEEL),
    bakeCol(T, boxGeo(T, 0.26, 0.14, 0.06).translate(-w * 0.34, hlY, frontZ - 0.02), PALETTE.YELLOW_LT),
    bakeCol(T, boxGeo(T, 0.26, 0.14, 0.06).translate(w * 0.34, hlY, frontZ - 0.02), PALETTE.YELLOW_LT),
    bakeCol(T, boxGeo(T, 0.18, 0.11, 0.12).translate(-w * 0.49, mirrorY, mirrorZ), PALETTE.IRON),
    bakeCol(T, boxGeo(T, 0.18, 0.11, 0.12).translate(w * 0.49, mirrorY, mirrorZ), PALETTE.IRON)
  ];
}

function buildSedanSpec(T, isTaxi = false) {
  const w = 1.82;
  const wb = 1.28;
  const wr = 0.33;
  const rArch = 0.42;
  const lowerPts = [[-2.14, 0.24], [-2.16, 0.66], [-1.32, 0.78], [-0.94, 0.86], [1.34, 0.88], [2.10, 0.82], [2.14, 0.26]];
  addWheelArchPts(lowerPts, wb, rArch, 0.26);
  addWheelArchPts(lowerPts, -wb, rArch, 0.26);
  const lower = extrudeBevel(T, lowerPts, w, 0.035, 'x');
  const cabin = taperAlong(extrudeBevel(T, [[-1.02, 0.84], [-0.54, 1.38], [0.74, 1.38], [1.34, 0.86]], w * 0.84, 0.03, 'x'), 0.88, 0.84, 1.38, 'x');
  const trim = [
    bakeCol(T, taperAlong(extrudeBevel(T, [[-1.06, 0.88], [-0.56, 1.35], [0.76, 1.35], [1.38, 0.89]], w * 0.87, 0.015, 'x'), 0.88, 0.86, 1.36, 'x'), PALETTE.GLASS),
    bakeCol(T, boxGeo(T, w * 0.89, 0.50, 0.14, 0.01).translate(0, 0.87, 0.05), PALETTE.IRON),
    ...commonCarTrim(T, w, wb, wr, rArch, -2.14, 2.14, -0.72, 0.92, 0.52)
  ];
  if (isTaxi) {
    trim.push(
      bakeCol(T, boxGeo(T, 0.48, 0.16, 0.22, 0.01).translate(0, 1.41, -0.05), PALETTE.YELLOW_LT),
      bakeCol(T, boxGeo(T, w + 0.08, 0.12, 2.6, 0.01).translate(0, 0.62, 0.02), PALETTE.UI_TEXT)
    );
  }
  return {
    body: mergeGeos(T, [lower, cabin]),
    trim: mergeGeos(T, trim),
    wheelOffsets: [[-w * 0.43, wr, -wb], [w * 0.43, wr, -wb], [-w * 0.43, wr, wb], [w * 0.43, wr, wb]],
    wheelR: wr,
    halfLen: 2.15,
    brakeOffsets: [[-0.64, 0.64, 2.16], [0.64, 0.64, 2.16]]
  };
}

function buildHatchSpec(T) {
  const w = 1.76;
  const wb = 1.16;
  const wr = 0.31;
  const rArch = 0.40;
  const lowerPts = [[-1.84, 0.24], [-1.86, 0.64], [-1.06, 0.76], [-0.74, 0.84], [1.74, 0.86], [1.82, 0.26]];
  addWheelArchPts(lowerPts, wb, rArch, 0.26);
  addWheelArchPts(lowerPts, -wb, rArch, 0.26);
  const lower = extrudeBevel(T, lowerPts, w, 0.03, 'x');
  const cabin = taperAlong(extrudeBevel(T, [[-0.84, 0.82], [-0.36, 1.38], [1.18, 1.38], [1.66, 0.86]], w * 0.84, 0.03, 'x'), 0.89, 0.82, 1.38, 'x');
  const trim = [
    bakeCol(T, taperAlong(extrudeBevel(T, [[-0.88, 0.86], [-0.38, 1.34], [1.20, 1.34], [1.70, 0.88]], w * 0.87, 0.015, 'x'), 0.89, 0.86, 1.34, 'x'), PALETTE.GLASS),
    bakeCol(T, boxGeo(T, w * 0.89, 0.50, 0.14, 0.01).translate(0, 0.85, 0.12), PALETTE.IRON),
    bakeCol(T, boxGeo(T, w * 0.74, 0.06, 0.22, 0.01).translate(0, 1.40, 1.18), PALETTE.IRON),
    ...commonCarTrim(T, w, wb, wr, rArch, -1.85, 1.83, -0.58, 0.90, 0.50)
  ];
  return {
    body: mergeGeos(T, [lower, cabin]),
    trim: mergeGeos(T, trim),
    wheelOffsets: [[-w * 0.43, wr, -wb], [w * 0.43, wr, -wb], [-w * 0.43, wr, wb], [w * 0.43, wr, wb]],
    wheelR: wr,
    halfLen: 1.85,
    brakeOffsets: [[-0.60, 0.66, 1.85], [0.60, 0.66, 1.85]]
  };
}

function buildSuvSpec(T) {
  const w = 1.94;
  const wb = 1.34;
  const wr = 0.37;
  const rArch = 0.46;
  const lowerPts = [[-2.18, 0.30], [-2.20, 0.86], [-1.30, 0.98], [-0.94, 1.04], [2.04, 1.04], [2.16, 0.32]];
  addWheelArchPts(lowerPts, wb, rArch, 0.32);
  addWheelArchPts(lowerPts, -wb, rArch, 0.32);
  const lower = extrudeBevel(T, lowerPts, w, 0.038, 'x');
  const cabin = taperAlong(extrudeBevel(T, [[-1.02, 1.02], [-0.58, 1.62], [1.56, 1.62], [1.96, 1.04]], w * 0.86, 0.03, 'x'), 0.90, 1.02, 1.62, 'x');
  const trim = [
    bakeCol(T, taperAlong(extrudeBevel(T, [[-1.06, 1.06], [-0.60, 1.58], [1.58, 1.58], [2.00, 1.06]], w * 0.89, 0.015, 'x'), 0.90, 1.06, 1.58, 'x'), PALETTE.GLASS),
    ...[-0.08, 0.88].map((pz) => bakeCol(T, boxGeo(T, w * 0.91, 0.54, 0.14, 0.01).translate(0, 1.05, pz), PALETTE.IRON)),
    bakeCol(T, boxGeo(T, 0.08, 0.08, 2.0, 0.01).translate(-w * 0.32, 1.64, 0.46), PALETTE.STEEL),
    bakeCol(T, boxGeo(T, 0.08, 0.08, 2.0, 0.01).translate(w * 0.32, 1.64, 0.46), PALETTE.STEEL),
    ...commonCarTrim(T, w, wb, wr, rArch, -2.18, 2.16, -0.74, 1.10, 0.68)
  ];
  return {
    body: mergeGeos(T, [lower, cabin]),
    trim: mergeGeos(T, trim),
    wheelOffsets: [[-w * 0.43, wr, -wb], [w * 0.43, wr, -wb], [-w * 0.43, wr, wb], [w * 0.43, wr, wb]],
    wheelR: wr,
    halfLen: 2.18,
    brakeOffsets: [[-0.68, 0.82, 2.18], [0.68, 0.82, 2.18]]
  };
}

function buildVanSpec(T) {
  const w = 1.98;
  const wb = 1.58;
  const wr = 0.36;
  const rArch = 0.45;
  const lowerPts = [[-2.52, 0.28], [-2.54, 0.98], [-1.85, 1.06], [2.48, 1.06], [2.52, 0.30]];
  addWheelArchPts(lowerPts, wb, rArch, 0.30);
  addWheelArchPts(lowerPts, -wb, rArch, 0.30);
  const lower = extrudeBevel(T, lowerPts, w, 0.035, 'x');
  const cargo = taperAlong(extrudeBevel(T, [[-2.48, 1.02], [-2.02, 2.12], [2.42, 2.12], [2.50, 1.88], [2.50, 1.04]], w * 0.92, 0.035, 'x'), 0.93, 1.02, 2.12, 'x');
  const trim = [
    bakeCol(T, taperAlong(extrudeBevel(T, [[-2.50, 1.12], [-2.04, 1.92], [-0.95, 1.92], [-0.95, 1.12]], w * 0.94, 0.015, 'x'), 0.94, 1.12, 1.92, 'x'), PALETTE.GLASS),
    bakeCol(T, boxGeo(T, w * 0.95, 0.82, 0.14, 0.01).translate(0, 1.12, -1.04), PALETTE.IRON),
    bakeCol(T, boxGeo(T, 0.06, 1.44, 0.06).translate(0, 0.56, 2.52), PALETTE.STEEL),
    ...commonCarTrim(T, w, wb, wr, rArch, -2.53, 2.52, -2.08, 1.24, 0.62)
  ];
  return {
    body: mergeGeos(T, [lower, cargo]),
    trim: mergeGeos(T, trim),
    wheelOffsets: [[-w * 0.43, wr, -wb], [w * 0.43, wr, -wb], [-w * 0.43, wr, wb], [w * 0.43, wr, wb]],
    wheelR: wr,
    halfLen: 2.55,
    brakeOffsets: [[-0.72, 0.72, 2.54], [0.72, 0.72, 2.54]]
  };
}

function buildBusSpec(T) {
  const w = 2.22;
  const wb = 2.08;
  const wr = 0.40;
  const rArch = 0.49;
  const lowerPts = [[-3.32, 0.30], [-3.34, 1.15], [3.32, 1.15], [3.34, 0.30]];
  addWheelArchPts(lowerPts, wb, rArch, 0.30);
  addWheelArchPts(lowerPts, -wb, rArch, 0.30);

  const lower = extrudeBevel(T, lowerPts, w, 0.04, 'x');
  const upper = taperAlong(extrudeBevel(T, [[-3.32, 1.12], [-3.10, 2.52], [3.16, 2.52], [3.32, 2.28], [3.32, 1.12]], w * 0.94, 0.035, 'x'), 0.94, 1.12, 2.52, 'x');

  const trim = [
    bakeCol(T, taperAlong(extrudeBevel(T, [[-3.36, 1.24], [-3.15, 2.28], [3.18, 2.28], [3.18, 1.24]], w * 0.96, 0.015, 'x'), 0.95, 1.24, 2.28, 'x'), PALETTE.GLASS),
    ...[-1.8, -0.4, 1.0, 2.2].map((pz) => bakeCol(T, boxGeo(T, w * 0.98, 1.04, 0.14, 0.01).translate(0, 1.24, pz), PALETTE.IRON)),
    bakeCol(T, new T.CylinderGeometry(rArch * 0.95, rArch * 0.95, w * 0.95, 10).rotateZ(Math.PI * 0.5).translate(0, 0.42, -wb), PALETTE.IRON),
    bakeCol(T, new T.CylinderGeometry(rArch * 0.95, rArch * 0.95, w * 0.95, 10).rotateZ(Math.PI * 0.5).translate(0, 0.42, wb), PALETTE.IRON),
    bakeCol(T, boxGeo(T, 1.36, 0.24, 1.75).translate(0, 2.52, -0.9), PALETTE.CONCRETE),
    bakeCol(T, boxGeo(T, 1.36, 0.24, 1.65).translate(0, 2.52, 1.3), PALETTE.CONCRETE),
    bakeCol(T, boxGeo(T, 1.45, 0.18, 0.08).translate(0, 2.30, -3.14), PALETTE.YELLOW_LT),
    bakeCol(T, boxGeo(T, w * 0.98, 0.22, 0.14).translate(0, 0.30, -3.34), PALETTE.IRON),
    bakeCol(T, boxGeo(T, w * 0.98, 0.22, 0.14).translate(0, 0.30, 3.34), PALETTE.IRON),
    bakeCol(T, boxGeo(T, 0.34, 0.18, 0.06).translate(-0.78, 0.58, -3.35), PALETTE.YELLOW_LT),
    bakeCol(T, boxGeo(T, 0.34, 0.18, 0.06).translate(0.78, 0.58, -3.35), PALETTE.YELLOW_LT),
    bakeCol(T, cylGeo(T, [-w * 0.48, 1.82, -3.18], [-w * 0.58, 1.68, -3.48], 0.025, 6), PALETTE.IRON),
    bakeCol(T, cylGeo(T, [w * 0.48, 1.82, -3.18], [w * 0.58, 1.68, -3.48], 0.025, 6), PALETTE.IRON)
  ];

  return {
    body: mergeGeos(T, [lower, upper]),
    trim: mergeGeos(T, trim),
    wheelOffsets: [[-w * 0.43, wr, -wb], [w * 0.43, wr, -wb], [-w * 0.43, wr, wb], [w * 0.43, wr, wb]],
    wheelR: wr,
    halfLen: 3.35,
    brakeOffsets: [[-0.80, 0.72, 3.36], [0.80, 0.72, 3.36]]
  };
}

function buildUnitWheelGeo(T) {
  const prof = [[0.54, -0.11], [0.92, -0.14], [1.0, -0.10], [1.0, 0.10], [0.92, 0.14], [0.54, 0.11]];
  const tire = lathePart(T, prof, 14);
  tire.rotateZ(Math.PI * 0.5);
  const rim = new T.CylinderGeometry(0.56, 0.56, 0.24, 12).rotateZ(Math.PI * 0.5);
  const hub = new T.CylinderGeometry(0.22, 0.22, 0.26, 8).rotateZ(Math.PI * 0.5);
  return mergeGeos(T, [bakeCol(T, tire, PALETTE.IRON), bakeCol(T, rim, PALETTE.STEEL), bakeCol(T, hub, PALETTE.CONCRETE)]);
}

const tfSt = {
  cars: [],
  carIms: {},
  specs: {},
  wheelIm: null,
  brakeIm: null,
  dummy: null,
  colBrakeOn: null,
  colBrakeOff: null,
  maxVehicles: 16
};

export function buildTraffic(T, root) {
  const cols = [
    PALETTE.RED, PALETTE.CORAL, PALETTE.ORANGE, PALETTE.TEAL, PALETTE.ROYAL_BLUE,
    PALETTE.PURPLE, PALETTE.CREAM, PALETTE.YELLOW, PALETTE.MINT, PALETTE.PINK
  ];
  const vMat = new T.MeshToonMaterial({ vertexColors: true });
  const bMat = new T.MeshToonMaterial();
  const cTmp = new T.Color();

  // Full 18-vehicle roster spanning all 6 vehicle classes across OUT (9) & IN (9) loops
  const roster = [
    'sedan', 'taxi', 'suv', 'hatch', 'bus', 'van', 'sedan', 'suv', 'hatch',
    'taxi', 'bus', 'hatch', 'sedan', 'van', 'suv', 'sedan', 'bus', 'van'
  ];
  const counts = {};
  const idxMap = {};
  VEHICLE_KINDS.forEach((k) => { counts[k] = 0; idxMap[k] = 0; });
  roster.forEach((k) => { counts[k]++; });

  tfSt.specs = {
    sedan: buildSedanSpec(T, false),
    hatch: buildHatchSpec(T),
    suv: buildSuvSpec(T),
    taxi: buildSedanSpec(T, true),
    bus: buildBusSpec(T),
    van: buildVanSpec(T)
  };

  tfSt.carIms = {};
  for (const k of VEHICLE_KINDS) {
    const sp = tfSt.specs[k];
    const body = new T.InstancedMesh(sp.body, bMat, counts[k]);
    const trim = new T.InstancedMesh(sp.trim, vMat, counts[k]);
    body.name = `CITY_CARS_${k.toUpperCase()}_BODY`;
    trim.name = `CITY_CARS_${k.toUpperCase()}_TRIM`;
    body.frustumCulled = trim.frustumCulled = false;
    root.add(body, trim);
    tfSt.carIms[k] = { body, trim, total: counts[k] };
  }

  tfSt.wheelIm = new T.InstancedMesh(buildUnitWheelGeo(T), vMat, roster.length * 4);
  tfSt.wheelIm.name = 'CITY_CAR_WHEELS';
  tfSt.wheelIm.frustumCulled = false;

  tfSt.colBrakeOn = new T.Color(PALETTE.SIGNAL_RED);
  tfSt.colBrakeOff = new T.Color(PALETTE.RED_DK);
  tfSt.brakeIm = new T.InstancedMesh(boxGeo(T, 0.22, 0.12, 0.06, 0.005), new T.MeshBasicMaterial(), roster.length * 2);
  tfSt.brakeIm.name = 'CITY_CAR_BRAKES';
  tfSt.brakeIm.frustumCulled = false;
  root.add(tfSt.wheelIm, tfSt.brakeIm);

  tfSt.dummy = new T.Object3D();
  tfSt.maxVehicles = roster.length;
  tfSt.cars = roster.map((kind, i) => {
    const idx = idxMap[kind]++;
    const bodyCol = kind === 'taxi' ? PALETTE.YELLOW : (kind === 'bus' && i % 4 === 0 ? PALETTE.YELLOW_LT : cols[i % cols.length]);
    tfSt.carIms[kind].body.setColorAt(idx, cTmp.set(bodyCol));
    const loop = i % 2 === 0 ? 'OUT' : 'IN';
    const laneIdx = (i / 2) | 0;
    const s = (laneIdx / 9) * 4 + (loop === 'OUT' ? 0.42 : 0.68);
    const pose = ctCarPose(loop, s);
    return {
      kind, idx, carIdx: i, loop, s: s % 4,
      spd: 8.5, wait: false, braking: false, wheelRot: 0,
      joltT: 0, joltX: 0, joltZ: 0, joltYaw: 0, hitCool: 0,
      halfLen: tfSt.specs[kind].halfLen, x: pose.x, z: pose.z, tx: pose.tx, tz: pose.tz, yaw: pose.yaw
    };
  });
  Object.values(tfSt.carIms).forEach((p) => { if (p.body.instanceColor) p.body.instanceColor.needsUpdate = true; });
  setMaxVehicles(16);
  return tfSt.cars.length;
}

export function setMaxVehicles(n) {
  const cap = Math.max(4, Math.min(tfSt.cars.length || 18, n | 0));
  tfSt.maxVehicles = cap;
  const activeCounts = {};
  VEHICLE_KINDS.forEach((k) => { activeCounts[k] = 0; });
  for (let i = 0; i < cap; i++) {
    const c = tfSt.cars[i];
    if (c) activeCounts[c.kind]++;
  }
  for (const k of VEHICLE_KINDS) {
    const pair = tfSt.carIms[k];
    if (pair) pair.body.count = pair.trim.count = activeCounts[k];
  }
  if (tfSt.wheelIm) tfSt.wheelIm.count = cap * 4;
  if (tfSt.brakeIm) tfSt.brakeIm.count = cap * 2;
  return cap;
}

export function stepTraffic(dt, nsPhase, ewPhase) {
  if (!tfSt.cars.length || !tfSt.dummy) return;
  const d = Math.min(0.05, Math.max(0, dt || 0));
  const active = tfSt.cars.slice(0, tfSt.maxVehicles);
  const poses = active.map((c) => ctCarPose(c.loop, c.s));
  const dm = tfSt.dummy;

  const offSiteMachs = [];
  const machMap = typeof window !== 'undefined' ? window.EM?.machines : null;
  if (machMap) {
    for (const m of Object.values(machMap)) {
      const pos = m?.getRig?.()?.root?.position;
      if (pos && (Math.abs(pos.x) > 37 || Math.abs(pos.z) > 37)) {
        offSiteMachs.push(pos);
      }
    }
  }

  for (let i = 0; i < active.length; i++) {
    const c = active[i];
    const pose = poses[i];
    if (c.hitCool > 0) c.hitCool = Math.max(0, c.hitCool - d);
    if (c.joltT > 0) {
      c.joltT = Math.max(0, c.joltT - d);
      const decay = Math.exp(-2.8 * d);
      c.joltX *= decay;
      c.joltZ *= decay;
      c.joltYaw *= decay;
    }

    const ph = pose.axis === 'NS' ? nsPhase : (pose.axis === 'EW' ? ewPhase : 'green');
    const stopSig = ph !== 'green' && pose.distToStop > 0 && pose.distToStop < 5.4;

    let blocked = false;
    for (let j = 0; j < active.length; j++) {
      if (j === i) continue;
      const o = active[j];
      const op = poses[j];
      if (o.loop === c.loop) {
        let ds = o.s - c.s;
        if (ds < 0) ds += 4;
        const arcGap = (ds / 4) * pose.loopLen;
        if (arcGap < c.halfLen + o.halfLen + 3.4) { blocked = true; break; }
      } else {
        // Cross-loop / intersection forward-sector conflict check
        const dx = op.x - pose.x;
        const dz = op.z - pose.z;
        const fwd = dx * pose.tx + dz * pose.tz;
        const lat = Math.abs(-dx * pose.tz + dz * pose.tx);
        if (fwd > 0 && fwd < c.halfLen + o.halfLen + 2.4 && lat < 1.9) { blocked = true; break; }
      }
    }

    if (!blocked && offSiteMachs.length) {
      for (const mp of offSiteMachs) {
        const dx = mp.x - pose.x;
        const dz = mp.z - pose.z;
        const fwd = dx * pose.tx + dz * pose.tz;
        const lat = Math.abs(-dx * pose.tz + dz * pose.tx);
        if (fwd > 0 && fwd < c.halfLen + 8.0 && lat < 2.9) {
          blocked = true;
          break;
        }
      }
    }

    c.wait = stopSig || blocked || c.joltT > 0.7;
    const targetSpd = c.wait ? 0 : (pose.onCorner ? 6.4 : 8.8);
    const prevSpd = c.spd;
    c.spd += (targetSpd - c.spd) * Math.min(1, d * (c.wait ? 7.5 : 3));
    c.braking = c.wait || c.spd < prevSpd - 0.02;

    c.s = (c.s + (c.spd * d * 4) / pose.loopLen) % 4;
    const np = ctCarPose(c.loop, c.s);
    const drawX = np.x + (c.joltX || 0);
    const drawZ = np.z + (c.joltZ || 0);
    const drawYaw = np.yaw + (c.joltYaw || 0);
    c.x = drawX; c.z = drawZ; c.tx = np.tx; c.tz = np.tz; c.yaw = drawYaw;

    const sp = tfSt.specs[c.kind];
    const pair = tfSt.carIms[c.kind];
    if (pair && sp) {
      dm.rotation.order = 'XYZ';
      dm.position.set(drawX, 0.03, drawZ);
      dm.rotation.set(0, drawYaw, 0);
      dm.scale.set(1, 1, 1);
      dm.updateMatrix();
      pair.body.setMatrixAt(c.idx, dm.matrix);
      pair.trim.setMatrixAt(c.idx, dm.matrix);

      c.wheelRot -= (c.spd * d) / sp.wheelR;
      const cy = Math.cos(drawYaw);
      const sy = Math.sin(drawYaw);
      dm.rotation.order = 'YXZ';
      sp.wheelOffsets.forEach(([lx, ly, lz], wi) => {
        dm.position.set(drawX + lx * cy + lz * sy, 0.03 + ly, drawZ - lx * sy + lz * cy);
        dm.rotation.set(c.wheelRot, drawYaw, 0);
        dm.scale.set(1, sp.wheelR, sp.wheelR);
        dm.updateMatrix();
        tfSt.wheelIm.setMatrixAt(c.carIdx * 4 + wi, dm.matrix);
      });

      dm.rotation.order = 'XYZ';
      const hazardBlink = c.joltT > 0 && Math.floor(c.joltT * 8) % 2 === 0;
      const bCol = (c.braking || hazardBlink) ? tfSt.colBrakeOn : tfSt.colBrakeOff;
      sp.brakeOffsets.forEach(([lx, ly, lz], bi) => {
        dm.position.set(drawX + lx * cy + lz * sy, 0.03 + ly, drawZ - lx * sy + lz * cy);
        dm.rotation.set(0, drawYaw, 0);
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        tfSt.brakeIm.setMatrixAt(c.carIdx * 2 + bi, dm.matrix);
        tfSt.brakeIm.setColorAt(c.carIdx * 2 + bi, bCol);
      });
    }
  }

  Object.values(tfSt.carIms).forEach((p) => {
    p.body.instanceMatrix.needsUpdate = true;
    p.trim.instanceMatrix.needsUpdate = true;
  });
  tfSt.wheelIm.instanceMatrix.needsUpdate = true;
  tfSt.brakeIm.instanceMatrix.needsUpdate = true;
  if (tfSt.brakeIm.instanceColor) tfSt.brakeIm.instanceColor.needsUpdate = true;
}

export function checkMachineCollision(id, root, hull, vel) {
  if (!tfSt.cars.length || !root?.position) return null;
  const mx = root.position.x;
  const mz = root.position.z;
  if (Math.abs(mx) < 35 && Math.abs(mz) < 35) return null;
  const mr = Math.max(hull?.hx || 1.6, hull?.hz || 2.8) + 0.5;
  const active = tfSt.cars.slice(0, tfSt.maxVehicles);
  for (const c of active) {
    const cr = Math.max(1.1, c.halfLen * 0.72);
    const dx = c.x - mx;
    const dz = c.z - mz;
    const dist = Math.hypot(dx, dz);
    if (dist >= mr + cr) continue;
    const nx = dist > 0.01 ? dx / dist : -c.tz;
    const nz = dist > 0.01 ? dz / dist : c.tx;
    const push = Math.min(2.6, mr + cr - dist + 1.15);
    c.joltX = nx * push;
    c.joltZ = nz * push;
    c.joltYaw = (nx * c.tz - nz * c.tx >= 0 ? 1 : -1) * 0.48;
    c.joltT = 2.2;
    c.spd = 0;
    c.wait = true;
    c.braking = true;
    c.x += c.joltX * 0.5;
    c.z += c.joltZ * 0.5;
    const isPlayer = typeof window !== 'undefined' && window.EM?.machines?.[id]?.getState?.()?.ctrlMode === 'PLAYER';
    if (isPlayer && (c.hitCool || 0) <= 0) {
      c.hitCool = 3.5;
      window.EM?.audio?.playSfx?.('carAlarm');
      window.EM?.audio?.playSfx?.('propCrash');
      window.EM?.score?.recordPropDamage?.(15, '社会车辆', 'cityCar');
      window.EM?.core?.emit?.('prop:damaged', { id: `city_car_${c.carIdx}`, kind: 'cityCar', penalty: 15, labelZh: '社会车辆' });
    }
    return { hit: true, carIdx: c.carIdx, kind: c.kind, vel };
  }
  return null;
}

export function getCarPoses() {
  return tfSt.cars.slice(0, tfSt.maxVehicles).map((c) => ({
    kind: c.kind, loop: c.loop, s: c.s, x: c.x, z: c.z,
    halfLen: c.halfLen, spd: c.spd, wait: c.wait, braking: c.braking, wheelRot: c.wheelRot,
    joltT: c.joltT || 0
  }));
}

export function getTrafficStats() {
  const active = tfSt.cars.slice(0, tfSt.maxVehicles);
  const kinds = {};
  for (const c of active) kinds[c.kind] = (kinds[c.kind] || 0) + 1;
  return {
    cars: active.length,
    movingCars: active.filter((c) => c.spd > 0.6).length,
    waitingCars: active.filter((c) => c.wait).length,
    brakingCars: active.filter((c) => c.braking).length,
    roundedRadius: TRAFFIC_CFG.CORNER_R,
    kinds
  };
}
