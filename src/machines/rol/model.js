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

const ROL_CFG = {
  SPAWN: [2.5, 0, 6.5],
  YAW0: -1.57,
  LANES: [7.8, 9.8, 11.6],
  X0: -9.0,
  X1: 12.0,
  PHASE_ZONES: [
    { x0: -9.0, x1: 12.0, lanes: [7.8, 9.8, 11.6] },
    { x0: -9.0, x1: 12.0, lanes: [7.8, 9.8, 11.6] },
    { x0: 13.5, x1: 23.0, lanes: [3.8, 6.2, 8.6] },
    { x0: -10.0, x1: 15.0, lanes: [2.2, 4.0, 5.8] },
    { x0: 12.5, x1: 23.0, lanes: [3.8, 6.0, 8.2] },
    { x0: 12.5, x1: 23.0, lanes: [3.8, 6.0, 8.2] },
    { x0: -12.5, x1: 15.5, lanes: [2.2, 4.4, 6.6] }
  ],
  MAX_V: 2.8,
  ACCEL: 2.2,
  DECEL: 3.6,
  MAX_STEER: 0.56,
  WB: 3.1,
  WHEEL_R: 0.70,
  DRUM_R: 0.76,
  STAGE_ZH: { SCAN_PAD: '巡扫未压实区', ROLL_PASS: '振动碾压', TURN_LANE: '换道搭接' }
};

