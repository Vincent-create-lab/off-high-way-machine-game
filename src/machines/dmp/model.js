import { PALETTE } from '../../geo/palette.js';
import {
  extrudeBevel,
  cylGeo,
  hoseGeo,
  mergeGeos,
  makeMesh,
  addCyl,
  buildCabShell,
  buildDetailedWheel,
  decalPlane
} from '../../geo/builder.js';

const DMP_CFG = {
  SPAWN: [-14.5, 0, 13.5],
  YARD_WP: [-14.5, 13.5],
  WASTE_WP: [-25.5, 15.5],
  SAND_WP: [-10.5, 22.8],
  CITY_DEPOT: [53.5, 1.5],
  EXIT_CHAIN: [[34.5, 4.5], [41.5, 4.5], [53.5, 1.5]],
  RETURN_CHAIN: [[41.5, 4.5], [34.5, 4.5]],
  DUMP_WPS: [[3.0, 4.2], [11.5, 4.5], [-4.5, 4.5]],
  CAP_M3: 18.0,
  MAX_V: 5.4,
  ACCEL: 2.4,
  DECEL: 3.8,
  MAX_STEER: 0.46,
  WHEEL_R: 0.52,
  WB: 4.5,
  STAGE_ZH: {
    LOAD_SAND: '装车待料',
    HAUL_SAND: '重载运输',
    TIP_DUMP: '举斗卸料',
    RETURN_YARD: '空车返场',
    CITY_EXIT: '出东门补料',
    CITY_LOAD: '城东补给装料',
    CITY_RETURN: '重载返场'
  }
};

