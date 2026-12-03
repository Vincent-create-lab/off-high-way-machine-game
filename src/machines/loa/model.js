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

const LOA_CFG = {
  CAP: 3.0,
  MAX_V: 4.2,
  ACCEL: 2.6,
  DECEL: 3.8,
  MAX_STEER: 0.62,
  WHEEL_R: 0.74,
  WB: 3.1,
  DUMP_POS: [-16.5, 16.5],
  SPAWN: [-12.0, 0, 15.0],
  YAW0: -1.2,
  CTRL_KEYS: ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyR', 'KeyF', 'KeyT', 'KeyG', 'Space'],
  STAGE_ZH: { SEEK_PILE: '寻堆', APPROACH: '趋近', SCOOP: '铲装', HAUL: '转运', DUMP: '卸料', BACKOUT: '退车' }
};

function makeLoaDecalMat(THREE, P) {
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
  c.strokeText('LW-500 · 5t', 376, 64);
  c.fillText('LW-500 · 5t', 376, 64);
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
  c.globalAlpha = 0.15;
  for (let i = 0; i < 40; i++) {
    c.fillRect(((i * 67 + 19) % 490) + 8, ((i * 41 + 11) % 235) + 8, 5 + (i % 9), 3 + (i % 5));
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

function buildLoaRear(THREE, root, mats, dMat, P, wheels) {
  // 6-pillar panoramic cab with visible interior seat, steering wheel & dashboard
  const cab = buildCabShell(
    THREE,
    {
      namePrefix: 'LOA_CAB',
      w: 1.44,
      l: 1.26,
      skirtH: 0.48,
      cabH: 1.78,
      rakeFront: 0.16,
      rakeBack: 0.06,
      pillarR: 0.038,
      frontWipers: 1,
      steeringType: 'wheel',
      dualSeat: false,
      sunVisor: true
    },
    mats
  );
  cab.position.set(0, 1.12, 0.48);
  root.add(cab);

  const iron = [
    extrudeBevel(THREE, [[0.08, 0.56], [2.46, 0.56], [2.60, 0.88], [2.42, 1.10], [0.05, 1.06]], 1.48, 0.03, 'x'),
    // Heavy rear counterweight bumper
    extrudeBevel(THREE, [[2.38, 0.64], [2.88, 0.64], [2.94, 1.12], [2.42, 1.24]], 1.92, 0.035, 'x'),
    cylGeo(THREE, [-1.04, 0.74, 1.55], [1.04, 0.74, 1.55], 0.16, 10),
    // Muffler + curved exhaust stack + mushroom-cap air pre-cleaner
    cylGeo(THREE, [0.46, 1.88, 1.98], [0.46, 2.38, 2.02], 0.11, 10),
    hoseGeo(THREE, [[0.46, 2.35, 2.02], [0.48, 2.75, 2.06], [0.56, 2.88, 2.18]], 0.048),
    cylGeo(THREE, [-0.42, 1.90, 1.62], [-0.42, 2.26, 1.62], 0.055, 8),
    cylGeo(THREE, [-0.42, 2.26, 1.62], [-0.42, 2.38, 1.62], 0.145, 12)
  ];
  // Side cooling louvers + boarding slant ladders + ROPS roof light bar + mirrors + rear fenders
  for (const sx of [-1, 1]) {
    for (let lv = 0; lv < 4; lv++) {
      iron.push(extrudeBevel(THREE, [[1.32, 1.32 + lv * 0.12], [2.22, 1.32 + lv * 0.12], [2.22, 1.37 + lv * 0.12], [1.32, 1.37 + lv * 0.12]], 0.06, 0.008, 'x').translate(sx * 0.86, 0, 0));
    }
    iron.push(
      // Wide arched rear mudguards
      extrudeBevel(
        THREE,
        [[0.82, 1.08], [1.08, 1.58], [2.04, 1.58], [2.32, 1.08], [2.20, 1.02], [1.96, 1.48], [1.14, 1.48], [0.92, 1.02]],
        0.54,
        0.015,
        'x'
      ).translate(sx * 1.04, 0, 0),
      // Boarding diagonal ladder rails & rungs
      cylGeo(THREE, [sx * 0.86, 0.56, 0.58], [sx * 0.82, 1.14, 0.68], 0.025, 6),
      cylGeo(THREE, [sx * 0.86, 0.56, 0.88], [sx * 0.82, 1.14, 0.98], 0.025, 6),
      cylGeo(THREE, [sx * 0.85, 0.72, 0.60], [sx * 0.85, 0.72, 0.90], 0.02, 6),
      cylGeo(THREE, [sx * 0.84, 0.92, 0.64], [sx * 0.84, 0.92, 0.94], 0.02, 6),
      // Engine deck safety railings & cab mirrors
      cylGeo(THREE, [sx * 0.86, 1.92, 1.3], [sx * 0.86, 1.92, 2.64], 0.028, 8),
      cylGeo(THREE, [sx * 0.86, 1.10, 1.3], [sx * 0.86, 1.92, 1.3], 0.024, 6),
      cylGeo(THREE, [sx * 0.86, 1.10, 2.64], [sx * 0.86, 1.92, 2.64], 0.024, 6),
      cylGeo(THREE, [sx * 0.74, 2.52, -0.02], [sx * 0.98, 2.56, -0.18], 0.018, 6),
      extrudeBevel(THREE, [[-0.06, -0.13], [0.06, -0.13], [0.06, 0.13], [-0.06, 0.13]], 0.04, 0.008, 'z').translate(sx * 0.99, 2.52, -0.19)
    );
  }
  const headLenses = [];
  const tailLenses = [];
  for (const [x, y, z0, z1, isTail] of [
    [-0.60, 2.94, -0.02, -0.10, false],
    [0.60, 2.94, -0.02, -0.10, false],
    [-0.64, 1.60, 2.70, 2.78, true],
    [0.64, 1.60, 2.70, 2.78, true]
  ]) {
    iron.push(cylGeo(THREE, [x, y, z0], [x, y, z1], 0.06, 8));
    (isTail ? tailLenses : headLenses).push(cylGeo(THREE, [x, y, z1], [x, y, z1 + Math.sign(z1 - z0) * 0.012], 0.05, 8));
  }
  root.add(makeMesh(THREE, 'LOA_REAR_IRON', mergeGeos(THREE, iron), mats.iron));
  // Stepped sloped rear engine hood
  const hood = mergeGeos(THREE, [
    extrudeBevel(THREE, [[1.08, 1.08], [2.56, 1.08], [2.72, 1.56], [2.42, 1.94], [1.14, 1.92], [1.04, 1.52]], 1.68, 0.035, 'x'),
    extrudeBevel(THREE, [[1.18, 1.90], [2.15, 1.90], [2.04, 2.08], [1.22, 2.08]], 1.24, 0.025, 'x')
  ]);
  root.add(makeMesh(THREE, 'LOA_HOOD', hood, mats.body));
  root.add(makeMesh(THREE, 'LOA_WORK_LIGHTS', mergeGeos(THREE, headLenses), new THREE.MeshBasicMaterial({ color: P.SKY_LOW })));
  root.add(makeMesh(THREE, 'LOA_TAILLIGHTS', mergeGeos(THREE, tailLenses), new THREE.MeshBasicMaterial({ color: P.RUST_DK })));
  root.add(
    makeMesh(
      THREE,
      'LOA_BEACON',
      cylGeo(THREE, [0, 2.90, 0.55], [0, 3.06, 0.55], 0.075, 10),
      new THREE.MeshToonMaterial({ color: P.UI_WARN, gradientMap: mats.body.gradientMap })
    )
  );
  const pi2 = Math.PI * 0.5;
  const dr = makeMesh(
    THREE,
    'LOA_DECALS_REAR',
    mergeGeos(THREE, [
      decalPlane(THREE, 1.25, 0.34, [0.5, 0.5, 1, 1], [-0.885, 1.52, 1.88], -pi2),
      decalPlane(THREE, 1.25, 0.34, [0.5, 0.5, 1, 1], [0.885, 1.52, 1.88], pi2),
      decalPlane(THREE, 1.22, 0.14, [0, 0, 1, 0.5], [0, 0.84, 2.98], 0)
    ]),
    dMat
  );
  dr.castShadow = dr.receiveShadow = false;
  root.add(dr);

  // Twin exposed center articulation steering cylinders (merged into 2 calls: barrels + rods)
  const steerG = new THREE.Group();
  steerG.name = 'LOA_CYL_STEER';
  steerG.add(
    makeMesh(
      THREE,
      'LOA_CYL_STEER_BARREL',
      mergeGeos(THREE, [
        cylGeo(THREE, [-0.48, 0.92, 0.35], [-0.45, 0.92, -0.05], 0.075, 10),
        cylGeo(THREE, [0.48, 0.92, 0.35], [0.45, 0.92, -0.05], 0.075, 10)
      ]),
      mats.iron
    ),
    makeMesh(
      THREE,
      'LOA_CYL_STEER_ROD',
      mergeGeos(THREE, [
        cylGeo(THREE, [-0.45, 0.92, -0.05], [-0.42, 0.92, -0.35], 0.041, 10),
        cylGeo(THREE, [0.45, 0.92, -0.05], [0.42, 0.92, -0.35], 0.041, 10)
      ]),
      mats.steel
    )
  );
  root.add(steerG);

  const wSpec = (name) => ({ name, radius: 0.74, width: 0.54, lugs: 16, dual: false, rimMat: mats.rust });
  const wrl = buildDetailedWheel(THREE, wSpec('LOA_WHEEL_RL'), mats);
  const wrr = buildDetailedWheel(THREE, wSpec('LOA_WHEEL_RR'), mats);
  wrl.position.set(-1.08, 0.74, 1.55);
  wrr.position.set(1.08, 0.74, 1.55);
  wheels.push(wrl, wrr);
  root.add(wrl, wrr);
}

function buildLoaFront(THREE, root, mats, dMat, wheels) {
  const frontP = new THREE.Group();
  frontP.name = 'LOA_FRONT_PIVOT';
  // Exposed dual-ear articulation center hinge, front frame, front axle & front arched fenders
  const fIron = [
    extrudeBevel(THREE, [[-1.92, 0.56], [0.02, 0.56], [0.02, 1.06], [-1.72, 1.06]], 1.28, 0.03, 'x'),
    extrudeBevel(THREE, [[-1.34, 1.04], [-0.72, 1.04], [-0.92, 2.02], [-1.32, 2.02]], 0.96, 0.025, 'x'),
    extrudeBevel(THREE, [[-0.25, 0.52], [0.25, 0.52], [0.25, 0.62], [-0.25, 0.62]], 0.64, 0.012, 'z'),
    extrudeBevel(THREE, [[-0.25, 1.10], [0.25, 1.10], [0.25, 1.20], [-0.25, 1.20]], 0.64, 0.012, 'z'),
    cylGeo(THREE, [-1.05, 0.74, -1.55], [1.05, 0.74, -1.55], 0.16, 10),
    cylGeo(THREE, [0, 0.48, 0], [0, 1.28, 0], 0.115, 10)
  ];
  for (const sx of [-1, 1]) {
    fIron.push(
      extrudeBevel(
        THREE,
        [[-2.24, 1.10], [-1.96, 1.58], [-1.14, 1.58], [-0.88, 1.08], [-0.98, 1.02], [-1.20, 1.48], [-1.90, 1.48], [-2.12, 1.02]],
        0.52,
        0.015,
        'x'
      ).translate(sx * 1.04, 0, 0)
    );
  }
  frontP.add(makeMesh(THREE, 'LOA_FRONT_FRAME', mergeGeos(THREE, fIron), mats.iron));

  const wSpec = (name) => ({ name, radius: 0.74, width: 0.54, lugs: 16, dual: false, rimMat: mats.rust });
  const wfl = buildDetailedWheel(THREE, wSpec('LOA_WHEEL_FL'), mats);
  const wfr = buildDetailedWheel(THREE, wSpec('LOA_WHEEL_FR'), mats);
  wfl.position.set(-1.08, 0.74, -1.55);
  wfr.position.set(1.08, 0.74, -1.55);
  wheels.push(wfl, wfr);
  frontP.add(wfl, wfr);

  const boomP = new THREE.Group();
  boomP.name = 'LOA_BOOM_PIVOT';
  boomP.position.set(0, 1.78, -1.05);
  // Sculpted cast curved lift arms + cross-torque tube
  const arm = extrudeBevel(THREE, [[0.14, -0.18], [-0.78, -0.30], [-1.76, -0.80], [-1.84, -0.50], [-0.84, -0.02], [0.08, 0.18]], 0.18, 0.022, 'x');
  boomP.add(
    makeMesh(
      THREE,
      'LOA_BOOM',
      mergeGeos(THREE, [arm.clone().translate(-0.54, 0, 0), arm.translate(0.54, 0, 0), cylGeo(THREE, [-0.56, -0.26, -0.82], [0.56, -0.26, -0.82], 0.13, 12)]),
      mats.body
    )
  );
  addCyl(THREE, boomP, 'LOA_CYL_LIFT_L', [-0.52, -0.68, 0.1], [-0.52, -0.18, -0.92], 0.09, mats.iron, mats.steel);
  addCyl(THREE, boomP, 'LOA_CYL_LIFT_R', [0.52, -0.68, 0.1], [0.52, -0.18, -0.92], 0.09, mats.iron, mats.steel);
  boomP.add(
    makeMesh(
      THREE,
      'LOA_HOSES',
      mergeGeos(THREE, [
        hoseGeo(THREE, [[-0.18, 0.08, 0.2], [-0.34, 0.12, -0.25], [-0.48, -0.12, -0.82]]),
        hoseGeo(THREE, [[0.18, 0.08, 0.2], [0.34, 0.12, -0.25], [0.48, -0.12, -0.82]])
      ]),
      mats.iron
    )
  );
  const pi2 = Math.PI * 0.5;
  const db = makeMesh(
    THREE,
    'LOA_DECALS_BOOM',
    mergeGeos(THREE, [
      decalPlane(THREE, 1.15, 0.2, [0, 0.5, 0.5, 1], [-0.654, -0.32, -0.82], -pi2).rotateX(0.31),
      decalPlane(THREE, 1.15, 0.2, [0, 0.5, 0.5, 1], [0.654, -0.32, -0.82], pi2).rotateX(-0.31)
    ]),
    dMat
  );
  db.castShadow = db.receiveShadow = false;
  boomP.add(db);

  // Real Z-bar bellcrank rocker + dump link rod
  const stickP = new THREE.Group();
  stickP.name = 'LOA_STICK_PIVOT';
  stickP.position.set(0, -0.18, -1.55);
  stickP.add(
    makeMesh(
      THREE,
      'LOA_ZBAR',
      mergeGeos(THREE, [
        extrudeBevel(THREE, [[-0.28, -0.24], [0.22, 0.44], [0.34, 0.34], [-0.16, -0.34]], 0.22, 0.02, 'x'),
        cylGeo(THREE, [0, -0.26, -0.20], [0, -0.52, -0.78], 0.055, 8),
        cylGeo(THREE, [-0.14, 0.08, 0.04], [0.14, 0.08, 0.04], 0.08, 10)
      ]),
      mats.iron
    )
  );
  addCyl(THREE, stickP, 'LOA_CYL_TILT', [0, 0.45, 0.88], [0, 0.36, 0.18], 0.085, mats.iron, mats.steel);

  // 7-tooth curved-back wide bucket with upper spill guard
  const bp = new THREE.Group();
  bp.name = 'LOA_BUCKET_PIVOT';
  bp.position.set(0, -0.58, -0.78);
  const bArc = [];
  for (let i = 0; i <= 7; i++) {
    const a = 1.15 - (i / 7) * 2.55;
    bArc.push([0.15 + Math.cos(a) * 0.56, 0.15 + Math.sin(a) * 0.56]);
  }
  bArc.push([-0.68, -0.44], [-0.67, -0.36]);
  for (let i = 7; i >= 0; i--) {
    const a = 1.15 - (i / 7) * 2.55;
    bArc.push([0.15 + Math.cos(a) * 0.48, 0.15 + Math.sin(a) * 0.48]);
  }
  const rib = extrudeBevel(THREE, [[0.62, 0.42], [0.74, 0.05], [0.22, -0.44], [-0.5, -0.44], [-0.5, -0.51], [0.24, -0.51], [0.81, 0.05], [0.69, 0.45]], 0.07, 0.01, 'x');
  const backAndRibs = [extrudeBevel(THREE, bArc, 2.56, 0.018, 'x')];
  for (const rx of [-0.9, -0.3, 0.3, 0.9]) backAndRibs.push(rib.clone().translate(rx, 0, 0));
  bp.add(makeMesh(THREE, 'LOA_BUCKET_BACK', mergeGeos(THREE, backAndRibs), mats.rust));

  const sp = [[0.2, 0.72], [0.68, 0.2], [0.3, -0.42], [-0.68, -0.44], [-0.68, -0.34], [-0.28, -0.1], [0.05, 0.62]];
  const sL = extrudeBevel(THREE, sp, 0.06, 0.015, 'x');
  const sR = sL.clone();
  const lip = extrudeBevel(THREE, [[-0.82, -0.44], [-0.62, -0.44], [-0.62, -0.34], [-0.82, -0.36]], 2.66, 0.015, 'x');
  const spillGuard = extrudeBevel(THREE, [[0.14, 0.70], [0.34, 0.70], [0.24, 0.90], [0.04, 0.86]], 2.48, 0.012, 'x');
  const tooth = extrudeBevel(THREE, [[-0.74, -0.43], [-0.74, -0.35], [-1.04, -0.39], [-1.04, -0.42]], 0.09, 0.01, 'x');
  const bucketIron = [sL.translate(-1.28, 0, 0), sR.translate(1.28, 0, 0), lip, spillGuard];
  for (const tx of [-1.08, -0.72, -0.36, 0, 0.36, 0.72, 1.08]) bucketIron.push(tooth.clone().translate(tx, 0, 0));
  bp.add(makeMesh(THREE, 'LOA_BUCKET_SIDES', mergeGeos(THREE, bucketIron), mats.iron));

  const load = makeMesh(
    THREE,
    'LOA_LOAD',
    extrudeBevel(THREE, [[-0.58, -0.32], [0.42, -0.32], [0.48, 0.16], [0.05, 0.38], [-0.46, 0.08]], 2.24, 0.04, 'x'),
    mats.dirt
  );
  load.visible = false;
  bp.add(load);

  stickP.add(bp);
  boomP.add(stickP);
  frontP.add(boomP);
  root.add(frontP);
  return { frontPivot: frontP, boomPivot: boomP, stickPivot: stickP, bucketPivot: bp, load };
}

export function buildLoaRig(THREE, mats) {
  const root = new THREE.Group();
  root.name = 'LOA_ROOT';
  const P = PALETTE;
  const dMat = makeLoaDecalMat(THREE, P);
  const wheels = [];
  buildLoaRear(THREE, root, mats, dMat, P, wheels);
  const front = buildLoaFront(THREE, root, mats, dMat, wheels);
  return { root, turret: root, wheels, ...front };
}

export function buildLoaModule() {
  const loaSt = {
    rig: null,
    ctrlMode: 'AI',
    stage: 'SEEK_PILE',
    stageT: 0,
    pulseT: 0,
    v: 0,
    steer: 0,
    wheelRot: 0,
    boom: -0.08,
    tilt: 0.18,
    loadM3: 0,
    totalScooped: 0,
    totalHauled: 0,
    loads: 0,
    spills: 0,
    rollDeg: 0,
    target: [-11.0, 14.5],
    keys: {}
  };

  function isImmobileDuringWork() {
    return false;
  }

  function groundLoader(rig) {
    const r = rig.root;
    const w = window.EM.world;
    if (!w?.sampleHeight) return;
    window.EM?.phys?.clampToSite?.(r.position);
    const yaw = r.rotation.y;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const pts = [[-1.08, -1.55], [1.08, -1.55], [-1.08, 1.55], [1.08, 1.55]];
    const hy = pts.map(([lx, lz]) => w.sampleHeight(r.position.x + lx * cy + lz * sy, r.position.z - lx * sy + lz * cy));
    const pitch = Math.max(-0.4, Math.min(0.4, Math.atan2((hy[0] + hy[1] - hy[2] - hy[3]) * 0.5, 3.1)));
    const roll = Math.max(-0.32, Math.min(0.32, Math.atan2((hy[1] + hy[3] - hy[0] - hy[2]) * 0.5, 2.16)));
    loaSt.rollDeg = +(Math.abs(roll) * 57.3).toFixed(1);
    r.rotation.order = 'YXZ';
    r.rotation.x += (pitch - r.rotation.x) * 0.35;
    r.rotation.z += (roll - r.rotation.z) * 0.35;
    const sP = Math.sin(r.rotation.x);
    const cP = Math.cos(r.rotation.x);
    const sR = Math.sin(r.rotation.z);
    let supportY = w.sampleHeight(r.position.x, r.position.z);
    for (let i = 0; i < pts.length; i++) {
      const [lx, lz] = pts[i];
      const yNeed = hy[i] - (lx * sR * cP - lz * sP);
      if (yNeed > supportY) supportY = yNeed;
    }
    r.position.y = supportY;
  }

  function scanBestPile() {
    const w = window.EM.world;
    const ex = window.EM.machines.exc?.getRig?.()?.root?.position;
    let best = [-11.0, 14.5];
    let bestH = 0.2;
    for (let x = -17; x <= -6; x += 2.0) {
      for (let z = 10.5; z <= 19.0; z += 2.0) {
        if (ex && Math.hypot(x - ex.x, z - ex.z) < 6.5) continue;
        const h = w?.sampleHeight ? w.sampleHeight(x, z) : 0;
        if (h > bestH) {
          bestH = h;
          best = [x, z];
        }
      }
    }
    return best;
  }

  function loaTipXZ() {
    const r = loaSt.rig.root;
    const y = r.rotation.y + loaSt.steer * 0.5;
    return [r.position.x - Math.sin(y) * 3.4, r.position.z - Math.cos(y) * 3.4];
  }

  function stepLoaDrive(dt, thr, strCmd) {
    const massK = 1 / (1 + 0.35 * (loaSt.loadM3 / LOA_CFG.CAP));
    const r = loaSt.rig.root;
    loaSt.steer = Math.max(
      -LOA_CFG.MAX_STEER,
      Math.min(LOA_CFG.MAX_STEER, loaSt.steer + (strCmd * LOA_CFG.MAX_STEER - loaSt.steer) * Math.min(1, 2.8 * dt))
    );
    const maxV = LOA_CFG.MAX_V * massK;
    if (thr !== 0) {
      loaSt.v = Math.max(-maxV * 0.7, Math.min(maxV, loaSt.v + thr * (loaSt.v * thr < 0 ? LOA_CFG.DECEL : LOA_CFG.ACCEL * massK) * dt));
    } else {
      const d = LOA_CFG.DECEL * dt;
      loaSt.v = Math.abs(loaSt.v) <= d ? 0 : loaSt.v - Math.sign(loaSt.v) * d;
    }
    if (Math.abs(loaSt.v) > 0.01) {
      r.rotation.y += ((loaSt.v * Math.tan(loaSt.steer)) / LOA_CFG.WB) * dt;
      r.position.x -= Math.sin(r.rotation.y + loaSt.steer * 0.3) * loaSt.v * dt;
      r.position.z -= Math.cos(r.rotation.y + loaSt.steer * 0.3) * loaSt.v * dt;
      loaSt.wheelRot -= (loaSt.v * dt) / LOA_CFG.WHEEL_R;
    }
    if (Math.abs(loaSt.v * loaSt.steer) > 1.9 && loaSt.loadM3 > 0.4) {
      loaSt.loadM3 = Math.max(0, loaSt.loadM3 - 0.5 * dt);
      loaSt.spills += 0.5 * dt;
    }
  }

  function steerToward(tx, tz) {
    const r = loaSt.rig.root;
    let err = Math.atan2(-(tx - r.position.x), -(tz - r.position.z)) - r.rotation.y;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    return [Math.max(-1, Math.min(1, err * 1.8)), err];
  }

  function stepLoaAI(dt) {
    loaSt.stageT += dt;
    loaSt.pulseT += dt;
    const r = loaSt.rig.root;
    const intent = window.EM?.ai?.getIntent?.('loa');
    if (intent) {
      const dist = Math.hypot(intent.tx - r.position.x, intent.tz - r.position.z);
      const arrR = intent.arrivalR || 1.2;
      loaSt.boom += (0.2 - loaSt.boom) * 4 * dt;
      loaSt.tilt += (0.4 - loaSt.tilt) * 4 * dt;
      if (dist <= arrR) {
        stepLoaDrive(dt, 0, 0);
        window.EM?.ai?.notifyArrived?.('loa');
        return;
      }
      const [s, err] = steerToward(intent.tx, intent.tz);
      let thr = dist > 3.8 ? 0.85 : 0.45;
      let str = s;
      if (Math.abs(err) > 1.7) {
        thr = -0.55;
        str = -Math.sign(err) * 0.85;
      } else if (Math.abs(err) > 1.1) {
        thr = 0.35;
      }
      stepLoaDrive(dt, thr, str);
      return;
    }
    const [tx, tz] = loaSt.target;
    const [dx, dz] = LOA_CFG.DUMP_POS;
    let thr = 0;
    let str = 0;
    if (loaSt.stage === 'SEEK_PILE') {
      loaSt.target = scanBestPile();
      loaSt.boom = -0.12;
      loaSt.tilt = 0.05;
      loaSt.stage = 'APPROACH';
      loaSt.stageT = 0;
    } else if (loaSt.stage === 'APPROACH') {
      const [s, err] = steerToward(tx, tz);
      const dist = Math.hypot(tx - r.position.x, tz - r.position.z);
      str = s;
      thr = dist > 4.2 ? 0.85 : 0.45;
      if (Math.abs(err) > 1.2) thr = 0.35;
      if (dist <= 3.7 || loaSt.stageT > 6) {
        loaSt.stage = 'SCOOP';
        loaSt.stageT = 0;
        loaSt.pulseT = 0;
      }
    } else if (loaSt.stage === 'SCOOP') {
      thr = 0.32;
      loaSt.boom = -0.05 + Math.min(0.28, loaSt.stageT * 0.2);
      loaSt.tilt = 0.05 + Math.min(0.55, loaSt.stageT * 0.45);
      if (loaSt.pulseT >= 0.12 && loaSt.loadM3 < LOA_CFG.CAP) {
        loaSt.pulseT = 0;
        const [bx, bz] = loaTipXZ();
        const got = window.EM.world?.dig ? Math.min(window.EM.world.dig(bx, bz, 1.4, 0.28, -0.5).volume, LOA_CFG.CAP - loaSt.loadM3) : 0.6;
        const take = got > 0.02 ? got : 0.55;
        loaSt.loadM3 += take;
        loaSt.totalScooped += take;
      }
      if (loaSt.loadM3 >= LOA_CFG.CAP * 0.85 || loaSt.stageT >= 1.6) {
        loaSt.stage = 'HAUL';
        loaSt.stageT = 0;
      }
    } else if (loaSt.stage === 'HAUL') {
      loaSt.boom += (0.28 - loaSt.boom) * 4 * dt;
      loaSt.tilt = 0.58;
      const [s] = steerToward(dx, dz);
      const dist = Math.hypot(dx - r.position.x, dz - r.position.z);
      str = s;
      thr = dist > 4.5 ? 0.9 : 0.45;
      if (dist <= 3.9 || loaSt.stageT > 7) {
        loaSt.stage = 'DUMP';
        loaSt.stageT = 0;
        loaSt.pulseT = 0;
      }
    } else if (loaSt.stage === 'DUMP') {
      loaSt.boom += (0.65 - loaSt.boom) * 4 * dt;
      loaSt.tilt += (-0.65 - loaSt.tilt) * 5 * dt;
      if (loaSt.pulseT >= 0.1 && loaSt.loadM3 > 0) {
        loaSt.pulseT = 0;
        const give = Math.min(loaSt.loadM3, 0.75);
        const [bx, bz] = loaTipXZ();
        window.EM.world?.deposit?.(bx, bz, 1.6, give);
        loaSt.loadM3 -= give;
        loaSt.totalHauled += give;
      }
      if (loaSt.loadM3 <= 0.05 && loaSt.stageT >= 0.9) {
        loaSt.loads++;
        if (loaSt.ctrlMode === 'PLAYER') window.EM.core.emit('player:process', { kind: 'loa-load', machine: 'loa', work: 24 });
        loaSt.stage = 'BACKOUT';
        loaSt.stageT = 0;
      }
    } else {
      thr = -0.65;
      str = -0.4;
      loaSt.boom += (-0.1 - loaSt.boom) * 4 * dt;
      loaSt.tilt += (0.1 - loaSt.tilt) * 4 * dt;
      if (loaSt.stageT >= 1.1) {
        loaSt.stage = 'SEEK_PILE';
        loaSt.stageT = 0;
      }
    }
    for (const oid of ['exc', 'gar', 'drl', 'crn']) {
      const er = window.EM.machines[oid]?.getRig?.()?.root?.position;
      if (er && Math.hypot(r.position.x - er.x, r.position.z - er.z) < 6.4) {
        thr = -0.35;
        str = 0.6;
        break;
      }
    }
    stepLoaDrive(dt, thr, str);
  }

  function stepLoaPlayer(dt, keys) {
    const mul = keys.ShiftLeft ? 0.4 : 1;
    stepLoaDrive(dt, ((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)) * mul, (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0));
    loaSt.boom = Math.max(-0.25, Math.min(0.85, loaSt.boom + ((keys.KeyR ? 1 : 0) - (keys.KeyF ? 1 : 0)) * 0.9 * dt));
    loaSt.tilt = Math.max(-0.85, Math.min(0.75, loaSt.tilt + ((keys.KeyT ? 1 : 0) - (keys.KeyG ? 1 : 0)) * 1.4 * dt));
    loaSt.pulseT += dt;
    if (keys.Space && loaSt.pulseT >= 0.12) {
      loaSt.pulseT = 0;
      const [bx, bz] = loaTipXZ();
      if (loaSt.loadM3 < LOA_CFG.CAP && loaSt.boom < 0.2) {
        const prev = loaSt.loadM3;
        const got = Math.min(window.EM.world?.dig?.(bx, bz, 1.4, 0.2, -0.5)?.volume || 0, LOA_CFG.CAP - loaSt.loadM3);
        loaSt.loadM3 += got;
        loaSt.totalScooped += got;
        if (prev < LOA_CFG.CAP * 0.85 && loaSt.loadM3 >= LOA_CFG.CAP * 0.85) window.EM.audio?.playSfx?.('dig');
      } else if (loaSt.loadM3 > 0.05) {
        const give = Math.min(loaSt.loadM3, 0.6);
        window.EM.world?.deposit?.(bx, bz, 1.5, give);
        loaSt.loadM3 -= give;
        loaSt.totalHauled += give;
        if (loaSt.loadM3 <= 0.05) {
          loaSt.loads++;
          window.EM.audio?.playSfx?.('dump');
          window.EM.core.emit('player:process', { kind: 'loa-load', machine: 'loa', work: 24 });
        }
      }
    }
  }

  function loaUpdate(dt, keys = loaSt.keys) {
    if (!loaSt.rig) return;
    const hs = window.EM?.phys?.getHealthState?.('loa');
    if (hs?.stopped) {
      loaSt.v = 0;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    if (loaSt.ctrlMode === 'PLAYER' && keys.Escape) loaSt.ctrlMode = 'AI';
    if (loaSt.ctrlMode === 'AI') stepLoaAI(dtEff);
    else stepLoaPlayer(dtEff, keys);
    const rig = loaSt.rig;
    rig.frontPivot.rotation.y = loaSt.steer;
    rig.boomPivot.rotation.x = loaSt.boom;
    rig.bucketPivot.rotation.x = loaSt.tilt;
    rig.wheels.forEach((w) => {
      w.rotation.x = loaSt.wheelRot;
    });
    rig.load.visible = loaSt.loadM3 > 0.05;
    rig.load.scale.y = Math.max(0.15, loaSt.loadM3 / LOA_CFG.CAP);
    groundLoader(rig);
    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (hm) {
      hm.dataset.loaState = JSON.stringify({
        stage: loaSt.stage,
        loadM3: +loaSt.loadM3.toFixed(2),
        totalHauled: +loaSt.totalHauled.toFixed(2),
        v: +loaSt.v.toFixed(2)
      });
    }
  }

  function getLoaGeoStats() {
    if (!loaSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    loaSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('LOA_')) nodes++;
      if (o.isMesh && o.geometry) {
        calls++;
        tris +=
          ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0) / 3) *
          (o.isInstancedMesh ? o.count : 1);
      }
    });
    return { nodes, boxParts: 0, boxRatio: 0, calls, tris: Math.round(tris) };
  }

  return {
    create(THREE, mats) {
      loaSt.rig = buildLoaRig(THREE, mats);
      loaSt.rig.root.position.set(...LOA_CFG.SPAWN);
      loaSt.rig.root.rotation.y = LOA_CFG.YAW0;
      const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (hm) hm.dataset.loaGeo = JSON.stringify(getLoaGeoStats());
      return loaSt.rig.root;
    },
    update: loaUpdate,
    getRig() {
      return loaSt.rig;
    },
    toggleControl(m) {
      loaSt.ctrlMode = m || (loaSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    },
    isImmobileDuringWork,
    onWallHit(nx, nz) {
      const r = loaSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * loaSt.v * nx + -Math.cos(r.rotation.y) * loaSt.v * nz < -0.02) loaSt.v = 0;
    },
    getSpeed() {
      return loaSt.v;
    },
    setSpeed(v) {
      loaSt.v = Number(v) || 0;
    },
    getGeoStats: getLoaGeoStats,
    getState() {
      return { ctrlMode: loaSt.ctrlMode, stage: loaSt.stage, loadM3: loaSt.loadM3, rollDeg: loaSt.rollDeg, immobileDuringWork: isImmobileDuringWork() };
    },
    getMetrics() {
      return { m3Scooped: loaSt.totalScooped, m3Hauled: loaSt.totalHauled, loads: loaSt.loads, spills: loaSt.spills };
    },
    getDebug() {
      return { v: loaSt.v, steer: loaSt.steer, wheelRot: loaSt.wheelRot, stage: loaSt.stage };
    }
  };
}