function makeRolDecalMat(THREE, P) {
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
  c.strokeText('VR-200 · 20t', 376, 64);
  c.fillText('VR-200 · 20t', 376, 64);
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
    c.fillRect(((i * 63 + 17) % 490) + 8, ((i * 39 + 13) % 235) + 8, 5 + (i % 9), 3 + (i % 5));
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

function buildRolRear(THREE, root, mats, dMat, P) {
  // Independent curved-roof panoramic cab with interior seat & steering wheel
  const cab = buildCabShell(
    THREE,
    {
      namePrefix: 'ROL_CAB',
      w: 1.38,
      l: 1.08,
      skirtH: 0.42,
      cabH: 1.64,
      rakeFront: 0.14,
      rakeBack: 0.08,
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
    extrudeBevel(THREE, [[0.06, 0.56], [2.44, 0.56], [2.56, 0.90], [2.38, 1.12], [0.05, 1.08]], 1.46, 0.03, 'x'),
    // Rear ballast counterweight
    extrudeBevel(THREE, [[2.34, 0.62], [2.78, 0.62], [2.82, 1.08], [2.38, 1.16]], 1.72, 0.035, 'x'),
    cylGeo(THREE, [-1.02, 0.70, 1.45], [1.02, 0.70, 1.45], 0.15, 10),
    // Angled rear exhaust stack
    cylGeo(THREE, [0.46, 1.64, 1.88], [0.46, 2.28, 1.92], 0.095, 10),
    hoseGeo(THREE, [[0.46, 2.24, 1.92], [0.48, 2.62, 1.98], [0.56, 2.74, 2.12]], 0.045),
    // Sloped rear radiator louver grille bars
    cylGeo(THREE, [-0.54, 1.18, 2.54], [0.54, 1.18, 2.54], 0.02, 6),
    cylGeo(THREE, [-0.54, 1.32, 2.48], [0.54, 1.32, 2.48], 0.02, 6),
    cylGeo(THREE, [-0.54, 1.46, 2.42], [0.54, 1.46, 2.42], 0.02, 6)
  ];
  // Wrap-around operator deck handrails & boarding steps
  for (const sx of [-1, 1]) {
    iron.push(
      extrudeBevel(THREE, [[0.05, 0.62], [0.95, 0.62], [0.95, 0.70], [0.05, 0.70]], 0.24, 0.01, 'x').translate(sx * 0.84, 0, 0),
      cylGeo(THREE, [sx * 0.88, 1.12, 0.12], [sx * 0.88, 1.78, 0.12], 0.024, 6),
      cylGeo(THREE, [sx * 0.88, 1.12, 0.96], [sx * 0.88, 1.78, 0.96], 0.024, 6),
      cylGeo(THREE, [sx * 0.88, 1.78, 0.12], [sx * 0.88, 1.78, 2.46], 0.026, 8),
      cylGeo(THREE, [sx * 0.88, 1.08, 2.46], [sx * 0.88, 1.78, 2.46], 0.024, 6),
      cylGeo(THREE, [sx * 0.72, 2.38, 0.04], [sx * 0.96, 2.42, -0.10], 0.018, 6),
      extrudeBevel(THREE, [[-0.06, -0.12], [0.06, -0.12], [0.06, 0.12], [-0.06, 0.12]], 0.035, 0.008, 'z').translate(sx * 0.97, 2.38, -0.11)
    );
  }
  const headLenses = [];
  const tailLenses = [];
  for (const [x, y, z0, z1, isTail] of [
    [-0.56, 2.78, 0.04, -0.04, false],
    [0.56, 2.78, 0.04, -0.04, false],
    [-0.64, 1.28, 2.58, 2.66, true],
    [0.64, 1.28, 2.58, 2.66, true]
  ]) {
    iron.push(cylGeo(THREE, [x, y, z0], [x, y, z1], 0.055, 8));
    (isTail ? tailLenses : headLenses).push(cylGeo(THREE, [x, y, z1], [x, y, z1 + Math.sign(z1 - z0) * 0.012], 0.046, 8));
  }
  root.add(makeMesh(THREE, 'ROL_REAR_IRON', mergeGeos(THREE, iron), mats.iron));

  // Signature low, steeply-sloped rear engine hood (distinct from loader!)
  const hood = extrudeBevel(
    THREE,
    [[1.04, 1.08], [2.62, 1.08], [2.56, 1.38], [2.10, 1.72], [1.08, 1.82], [1.00, 1.48]],
    1.62,
    0.03,
    'x'
  );
  root.add(makeMesh(THREE, 'ROL_HOOD', hood, mats.body));
  root.add(makeMesh(THREE, 'ROL_WORK_LIGHTS', mergeGeos(THREE, headLenses), new THREE.MeshBasicMaterial({ color: P.SKY_LOW })));
  root.add(makeMesh(THREE, 'ROL_TAILLIGHTS', mergeGeos(THREE, tailLenses), new THREE.MeshBasicMaterial({ color: P.RUST_DK })));
  root.add(
    makeMesh(
      THREE,
      'ROL_BEACON',
      cylGeo(THREE, [0, 2.76, 0.52], [0, 2.92, 0.52], 0.075, 10),
      new THREE.MeshToonMaterial({ color: P.UI_WARN, gradientMap: mats.body.gradientMap })
    )
  );

  const pi2 = Math.PI * 0.5;
  const dec = makeMesh(
    THREE,
    'ROL_DECALS',
    mergeGeos(THREE, [
      decalPlane(THREE, 1.2, 0.30, [0.5, 0.5, 1, 1], [-0.84, 1.36, 1.72], -pi2),
      decalPlane(THREE, 1.2, 0.30, [0.5, 0.5, 1, 1], [0.84, 1.36, 1.72], pi2),
      decalPlane(THREE, 1.18, 0.14, [0, 0, 1, 0.5], [0, 0.80, 2.84], 0),
      decalPlane(THREE, 1.1, 0.24, [0, 0.5, 0.5, 1], [-1.22, 0.92, -0.82], -pi2),
      decalPlane(THREE, 1.1, 0.24, [0, 0.5, 0.5, 1], [1.22, 0.92, -0.82], pi2)
    ]),
    dMat
  );
  dec.castShadow = dec.receiveShadow = false;
  root.add(dec);

  addCyl(THREE, root, 'ROL_CYL_STEER', [-0.46, 0.9, 0.32], [-0.4, 0.9, -0.34], 0.072, mats.iron, mats.steel);
  const steerG = root.getObjectByName('ROL_CYL_STEER');
  steerG.add(makeMesh(THREE, 'ROL_CYL_STEER_R_BARREL', cylGeo(THREE, [0.46, 0.9, 0.32], [0.43, 0.9, -0.02], 0.072, 10), mats.iron));
  steerG.add(makeMesh(THREE, 'ROL_CYL_STEER_R_ROD', cylGeo(THREE, [0.43, 0.9, -0.02], [0.4, 0.9, -0.34], 0.04, 10), mats.steel));

  const wL = buildDetailedWheel(THREE, { name: 'ROL_WHEEL_RL', radius: 0.70, width: 0.52, lugs: 16, dual: false, rimMat: mats.rust }, mats);
  const wR = buildDetailedWheel(THREE, { name: 'ROL_WHEEL_RR', radius: 0.70, width: 0.52, lugs: 16, dual: false, rimMat: mats.rust }, mats);
  wL.position.set(-1.05, 0.70, 1.45);
  wR.position.set(1.05, 0.70, 1.45);
  root.add(wL, wR);
  return [wL, wR];
}

function buildRolFront(THREE, root, mats) {
  const frontP = new THREE.Group();
  frontP.name = 'ROL_FRONT_PIVOT';
  const boomP = new THREE.Group();
  boomP.name = 'ROL_BOOM_PIVOT';

  // Heavy fork-yoke front frame + cross-universal oscillating articulation joint
  const yoke = [
    extrudeBevel(THREE, [[-1.65, 0.64], [0.02, 0.64], [0.02, 1.06], [-1.52, 1.06]], 1.48, 0.025, 'x'),
    cylGeo(THREE, [0, 0.48, 0], [0, 1.24, 0], 0.11, 10),
    cylGeo(THREE, [-0.28, 0.86, 0], [0.28, 0.86, 0], 0.11, 10),
    extrudeBevel(THREE, [[-2.02, 0.70], [-1.42, 0.70], [-1.42, 1.04], [-2.02, 0.98]], 0.14, 0.02, 'x').translate(-1.14, 0, 0),
    extrudeBevel(THREE, [[-2.02, 0.70], [-1.42, 0.70], [-1.42, 1.04], [-2.02, 0.98]], 0.14, 0.02, 'x').translate(1.14, 0, 0),
    // Front & rear drum crossbeams
    cylGeo(THREE, [-1.14, 0.94, -2.52], [1.14, 0.94, -2.52], 0.08, 10),
    cylGeo(THREE, [-1.14, 0.94, -0.78], [1.14, 0.94, -0.78], 0.08, 10)
  ];
  boomP.add(makeMesh(THREE, 'ROL_FORK_IRON', mergeGeos(THREE, yoke), mats.bodyDk));
  addCyl(THREE, boomP, 'ROL_CYL_VIB', [-1.22, 0.76, -1.65], [-0.88, 0.76, -1.65], 0.08, mats.iron, mats.steel);
  boomP.add(
    makeMesh(
      THREE,
      'ROL_HOSES',
      mergeGeos(THREE, [
        hoseGeo(THREE, [[-0.22, 0.95, 0.1], [-0.55, 1.05, -0.65], [-1.14, 0.88, -1.45]]),
        hoseGeo(THREE, [[0.22, 0.95, 0.1], [0.55, 1.05, -0.65], [1.14, 0.88, -1.45]])
      ]),
      mats.iron
    )
  );

  // Steel vibratory drum + eccentric vibrator end-cap hubs + 6 rubber isolation mounts per side
  const stickP = new THREE.Group();
  stickP.name = 'ROL_STICK_PIVOT';
  stickP.position.set(0, 0.76, -1.65);
  stickP.add(makeMesh(THREE, 'ROL_DRUM', cylGeo(THREE, [-1.06, 0, 0], [1.06, 0, 0], ROL_CFG.DRUM_R, 24), mats.steel));

  const endCaps = [cylGeo(THREE, [-1.10, 0, 0], [-1.04, 0, 0], 0.50, 16), cylGeo(THREE, [1.04, 0, 0], [1.10, 0, 0], 0.50, 16)];
  for (const sx of [-1, 1]) {
    endCaps.push(cylGeo(THREE, [sx * 1.10, 0, 0], [sx * 1.16, 0, 0], 0.24, 14));
    for (let mi = 0; mi < 6; mi++) {
      const ma = (mi / 6) * Math.PI * 2;
      const my = Math.sin(ma) * 0.36;
      const mz = Math.cos(ma) * 0.36;
      endCaps.push(cylGeo(THREE, [sx * 1.08, my, mz], [sx * 1.15, my, mz], 0.065, 8));
    }
  }
  stickP.add(makeMesh(THREE, 'ROL_DRUM_END', mergeGeos(THREE, endCaps), mats.body));

  // Front & rear drum mud scraper bars + overhead water spray bar
  const bp = new THREE.Group();
  bp.name = 'ROL_BUCKET_PIVOT';
  bp.position.set(0, 0.08, -0.86);
  bp.add(
    makeMesh(
      THREE,
      'ROL_SCRAPER',
      mergeGeos(THREE, [
        extrudeBevel(THREE, [[-0.07, -0.05], [0.07, -0.05], [0.05, 0.05], [-0.05, 0.05]], 2.18, 0.015, 'x'),
        extrudeBevel(THREE, [[1.65, -0.05], [1.79, -0.05], [1.77, 0.05], [1.67, 0.05]], 2.18, 0.015, 'x'),
        cylGeo(THREE, [-1.06, 0.72, 0.14], [1.06, 0.72, 0.14], 0.025, 8)
      ]),
      mats.iron
    )
  );
  stickP.add(bp);
  boomP.add(stickP);
  frontP.add(boomP);
  root.add(frontP);
  return { frontPivot: frontP, boomPivot: boomP, stickPivot: stickP, bucketPivot: bp };
}

export function buildRolRig(THREE, mats) {
  const root = new THREE.Group();
  root.name = 'ROL_ROOT';
  const P = PALETTE;
  const dMat = makeRolDecalMat(THREE, P);
  const wheels = buildRolRear(THREE, root, mats, dMat, P);
  const front = buildRolFront(THREE, root, mats);
  return { root, turret: root, wheels, ...front };
}

export function buildRolModule() {
  const rolSt = {
    rig: null,
    ctrlMode: 'AI',
    stage: 'SCAN_PAD',
    stageT: 0,
    pulseT: 0,
    laneIdx: 0,
    dir: 1,
    v: 0,
    steer: 0,
    wheelRot: 0,
    drumRot: 0,
    vibOn: true,
    vibPhase: 0,
    avgComp: 0,
    passes: 0,
    overCompacted: 0,
    cellPasses: {},
    target: [6.0, 23.5],
    keys: {},
    heat: 0,
    coolT: 0,
    heatWarned: false
  };

  function isImmobileDuringWork() {
    return false;
  }

  function groundRol(rig) {
    const r = rig.root;
    const w = window.EM.world;
    if (!w?.sampleHeight) return;
    window.EM?.phys?.clampToSite?.(r.position);
    const yaw = r.rotation.y;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const pts = [[-1.06, -1.65], [1.06, -1.65], [-1.05, 1.45], [1.05, 1.45]];
    const hy = pts.map(([lx, lz]) => w.sampleHeight(r.position.x + lx * cy + lz * sy, r.position.z - lx * sy + lz * cy));
    const pitch = Math.max(-0.4, Math.min(0.4, Math.atan2((hy[0] + hy[1] - hy[2] - hy[3]) * 0.5, 3.1)));
    const roll = Math.max(-0.32, Math.min(0.32, Math.atan2((hy[1] + hy[3] - hy[0] - hy[2]) * 0.5, 2.11)));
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

  function applyRolCompaction() {
    const w = window.EM.world;
    const r = rolSt.rig.root;
    if (!w?.compact) return;
    const dx = r.position.x - Math.sin(r.rotation.y) * 1.65;
    const dz = r.position.z - Math.cos(r.rotation.y) * 1.65;
    const str = (rolSt.vibOn ? 0.28 : 0.12) * (Math.abs(rolSt.v) > 1.67 ? 0.45 : 1.0);
    const res = w.compact(dx, dz, 1.25, str);
    rolSt.avgComp = +(res.avgCompaction * 100).toFixed(1);
    const key = `${Math.round(dx)},${Math.round(dz)}`;
    const cnt = (rolSt.cellPasses[key] || 0) + 1;
    rolSt.cellPasses[key] = cnt;
    if (cnt > 6) rolSt.overCompacted++;
    rolSt.passes++;
    window.EM?.workflow?.recordCompaction?.(dx, dz, rolSt.avgComp);
    if (rolSt.ctrlMode === 'PLAYER') {
      window.EM.audio?.playSfx?.('thud');
      window.EM.core.emit('player:process', { kind: 'rol-pass', machine: 'rol', work: 4 });
    }
  }

  function stepRolDrive(dt, thr, strCmd) {
    const r = rolSt.rig.root;
    rolSt.steer = Math.max(
      -ROL_CFG.MAX_STEER,
      Math.min(ROL_CFG.MAX_STEER, rolSt.steer + (strCmd * ROL_CFG.MAX_STEER - rolSt.steer) * Math.min(1, 3.0 * dt))
    );
    if (thr !== 0) {
      rolSt.v = Math.max(
        -ROL_CFG.MAX_V * 0.85,
        Math.min(ROL_CFG.MAX_V, rolSt.v + thr * (rolSt.v * thr < 0 ? ROL_CFG.DECEL : ROL_CFG.ACCEL) * dt)
      );
    } else {
      const d = ROL_CFG.DECEL * dt;
      rolSt.v = Math.abs(rolSt.v) <= d ? 0 : rolSt.v - Math.sign(rolSt.v) * d;
    }
    if (Math.abs(rolSt.v) > 0.01) {
      r.rotation.y += ((rolSt.v * Math.tan(rolSt.steer)) / ROL_CFG.WB) * dt;
      r.position.x -= Math.sin(r.rotation.y + rolSt.steer * 0.25) * rolSt.v * dt;
      r.position.z -= Math.cos(r.rotation.y + rolSt.steer * 0.25) * rolSt.v * dt;
      rolSt.wheelRot -= (rolSt.v * dt) / ROL_CFG.WHEEL_R;
      rolSt.drumRot -= (rolSt.v * dt) / ROL_CFG.DRUM_R;
    }
  }

  function stepRolAI(dt) {
    rolSt.stageT += dt;
    rolSt.pulseT += dt;
    rolSt.vibOn = true;
    const r = rolSt.rig.root;
    const intent = window.EM?.ai?.getIntent?.('rol');
    if (intent) {
      const dist = Math.hypot(intent.tx - r.position.x, intent.tz - r.position.z);
      const arrR = intent.arrivalR || 1.2;
      if (dist <= arrR) {
        stepRolDrive(dt, 0, 0);
        if (intent.mode === 'parade' || intent.mode === 'garage') {
          rolSt.vibOn = false;
          if (Number.isFinite(intent.yaw)) {
            let dy = intent.yaw - r.rotation.y;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            r.rotation.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.8 * dt);
          }
          if (intent.mode === 'garage') rolSt.stage = 'GARAGE_STANDBY';
        }
        window.EM?.ai?.notifyArrived?.('rol');
        return;
      }
      let err = Math.atan2(-(intent.tx - r.position.x), -(intent.tz - r.position.z)) - r.rotation.y;
      while (err > Math.PI) err -= Math.PI * 2;
      while (err < -Math.PI) err += Math.PI * 2;
      let thr = 0.65;
      let str = Math.max(-1, Math.min(1, err * 1.8));
      if (Math.abs(err) > 1.65) {
        let bErr = err + (err > 0 ? -Math.PI : Math.PI);
        while (bErr > Math.PI) bErr -= Math.PI * 2;
        while (bErr < -Math.PI) bErr += Math.PI * 2;
        thr = -0.5;
        str = -Math.max(-1, Math.min(1, bErr * 1.6));
      }
      const safe = window.EM?.ai?.steerSafe?.('rol', intent.tx, intent.tz, thr, str);
      if (safe) { thr = safe.thr; str = safe.str; }
      stepRolDrive(dt, thr, str);
      rolSt.stage = 'ROLL_PASS';
      return;
    }
    const phaseIdx = Math.min(ROL_CFG.PHASE_ZONES.length - 1, Math.max(0, window.EM?.ai?.getPhase?.()?.idx || 0));
    const pz = ROL_CFG.PHASE_ZONES[phaseIdx] || ROL_CFG.PHASE_ZONES[0];
    const tz = pz.lanes[rolSt.laneIdx % pz.lanes.length];
    const tx = rolSt.dir > 0 ? pz.x1 : pz.x0;
    let err = Math.atan2(-(tx - r.position.x), -(tz - r.position.z)) - r.rotation.y;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    let str = Math.max(-1, Math.min(1, err * 1.8));
    let thr = 0.55;
    const safe = window.EM?.ai?.steerSafe?.('rol', tx, tz, thr, str);
    if (safe) { thr = safe.thr; str = safe.str; }
    const dist = Math.hypot(tx - r.position.x, tz - r.position.z);
    stepRolDrive(dt, thr, str);
    rolSt.stage = dist < 1.5 ? 'TURN_LANE' : 'ROLL_PASS';
    if (dist < 1.3 || rolSt.stageT > 8.5) {
      rolSt.dir *= -1;
      rolSt.laneIdx = (rolSt.laneIdx + 1) % pz.lanes.length;
      rolSt.stageT = 0;
    }
    if (rolSt.pulseT >= 0.45 && Math.abs(rolSt.v) > 0.25) {
      rolSt.pulseT = 0;
      applyRolCompaction();
    }
  }

  function stepRolPlayer(dt, keys) {
    stepRolDrive(dt, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0));
    if (keys.KeyV) {
      keys.KeyV = false;
      rolSt.vibOn = !rolSt.vibOn;
    }
    rolSt.pulseT += dt;
    if (rolSt.pulseT >= 0.4 && Math.abs(rolSt.v) > 0.2) {
      rolSt.pulseT = 0;
      applyRolCompaction();
    }
  }

  function rolUpdate(dt, keys = rolSt.keys) {
    if (!rolSt.rig) return;
    const hs = window.EM?.phys?.getHealthState?.('rol');
    if (hs?.stopped) {
      rolSt.v = 0;
      rolSt.vibOn = false;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    if (rolSt.ctrlMode === 'PLAYER' && keys.Escape) rolSt.ctrlMode = 'AI';
    const working = rolSt.ctrlMode === 'PLAYER' ? !!(keys.KeyW || keys.KeyS || Math.abs(rolSt.v) > 0.2) : Math.abs(rolSt.v) > 0.2;
    if (!window.EM.core.stepHeat('rol', rolSt, working, dtEff)) {
      if (rolSt.ctrlMode === 'AI') stepRolAI(dtEff);
      else stepRolPlayer(dtEff, keys);
    } else {
      rolSt.v = 0;
    }
    const rig = rolSt.rig;
    rolSt.vibPhase += (rolSt.vibOn ? 42 : 0) * dt;
    rig.frontPivot.rotation.y = rolSt.steer;
    rig.wheels.forEach((w) => {
      w.rotation.x = rolSt.wheelRot;
    });
    rig.stickPivot.rotation.x = rolSt.drumRot;
    rig.boomPivot.position.y = rolSt.vibOn ? Math.sin(rolSt.vibPhase) * 0.012 : 0;
    groundRol(rig);
    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (hm) {
      hm.dataset.rolState = JSON.stringify({
        stage: rolSt.stage,
        vibOn: rolSt.vibOn,
        avgComp: rolSt.avgComp,
        passes: rolSt.passes,
        overCompacted: rolSt.overCompacted
      });
    }
  }

  function getRolGeoStats() {
    if (!rolSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    rolSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('ROL_')) nodes++;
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
      rolSt.rig = buildRolRig(THREE, mats);
      rolSt.rig.root.position.set(...ROL_CFG.SPAWN);
      rolSt.rig.root.rotation.y = ROL_CFG.YAW0;
      const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (hm) hm.dataset.rolGeo = JSON.stringify(getRolGeoStats());
      return rolSt.rig.root;
    },
    update: rolUpdate,
    getRig() {
      return rolSt.rig;
    },
    toggleControl(m) {
      rolSt.ctrlMode = m || (rolSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    },
    isImmobileDuringWork,
    isOnShuttle: () => (window.EM?.ai?.getPhase?.()?.idx || 0) < 7,
    onWallHit(nx, nz) {
      const r = rolSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * rolSt.v * nx + -Math.cos(r.rotation.y) * rolSt.v * nz < -0.02) rolSt.v = 0;
    },
    getSpeed() {
      return rolSt.v;
    },
    setSpeed(v) {
      rolSt.v = Number(v) || 0;
    },
    getGeoStats: getRolGeoStats,
    getState() {
      return {
        ctrlMode: rolSt.ctrlMode,
        stage: rolSt.stage,
        vibOn: rolSt.vibOn,
        avgComp: rolSt.avgComp,
        passes: rolSt.passes,
        overCompacted: rolSt.overCompacted,
        immobileDuringWork: isImmobileDuringWork(),
        heat: +rolSt.heat.toFixed(1),
        coolT: +rolSt.coolT.toFixed(1)
      };
    },
    getStats() {
      return { heat: +rolSt.heat.toFixed(1), coolT: +rolSt.coolT.toFixed(1), overheated: rolSt.coolT > 0 };
    },
    getDebug() {
      return {
        v: rolSt.v,
        steer: rolSt.steer,
        drumRot: rolSt.drumRot,
        avgComp: rolSt.avgComp,
        overCompacted: rolSt.overCompacted
      };
    }
  };
}