function makeDmpDecalMat(THREE, P) {
  if (typeof document === 'undefined') {
    return new THREE.MeshStandardMaterial({ color: P.YELLOW_LT, transparent: true, roughness: 0.72, metalness: 0.18 });
  }
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const c = cv.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'italic 900 32px sans-serif';
  c.lineWidth = 5;
  c.strokeStyle = P.INK_BROWN;
  c.fillStyle = P.UI_TEXT;
  c.strokeText('SITEBUILD', 112, 64);
  c.fillText('SITEBUILD', 112, 64);
  c.font = '900 28px sans-serif';
  c.strokeStyle = P.UI_INK;
  c.strokeText('HD-320 · 22m³', 376, 64);
  c.fillText('HD-320 · 22m³', 376, 64);
  c.save();
  c.beginPath();
  c.rect(0, 128, 512, 128);
  c.clip();
  c.fillStyle = P.YELLOW_LT;
  c.fillRect(0, 128, 512, 128);
  c.fillStyle = P.UI_INK;
  for (let x = -128; x < 640; x += 48) {
    c.beginPath();
    c.moveTo(x, 256);
    c.lineTo(x + 24, 256);
    c.lineTo(x + 152, 128);
    c.lineTo(x + 128, 128);
    c.fill();
  }
  c.restore();
  c.fillStyle = P.RUST;
  c.globalAlpha = 0.16;
  for (let i = 0; i < 42; i++) {
    c.fillRect(((i * 59 + 13) % 490) + 8, ((i * 41 + 7) % 235) + 8, 5 + (i % 9), 3 + (i % 5));
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.72,
    metalness: 0.18,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
}

function buildDmpChassisAndCab(THREE, root, mats, P) {
  const cab = buildCabShell(
    THREE,
    {
      namePrefix: 'DMP_CAB',
      w: 2.34,
      l: 1.82,
      skirtH: 0.74,
      cabH: 1.72,
      rakeFront: 0.22,
      rakeBack: 0.04,
      pillarR: 0.044,
      frontWipers: 2,
      steeringType: 'wheel',
      dualSeat: true,
      sideDropWindow: true,
      sunVisor: true
    },
    mats
  );
  cab.position.set(0, 1.08, -2.85);
  root.add(cab);

  const iron = [
    extrudeBevel(THREE, [[-3.75, 0.64], [3.45, 0.64], [3.45, 0.98], [-3.75, 0.98]], 0.24, 0.02, 'x').translate(-0.56, 0, 0),
    extrudeBevel(THREE, [[-3.75, 0.64], [3.45, 0.64], [3.45, 0.98], [-3.75, 0.98]], 0.24, 0.02, 'x').translate(0.56, 0, 0),
    extrudeBevel(THREE, [[-1.65, 0.98], [3.40, 0.98], [3.40, 1.12], [-1.65, 1.12]], 1.56, 0.018, 'x'),
    extrudeBevel(THREE, [[-3.95, 0.50], [-3.65, 0.50], [-3.65, 0.92], [-3.92, 0.88], [-3.98, 0.64]], 2.46, 0.028, 'x'),
    extrudeBevel(THREE, [[-0.86, 1.08], [0.86, 1.08], [0.86, 1.62], [-0.86, 1.62]], 0.06, 0.015, 'z').translate(0, 0, -3.78),
    // 4 heavy axles
    cylGeo(THREE, [-1.06, 0.52, -2.75], [1.06, 0.52, -2.75], 0.12, 10),
    cylGeo(THREE, [-1.06, 0.52, -1.45], [1.06, 0.52, -1.45], 0.12, 10),
    cylGeo(THREE, [-0.96, 0.52, 1.38], [0.96, 0.52, 1.38], 0.13, 10),
    cylGeo(THREE, [-0.96, 0.52, 2.66], [0.96, 0.52, 2.66], 0.13, 10),
    // Side hydraulic oil tank & diesel fuel tank
    extrudeBevel(THREE, [[-0.65, 0.60], [0.55, 0.60], [0.55, 0.96], [-0.65, 0.96]], 0.44, 0.02, 'x').translate(-1.02, 0, 0),
    extrudeBevel(THREE, [[-0.65, 0.60], [0.55, 0.60], [0.55, 0.96], [-0.65, 0.96]], 0.44, 0.02, 'x').translate(1.02, 0, 0),
    // Rear safety bar & mudguard arches
    extrudeBevel(THREE, [[3.38, 0.50], [3.58, 0.50], [3.58, 0.74], [3.38, 0.74]], 2.42, 0.02, 'x')
  ];
  for (const sx of [-1.14, 1.14]) {
    iron.push(extrudeBevel(THREE, [[0.82, 1.08], [1.24, 1.20], [2.82, 1.20], [3.22, 1.08], [3.22, 1.00], [2.78, 1.12], [1.28, 1.12], [0.82, 1.00]], 0.66, 0.015, 'x').translate(sx, 0, 0));
  }
  root.add(makeMesh(THREE, 'DMP_CHASSIS_IRON', mergeGeos(THREE, iron), mats.iron));

  const steel = [
    cylGeo(THREE, [-0.98, 0.46, -2.85], [-0.98, 1.08, -2.85], 0.032, 6),
    cylGeo(THREE, [0.98, 0.46, -2.85], [0.98, 1.08, -2.85], 0.032, 6),
    cylGeo(THREE, [-0.66, 1.08, -1.78], [-0.66, 3.08, -1.78], 0.07, 10),
    cylGeo(THREE, [-0.66, 3.08, -1.78], [-0.76, 3.34, -1.62], 0.058, 8)
  ];
  root.add(makeMesh(THREE, 'DMP_FRAME_STEEL', mergeGeos(THREE, steel), mats.steel));

  const bcn = makeMesh(THREE, 'DMP_BEACON', new THREE.CylinderGeometry(0.11, 0.13, 0.18, 10), new THREE.MeshBasicMaterial({ color: P.YELLOW_LT }), [0, 3.65, -2.90]);
  bcn.castShadow = false;
  const hd = makeMesh(
    THREE,
    'DMP_HEADLIGHTS',
    mergeGeos(THREE, [
      extrudeBevel(THREE, [[-0.09, 0.64], [0.09, 0.64], [0.09, 0.80], [-0.09, 0.80]], 0.18, 0.01, 'x').translate(-0.80, 0, -3.88),
      extrudeBevel(THREE, [[-0.09, 0.64], [0.09, 0.64], [0.09, 0.80], [-0.09, 0.80]], 0.18, 0.01, 'x').translate(0.80, 0, -3.88)
    ]),
    new THREE.MeshBasicMaterial({ color: P.SKY_LOW })
  );
  const tl = makeMesh(
    THREE,
    'DMP_TAILLIGHTS',
    mergeGeos(THREE, [
      extrudeBevel(THREE, [[-0.05, 0.56], [0.05, 0.56], [0.05, 0.70], [-0.05, 0.70]], 0.26, 0.01, 'x').translate(-0.92, 0, 3.58),
      extrudeBevel(THREE, [[-0.05, 0.56], [0.05, 0.56], [0.05, 0.70], [-0.05, 0.70]], 0.26, 0.01, 'x').translate(0.92, 0, 3.58)
    ]),
    new THREE.MeshBasicMaterial({ color: P.RUST_DK })
  );
  root.add(bcn, hd, tl);
}

function buildDmpWheels(THREE, root, mats) {
  // 2 front steering axles (4 instanced wheels with per-instance steer+spin) + 2 rear dual-tire tandem axles
  const frontSteerSlots = [
    [-1.08, DMP_CFG.WHEEL_R, -2.75],
    [1.08, DMP_CFG.WHEEL_R, -2.75],
    [-1.08, DMP_CFG.WHEEL_R, -1.45],
    [1.08, DMP_CFG.WHEEL_R, -1.45]
  ];
  const sampleFront = buildDetailedWheel(THREE, { name: 'DMP_WH_FRONT', radius: DMP_CFG.WHEEL_R, width: 0.35, lugs: 14, dual: false, rimMat: mats.steel }, mats);
  const fTireIm = new THREE.InstancedMesh(sampleFront.children[0].geometry, mats.iron, frontSteerSlots.length);
  const fRimIm = new THREE.InstancedMesh(sampleFront.children[1].geometry, mats.steel, frontSteerSlots.length);
  fTireIm.name = 'DMP_FRONT_TIRES';
  fRimIm.name = 'DMP_FRONT_RIMS';
  fTireIm.castShadow = fRimIm.castShadow = true;
  fTireIm.receiveShadow = fRimIm.receiveShadow = true;

  const sampleDual = buildDetailedWheel(THREE, { name: 'DMP_WH_REAR', radius: DMP_CFG.WHEEL_R, width: 0.30, lugs: 14, dual: true, dualGap: 0.07, rimMat: mats.steel }, mats);
  const rearSlots = [[-1.02, DMP_CFG.WHEEL_R, 1.38], [1.02, DMP_CFG.WHEEL_R, 1.38], [-1.02, DMP_CFG.WHEEL_R, 2.66], [1.02, DMP_CFG.WHEEL_R, 2.66]];
  const tireIm = new THREE.InstancedMesh(sampleDual.children[0].geometry, mats.iron, rearSlots.length);
  const rimIm = new THREE.InstancedMesh(sampleDual.children[1].geometry, mats.steel, rearSlots.length);
  tireIm.name = 'DMP_REAR_TIRES';
  rimIm.name = 'DMP_REAR_RIMS';
  tireIm.castShadow = rimIm.castShadow = true;
  tireIm.receiveShadow = rimIm.receiveShadow = true;
  const dm = new THREE.Object3D();
  frontSteerSlots.forEach((p, idx) => {
    dm.position.set(...p);
    dm.rotation.set(0, 0, 0, 'YXZ');
    dm.scale.set(1, 1, 1);
    dm.updateMatrix();
    fTireIm.setMatrixAt(idx, dm.matrix);
    fRimIm.setMatrixAt(idx, dm.matrix);
  });
  rearSlots.forEach((p, idx) => {
    dm.position.set(...p);
    dm.rotation.set(0, 0, 0);
    dm.scale.set(1, 1, 1);
    dm.updateMatrix();
    tireIm.setMatrixAt(idx, dm.matrix);
    rimIm.setMatrixAt(idx, dm.matrix);
  });
  fTireIm.instanceMatrix.needsUpdate = fRimIm.instanceMatrix.needsUpdate = true;
  tireIm.instanceMatrix.needsUpdate = rimIm.instanceMatrix.needsUpdate = true;
  root.add(fTireIm, fRimIm, tireIm, rimIm);

  return { frontSteerSlots, fTireIm, fRimIm, rearSlots, tireIm, rimIm };
}

function buildDmpBedChain(THREE, root, mats, P) {
  // Articulated chain: DMP_ROOT -> DMP_BOOM_PIVOT (rear hinge) -> DMP_STICK_PIVOT (dump bed + sand) -> DMP_BUCKET_PIVOT (swinging tailgate)
  const boomPivot = new THREE.Group();
  boomPivot.name = 'DMP_BOOM_PIVOT';
  boomPivot.position.set(0, 1.18, 2.95);
  root.add(boomPivot);

  const stickPivot = new THREE.Group();
  stickPivot.name = 'DMP_STICK_PIVOT';
  boomPivot.add(stickPivot);

  // Heavy U-shaped ribbed dump bed (centered along Z from -4.55 to +0.55 relative to rear hinge) + cab canopy rock shield
  const bedBody = [
    // Floor slab
    extrudeBevel(THREE, [[-4.55, 0.0], [0.55, 0.0], [0.55, 0.16], [-4.55, 0.16]], 2.54, 0.02, 'x'),
    // Left & right side walls
    extrudeBevel(THREE, [[-4.55, 0.14], [0.52, 0.14], [0.52, 1.44], [-4.55, 1.44]], 0.12, 0.02, 'x').translate(-1.21, 0, 0),
    extrudeBevel(THREE, [[-4.55, 0.14], [0.52, 0.14], [0.52, 1.44], [-4.55, 1.44]], 0.12, 0.02, 'x').translate(1.21, 0, 0),
    // Front bulkhead + angled rock canopy protecting the cab roof
    extrudeBevel(THREE, [[-4.55, 0.14], [-4.38, 0.14], [-4.38, 1.56], [-5.35, 1.98], [-5.35, 2.12], [-4.55, 1.78]], 2.54, 0.02, 'x')
  ];
  // External side reinforcing ribs (5 per side)
  for (let i = 0; i < 5; i++) {
    const rz = -4.0 + i * 1.05;
    for (const sx of [-1.28, 1.28]) {
      bedBody.push(extrudeBevel(THREE, [[rz - 0.07, 0.12], [rz + 0.07, 0.12], [rz + 0.07, 1.46], [rz - 0.07, 1.46]], 0.08, 0.012, 'x').translate(sx, 0, 0));
    }
  }
  const bedMesh = makeMesh(THREE, 'DMP_DUMP_BED', mergeGeos(THREE, bedBody), mats.body);
  stickPivot.add(bedMesh);

  // Golden sand load mound inside dump bed (scales vertically with loadM3)
  const sandGeo = extrudeBevel(THREE, [[-4.25, 0.18], [0.30, 0.18], [0.05, 1.42], [-2.10, 1.66], [-4.05, 1.38]], 2.18, 0.04, 'x');
  const sandMat = new THREE.MeshToonMaterial({ color: P.YELLOW_LT, gradientMap: mats.body.gradientMap });
  const load = makeMesh(THREE, 'DMP_SAND_LOAD', sandGeo, sandMat);
  stickPivot.add(load);

  // Top-hinged rear tailgate
  const bucketPivot = new THREE.Group();
  bucketPivot.name = 'DMP_BUCKET_PIVOT';
  bucketPivot.position.set(0, 1.42, 0.50);
  stickPivot.add(bucketPivot);

  const gateGeo = mergeGeos(THREE, [
    extrudeBevel(THREE, [[-0.08, -1.26], [0.08, -1.26], [0.08, 0.02], [-0.08, 0.02]], 2.34, 0.015, 'x'),
    extrudeBevel(THREE, [[-0.12, -0.78], [0.12, -0.78], [0.12, -0.64], [-0.12, -0.64]], 2.36, 0.01, 'x')
  ]);
  bucketPivot.add(makeMesh(THREE, 'DMP_TAILGATE', gateGeo, mats.bodyDk));

  // >= 3 hydraulic hoist cylinders (telescopic front hoist + twin stabilizer cylinders) + >= 2 hoses
  const cylHoistBase = addCyl(THREE, root, 'DMP_CYL_HOIST_BASE', [0, 1.05, -1.55], [0, 2.25, -1.55], 0.12, mats.iron, mats.steel);
  root.add(
    makeMesh(
      THREE,
      'DMP_CYL_TWIN_BARRELS',
      mergeGeos(THREE, [
        cylGeo(THREE, [-0.32, 1.12, -0.45], [-0.32, 1.31, -0.33], 0.06, 8),
        cylGeo(THREE, [0.32, 1.12, -0.45], [0.32, 1.31, -0.33], 0.06, 8)
      ]),
      mats.iron
    ),
    makeMesh(
      THREE,
      'DMP_CYL_TWIN_RODS',
      mergeGeos(THREE, [
        cylGeo(THREE, [-0.32, 1.26, -0.36], [-0.32, 1.45, -0.25], 0.032, 8),
        cylGeo(THREE, [0.32, 1.26, -0.45 + 0.09], [0.32, 1.45, -0.25], 0.032, 8)
      ]),
      mats.steel
    )
  );

  const hoses = mergeGeos(THREE, [
    hoseGeo(THREE, [[-0.56, 1.08, -1.45], [-0.72, 1.35, -1.55], [-0.12, 1.38, -1.55]], 0.032, 14, 6),
    hoseGeo(THREE, [[0.56, 1.08, -1.45], [0.72, 1.35, -1.55], [0.12, 1.38, -1.55]], 0.032, 14, 6)
  ]);
  root.add(makeMesh(THREE, 'DMP_HOSES', hoses, mats.iron));

  const dMat = makeDmpDecalMat(THREE, P);
  const dec = new THREE.Mesh(
    mergeGeos(THREE, [
      decalPlane(THREE, 2.15, 0.42, [0.02, 0.5, 0.98, 1], [-1.33, 0.82, -1.85], -Math.PI * 0.5),
      decalPlane(THREE, 2.15, 0.42, [0.02, 0.5, 0.98, 1], [1.33, 0.82, -1.85], Math.PI * 0.5),
      decalPlane(THREE, 1.65, 0.36, [0.02, 0.02, 0.98, 0.48], [0, -0.42, 0.10], 0)
    ]),
    dMat
  );
  dec.name = 'DMP_DECALS';
  dec.castShadow = dec.receiveShadow = false;
  stickPivot.add(dec);

  return { boomPivot, stickPivot, bucketPivot, cylHoistBase, load };
}

export function buildDmpRig(THREE, mats) {
  const P = (typeof window !== 'undefined' && window.EM?.look?.PALETTE) || PALETTE;
  const root = new THREE.Group();
  root.name = 'DMP_ROOT';
  buildDmpChassisAndCab(THREE, root, mats, P);
  const wh = buildDmpWheels(THREE, root, mats);
  const chain = buildDmpBedChain(THREE, root, mats, P);
  return { root, ...wh, ...chain };
}

export function buildDmpModule() {
  const dmpSt = {
    rig: null,
    ctrlMode: 'AI',
    stage: 'LOAD_SAND',
    stageT: 0,
    dumpIdx: 0,
    v: 0,
    steer: 0,
    wheelRot: 0,
    bedAngle: 0,
    loadM3: 12.0,
    dumpedTotal: 0,
    tipRisk: 0,
    dumpPulseT: 0,
    aiPath: null,
    aiWpIdx: 0,
    chainIdx: 0,
    haulKind: 'waste',
    keys: {}
  };

  const normAngle = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

  function groundDmp(rig) {
    const r = rig.root;
    const gy = window.EM?.phys?.groundY;
    if (!gy) return;
    const cy = Math.cos(r.rotation.y);
    const sy = Math.sin(r.rotation.y);
    const hy = [
      gy(r.position.x - 1.05 * cy - 2.75 * sy, r.position.z + 1.05 * sy - 2.75 * cy),
      gy(r.position.x + 1.05 * cy - 2.75 * sy, r.position.z - 1.05 * sy - 2.75 * cy),
      gy(r.position.x - 1.05 * cy + 2.66 * sy, r.position.z + 1.05 * sy + 2.66 * cy),
      gy(r.position.x + 1.05 * cy + 2.66 * sy, r.position.z - 1.05 * sy + 2.66 * cy)
    ];
    r.position.y = Math.max(gy(r.position.x, r.position.z), ...hy);
  }

  function stepDrive(dt, thr, str) {
    const r = dmpSt.rig.root;
    dmpSt.steer += (str * DMP_CFG.MAX_STEER - dmpSt.steer) * Math.min(1, 6 * dt);
    const tgt = thr * DMP_CFG.MAX_V;
    const rate = thr ? (tgt * dmpSt.v < 0 ? DMP_CFG.DECEL : DMP_CFG.ACCEL) : DMP_CFG.DECEL;
    dmpSt.v += Math.sign(tgt - dmpSt.v) * Math.min(Math.abs(tgt - dmpSt.v), rate * dt);
    if (Math.abs(dmpSt.v) > 0.01) {
      r.rotation.y += (dmpSt.v / DMP_CFG.WB) * Math.tan(dmpSt.steer) * dt;
      r.position.x -= Math.sin(r.rotation.y) * dmpSt.v * dt;
      r.position.z -= Math.cos(r.rotation.y) * dmpSt.v * dt;
      dmpSt.wheelRot -= (dmpSt.v * dt) / DMP_CFG.WHEEL_R;
    }
  }

  function driveTo(dt, tx, tz, arrR = 2.0) {
    const r = dmpSt.rig.root;
    const dx = tx - r.position.x;
    const dz = tz - r.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= arrR) return true;
    const err = normAngle(Math.atan2(-dx, -dz) - r.rotation.y);
    const fwd = Math.abs(err) <= 1.8;
    let thr = fwd ? Math.min(0.85, Math.max(0.35, dist * 0.14)) : -0.45;
    let str = Math.max(-1, Math.min(1, (fwd ? err : -normAngle(err + Math.PI)) * 1.4));
    const safe = window.EM?.ai?.steerSafe?.('dmp', tx, tz, thr, str);
    if (safe) { thr = safe.thr; str = safe.str; }
    stepDrive(dt, thr, str);
    return false;
  }

  function depositSand(dt, amount) {
    const r = dmpSt.rig.root;
    const rx = r.position.x + Math.sin(r.rotation.y) * 3.6;
    const rz = r.position.z + Math.cos(r.rotation.y) * 3.6;
    window.EM?.world?.deposit?.(rx, rz, 1.45, amount * 0.35);
    dmpSt.dumpPulseT += dt;
    if (dmpSt.dumpPulseT >= 0.12) {
      dmpSt.dumpPulseT = 0;
      const gy = window.EM?.phys?.groundY?.(rx, rz) ?? 0;
      window.EM?.phys?.spawnFX?.(
        rx,
        gy + 1.0,
        rz,
        (Math.random() - 0.5) * 1.4,
        1.1,
        (Math.random() - 0.5) * 1.4,
        1.0,
        1.45,
        9.8,
        'YELLOW_LT'
      );
    }
  }

  function isImmobileDuringWork() {
    return dmpSt.stage === 'TIP_DUMP';
  }

  function drivePath(dt, tx, tz, arrR = 2.0, pathOpts = null) {
    const r = dmpSt.rig.root;
    const dist = Math.hypot(tx - r.position.x, tz - r.position.z);
    if (dist <= arrR) {
      dmpSt.aiPath = null;
      return true;
    }
    if (dist > 9.5 && window.EM?.ai?.findPath) {
      if (!dmpSt.aiPath || Math.hypot(dmpSt.aiPath[dmpSt.aiPath.length - 1].x - tx, dmpSt.aiPath[dmpSt.aiPath.length - 1].z - tz) > 2.5) {
        dmpSt.aiPath = window.EM.ai.findPath(r.position.x, r.position.z, tx, tz, pathOpts);
        dmpSt.aiWpIdx = dmpSt.aiPath.length > 1 ? 1 : 0;
      }
      const wp = dmpSt.aiPath[Math.min(dmpSt.aiWpIdx, dmpSt.aiPath.length - 1)];
      if (wp && Math.hypot(wp.x - r.position.x, wp.z - r.position.z) <= 2.4 && dmpSt.aiWpIdx < dmpSt.aiPath.length - 1) {
        dmpSt.aiWpIdx++;
      }
      const cur = dmpSt.aiPath[Math.min(dmpSt.aiWpIdx, dmpSt.aiPath.length - 1)];
      if (cur) {
        driveTo(dt, cur.x, cur.z, 1.4);
        return false;
      }
    }
    dmpSt.aiPath = null;
    return driveTo(dt, tx, tz, arrR);
  }

  function receiveLoad(vol) {
    const add = Math.max(0, Math.min(Number(vol) || 0, DMP_CFG.CAP_M3 - dmpSt.loadM3));
    if (add <= 0) return 0;
    dmpSt.loadM3 = +(dmpSt.loadM3 + add).toFixed(2);
    const r = dmpSt.rig?.root;
    if (r) {
      const gy = window.EM?.phys?.groundY?.(r.position.x, r.position.z) ?? 0;
      window.EM?.phys?.spawnFX?.(r.position.x, gy + 2.1, r.position.z, (Math.random() - 0.5) * 0.8, 0.9, (Math.random() - 0.5) * 0.8, 0.9, 1.1, 9.8, 'DIRT_DRY');
    }
    return add;
  }

  function stepDmpAI(dt) {
    dmpSt.stageT += dt;
    const r = dmpSt.rig.root;
    const phaseIdx = window.EM?.ai?.getPhase?.()?.idx || 0;
    const isWasteMode = phaseIdx <= 2;
    const intent = window.EM?.ai?.getIntent?.('dmp');
    if (intent) {
      window.EM?.workflow?.registerDumpTruckAtBay?.(false);
      dmpSt.bedAngle = Math.max(0, dmpSt.bedAngle - 0.7 * dt);
      if (driveTo(dt, intent.tx, intent.tz, intent.arrivalR || 1.6)) {
        stepDrive(dt, 0, 0);
        if ((intent.mode === 'parade' || intent.mode === 'garage') && Number.isFinite(intent.yaw)) {
          const dy = normAngle(intent.yaw - r.rotation.y);
          r.rotation.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.8 * dt);
          if (intent.mode === 'garage') dmpSt.stage = 'GARAGE_STANDBY';
        }
        window.EM?.ai?.notifyArrived?.('dmp');
      }
      return;
    }
    if (dmpSt.stage === 'GARAGE_STANDBY') {
      dmpSt.stage = 'LOAD_SAND';
      dmpSt.stageT = 0;
    }
    if (dmpSt.stage === 'LOAD_SAND') {
      dmpSt.bedAngle = Math.max(0, dmpSt.bedAngle - 0.7 * dt);
      dmpSt.haulKind = isWasteMode ? 'waste' : 'sand';
      const loadWp = isWasteMode ? DMP_CFG.YARD_WP : DMP_CFG.SAND_WP;
      if (drivePath(dt, loadWp[0], loadWp[1], 2.4)) {
        stepDrive(dt, 0, 0);
        if (isWasteMode) {
          window.EM?.workflow?.registerDumpTruckAtBay?.(true, r.position.x, r.position.z);
          const buf = window.EM?.workflow?.claimDumpBuffer?.(6.0 * dt) || 0;
          const trickle = dmpSt.stageT > 3.0 ? 2.2 * dt : 0.4 * dt;
          dmpSt.loadM3 = Math.min(DMP_CFG.CAP_M3, dmpSt.loadM3 + buf + trickle);
        } else {
          window.EM?.workflow?.registerDumpTruckAtBay?.(false);
          dmpSt.loadM3 = Math.min(DMP_CFG.CAP_M3, dmpSt.loadM3 + 5.8 * dt);
        }
        if (dmpSt.loadM3 >= 14.0 || dmpSt.stageT >= 8.0) {
          window.EM?.workflow?.registerDumpTruckAtBay?.(false);
          dmpSt.loadM3 = Math.max(dmpSt.loadM3, 12.0);
          dmpSt.aiPath = null;
          dmpSt.stage = 'HAUL_SAND';
          dmpSt.stageT = 0;
        }
      }
    } else if (dmpSt.stage === 'HAUL_SAND') {
      window.EM?.workflow?.registerDumpTruckAtBay?.(false);
      dmpSt.bedAngle = Math.max(0, dmpSt.bedAngle - 0.7 * dt);
      const wp = dmpSt.haulKind === 'waste'
        ? DMP_CFG.WASTE_WP
        : DMP_CFG.DUMP_WPS[dmpSt.dumpIdx % DMP_CFG.DUMP_WPS.length];
      if (drivePath(dt, wp[0], wp[1], 2.4)) {
        stepDrive(dt, 0, 0);
        dmpSt.aiPath = null;
        dmpSt.stage = 'TIP_DUMP';
        dmpSt.stageT = 0;
      }
    } else if (dmpSt.stage === 'TIP_DUMP') {
      stepDrive(dt, 0, 0);
      dmpSt.bedAngle = Math.min(0.76, dmpSt.bedAngle + 0.55 * dt);
      if (dmpSt.bedAngle > 0.35 && dmpSt.loadM3 > 0.1) {
        const give = Math.min(dmpSt.loadM3, 5.2 * dt);
        dmpSt.loadM3 -= give;
        dmpSt.dumpedTotal += give;
        depositSand(dt, give);
      }
      if (dmpSt.loadM3 <= 0.1 || dmpSt.stageT >= 4.2) {
        const rx = r.position.x + Math.sin(r.rotation.y) * 3.6;
        const rz = r.position.z + Math.cos(r.rotation.y) * 3.6;
        if (dmpSt.haulKind === 'waste') {
          window.EM?.workflow?.addWaste?.(4.5, 'dmp', rx, rz);
        } else {
          window.EM?.workflow?.deliverSand?.(4.5, rx, rz);
        }
        dmpSt.dumpIdx++;
        dmpSt.aiPath = null;
        if (!isWasteMode && phaseIdx >= 3 && phaseIdx <= 6 && dmpSt.dumpIdx % 2 === 1) {
          dmpSt.chainIdx = 0;
          dmpSt.stage = 'CITY_EXIT';
        } else {
          dmpSt.stage = 'RETURN_YARD';
        }
        dmpSt.stageT = 0;
      }
    } else if (dmpSt.stage === 'CITY_EXIT') {
      dmpSt.bedAngle = Math.max(0, dmpSt.bedAngle - 0.7 * dt);
      const wp = DMP_CFG.EXIT_CHAIN[Math.min(dmpSt.chainIdx, DMP_CFG.EXIT_CHAIN.length - 1)];
      const opts = dmpSt.chainIdx === 0 ? { allowEastGate: true, machineId: 'dmp' } : null;
      if (drivePath(dt, wp[0], wp[1], 2.4, opts) || dmpSt.stageT > 10) {
        dmpSt.stageT = 0;
        dmpSt.aiPath = null;
        if (dmpSt.chainIdx < DMP_CFG.EXIT_CHAIN.length - 1) dmpSt.chainIdx++;
        else dmpSt.stage = 'CITY_LOAD';
      }
    } else if (dmpSt.stage === 'CITY_LOAD') {
      stepDrive(dt, 0, 0);
      dmpSt.bedAngle = Math.max(0, dmpSt.bedAngle - 0.7 * dt);
      dmpSt.haulKind = 'sand';
      dmpSt.loadM3 = Math.min(DMP_CFG.CAP_M3, dmpSt.loadM3 + 8.0 * dt);
      if (dmpSt.stageT >= 1.8) {
        dmpSt.loadM3 = DMP_CFG.CAP_M3;
        window.EM?.workflow?.recordCitySupply?.('sand', 8.0);
        dmpSt.chainIdx = 0;
        dmpSt.aiPath = null;
        dmpSt.stage = 'CITY_RETURN';
        dmpSt.stageT = 0;
      }
    } else if (dmpSt.stage === 'CITY_RETURN') {
      dmpSt.bedAngle = Math.max(0, dmpSt.bedAngle - 0.7 * dt);
      const wp = DMP_CFG.RETURN_CHAIN[Math.min(dmpSt.chainIdx, DMP_CFG.RETURN_CHAIN.length - 1)];
      if (drivePath(dt, wp[0], wp[1], 2.4, { allowEastGate: true, machineId: 'dmp' }) || dmpSt.stageT > 9) {
        dmpSt.stageT = 0;
        dmpSt.aiPath = null;
        if (dmpSt.chainIdx < DMP_CFG.RETURN_CHAIN.length - 1) dmpSt.chainIdx++;
        else dmpSt.stage = 'HAUL_SAND';
      }
    } else {
      dmpSt.bedAngle = Math.max(0, dmpSt.bedAngle - 0.7 * dt);
      const retWp = isWasteMode ? DMP_CFG.YARD_WP : DMP_CFG.SAND_WP;
      if (drivePath(dt, retWp[0], retWp[1], 2.4)) {
        dmpSt.aiPath = null;
        dmpSt.stage = 'LOAD_SAND';
        dmpSt.stageT = 0;
      }
    }
  }

  function stepDmpPlayer(dt, keys) {
    stepDrive(dt, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0));
    const liftDir = (keys.KeyR ? 1 : 0) - (keys.KeyF ? 1 : 0);
    if (liftDir !== 0) {
      dmpSt.bedAngle = Math.max(0, Math.min(0.82, dmpSt.bedAngle + liftDir * 0.65 * dt));
    }
    const r = dmpSt.rig.root;
    const atCitySupply = Math.hypot(r.position.x - DMP_CFG.CITY_DEPOT[0], r.position.z - DMP_CFG.CITY_DEPOT[1]) < 7.5;
    if (keys.Space && atCitySupply) {
      dmpSt.haulKind = 'sand';
      dmpSt.loadM3 = DMP_CFG.CAP_M3;
      window.EM?.workflow?.recordCitySupply?.('sand', 8.0);
      window.EM?.audio?.playSfx?.('dump');
      window.EM?.core?.emit?.('player:process', { kind: 'dmp-city', machine: 'dmp', work: 24 });
      window.EM?.toast?.('✅ 已在城市建材补给站装满砂石骨料！', 2400);
      keys.Space = false;
      return;
    }
    if (keys.Space) {
      if (dmpSt.bedAngle < 0.45) dmpSt.bedAngle = Math.min(0.72, dmpSt.bedAngle + 0.9 * dt);
      if (dmpSt.bedAngle >= 0.32 && dmpSt.loadM3 > 0.1) {
        const give = Math.min(dmpSt.loadM3, 6.2 * dt);
        dmpSt.loadM3 -= give;
        dmpSt.dumpedTotal += give;
        depositSand(dt, give);
        if (dmpSt.loadM3 <= 0.1) {
          dmpSt.loadM3 = DMP_CFG.CAP_M3;
          window.EM?.audio?.playSfx?.('dump');
          window.EM?.core?.emit?.('player:process', { kind: 'dmp-dump', machine: 'dmp', work: 20 });
        }
      }
    }
    dmpSt.tipRisk = +(dmpSt.bedAngle > 0.35 && Math.abs(dmpSt.v) > 1.8 ? Math.min(100, (dmpSt.bedAngle * 75 + Math.abs(dmpSt.v) * 14)) : 0).toFixed(1);
  }

  let THREE = null;
  function dmpUpdate(dt, keys = dmpSt.keys) {
    if (!dmpSt.rig) return;
    const hs = window.EM?.phys?.getHealthState?.('dmp');
    if (hs?.stopped) {
      dmpSt.v = 0;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    if (dmpSt.ctrlMode === 'PLAYER' && keys.Escape) dmpSt.ctrlMode = 'AI';
    if (dmpSt.ctrlMode === 'AI') stepDmpAI(dtEff);
    else stepDmpPlayer(dtEff, keys);

    const rig = dmpSt.rig;
    if (THREE) {
      const dm = new THREE.Object3D();
      rig.frontSteerSlots.forEach((p, idx) => {
        dm.position.set(...p);
        dm.rotation.set(dmpSt.wheelRot, dmpSt.steer * (idx < 2 ? 1.0 : 0.62), 0, 'YXZ');
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        rig.fTireIm.setMatrixAt(idx, dm.matrix);
        rig.fRimIm.setMatrixAt(idx, dm.matrix);
      });
      rig.rearSlots.forEach((p, idx) => {
        dm.position.set(...p);
        dm.rotation.set(dmpSt.wheelRot, 0, 0);
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        rig.tireIm.setMatrixAt(idx, dm.matrix);
        rig.rimIm.setMatrixAt(idx, dm.matrix);
      });
      rig.fTireIm.instanceMatrix.needsUpdate = rig.fRimIm.instanceMatrix.needsUpdate = true;
      rig.tireIm.instanceMatrix.needsUpdate = rig.rimIm.instanceMatrix.needsUpdate = true;
    }

    rig.boomPivot.rotation.x = dmpSt.bedAngle;
    rig.bucketPivot.rotation.x = -dmpSt.bedAngle * 0.72;
    if (rig.cylHoistBase) {
      rig.cylHoistBase.scale.y = 1 + dmpSt.bedAngle * 1.45;
    }
    const loadRatio = dmpSt.loadM3 / DMP_CFG.CAP_M3;
    rig.load.visible = loadRatio > 0.04;
    rig.load.scale.set(1, Math.max(0.15, loadRatio), 1);
    rig.load.material?.color?.set?.(dmpSt.haulKind === 'waste' ? PALETTE.DIRT_WET : PALETTE.YELLOW_LT);
    groundDmp(rig);

    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (hm) {
      hm.dataset.dmpState = JSON.stringify({
        stage: dmpSt.stage,
        loadM3: +dmpSt.loadM3.toFixed(2),
        bedDeg: Math.round((dmpSt.bedAngle * 180) / Math.PI),
        tipRisk: dmpSt.tipRisk
      });
    }
  }

  function getDmpGeoStats() {
    if (!dmpSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    dmpSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('DMP_')) nodes++;
      if (o.isMesh && o.geometry) {
        calls++;
        tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0) / 3) * (o.isInstancedMesh ? o.count : 1);
      }
    });
    return { nodes, boxParts: 0, boxRatio: 0, calls, tris: Math.round(tris) };
  }

  return {
    create(T, mats) {
      THREE = T;
      dmpSt.rig = buildDmpRig(T, mats);
      dmpSt.rig.root.position.set(...DMP_CFG.SPAWN);
      dmpSt.rig.root.rotation.y = Math.PI * 0.15;
      const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (hm) hm.dataset.dmpGeo = JSON.stringify(getDmpGeoStats());
      return dmpSt.rig.root;
    },
    update: dmpUpdate,
    getRig: () => dmpSt.rig,
    toggleControl(m) {
      dmpSt.ctrlMode = m || (dmpSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    },
    isImmobileDuringWork,
    onWallHit(nx, nz) {
      const r = dmpSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * dmpSt.v * nx + -Math.cos(r.rotation.y) * dmpSt.v * nz < -0.02) dmpSt.v = 0;
    },
    getSpeed: () => dmpSt.v,
    setSpeed(v) { dmpSt.v = Number(v) || 0; },
    receiveLoad,
    isOnShuttle: () => (window.EM?.ai?.getPhase?.()?.idx || 0) < 7,
    getGeoStats: getDmpGeoStats,
    getState() {
      return {
        ctrlMode: dmpSt.ctrlMode,
        stage: dmpSt.stage,
        loadM3: +dmpSt.loadM3.toFixed(2),
        bedAngle: +dmpSt.bedAngle.toFixed(3),
        bedDeg: Math.round((dmpSt.bedAngle * 180) / Math.PI),
        dumpedTotal: +dmpSt.dumpedTotal.toFixed(2),
        tipRisk: dmpSt.tipRisk,
        immobileDuringWork: isImmobileDuringWork()
      };
    },
    getDebug() {
      return { v: dmpSt.v, steer: dmpSt.steer, wheelRot: dmpSt.wheelRot, bedAngle: dmpSt.bedAngle, loadM3: dmpSt.loadM3 };
    }
  };
}
