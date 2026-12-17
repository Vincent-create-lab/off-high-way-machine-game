import { PALETTE } from '../../geo/palette.js';
import {
  extrudeBevel,
  lathePart,
  cylGeo,
  hoseGeo,
  mergeGeos,
  makeMesh,
  addCyl,
  buildCabShell,
  buildDetailedWheel,
  decalPlane
} from '../../geo/builder.js';

const MIX_CFG = {
  SPAWN: [20.5, 0, -31.0],
  PLANT_WP: [20.5, -31.0],
  CITY_DEPOT: [53.5, 1.5],
  EXIT_CHAIN: [[34.5, 4.5], [41.5, 4.5], [53.5, 1.5]],
  RETURN_CHAIN: [[41.5, 4.5], [34.5, 4.5]],
  POUR_WPS: [[18.0, -2.5], [24.5, -6.5], [4.0, 2.2]],
  POUR_BY_PHASE: [
    [[18.0, -2.5], [24.5, -6.5]],
    [[18.0, -2.5], [24.5, -6.5]],
    [[19.5, -2.5], [25.0, -6.5], [-12.0, -2.5]],
    [[17.5, -2.5], [25.0, -6.5], [4.0, 2.2]],
    [[25.0, -6.5], [14.5, 2.5]],
    [[25.0, -6.5], [14.5, 2.5], [-10.0, 3.0]],
    [[25.0, -6.5], [14.5, 2.5], [-10.0, 3.0]]
  ],
  CAP_M3: 9.0,
  MAX_V: 5.2,
  ACCEL: 2.6,
  DECEL: 4.0,
  MAX_STEER: 0.48,
  WHEEL_R: 0.50,
  WB: 4.35,
  STAGE_ZH: {
    LOAD_PLANT: '搅拌站接料',
    HAUL_MIX: '搅拌运输',
    POUR: '溜槽浇筑',
    RINSE: '返程冲洗',
    CITY_EXIT: '出东门补料',
    CITY_LOAD: '城东补给接料',
    CITY_RETURN: '搅拌返场'
  }
};

function makeMixDecalMat(THREE, P) {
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
  c.strokeText('CM-90 · 9m³', 376, 64);
  c.fillText('CM-90 · 9m³', 376, 64);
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
    c.fillRect(((i * 53 + 19) % 490) + 8, ((i * 37 + 11) % 235) + 8, 5 + (i % 9), 3 + (i % 5));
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

function buildMixChassisAndCab(THREE, root, mats, P) {
  const cab = buildCabShell(
    THREE,
    {
      namePrefix: 'MIX_CAB',
      w: 2.22,
      l: 1.76,
      skirtH: 0.72,
      cabH: 1.66,
      rakeFront: 0.24,
      rakeBack: 0.04,
      pillarR: 0.042,
      frontWipers: 2,
      steeringType: 'wheel',
      dualSeat: true,
      sideDropWindow: true,
      sunVisor: true
    },
    mats
  );
  cab.position.set(0, 1.04, -2.55);
  root.add(cab);

  const iron = [
    extrudeBevel(THREE, [[-3.45, 0.62], [3.35, 0.62], [3.35, 0.94], [-3.45, 0.94]], 0.22, 0.02, 'x').translate(-0.52, 0, 0),
    extrudeBevel(THREE, [[-3.45, 0.62], [3.35, 0.62], [3.35, 0.94], [-3.45, 0.94]], 0.22, 0.02, 'x').translate(0.52, 0, 0),
    extrudeBevel(THREE, [[-1.50, 0.94], [3.32, 0.94], [3.32, 1.08], [-1.50, 1.08]], 1.48, 0.018, 'x'),
    extrudeBevel(THREE, [[-3.62, 0.50], [-3.34, 0.50], [-3.34, 0.88], [-3.60, 0.84], [-3.64, 0.62]], 2.28, 0.025, 'x'),
    extrudeBevel(THREE, [[-0.80, 1.06], [0.80, 1.06], [0.80, 1.56], [-0.80, 1.56]], 0.06, 0.015, 'z').translate(0, 0, -3.45),
    cylGeo(THREE, [-0.98, 0.50, -2.35], [0.98, 0.50, -2.35], 0.11, 10),
    cylGeo(THREE, [-0.90, 0.50, 1.35], [0.90, 0.50, 1.35], 0.12, 10),
    cylGeo(THREE, [-0.90, 0.50, 2.52], [0.90, 0.50, 2.52], 0.12, 10),
    cylGeo(THREE, [-0.96, 0.64, -0.78], [-0.96, 0.64, -0.14], 0.14, 10),
    extrudeBevel(THREE, [[-0.78, 0.58], [0.45, 0.58], [0.45, 0.92], [-0.78, 0.92]], 0.42, 0.02, 'x').translate(0.95, 0, 0),
    // Front & rear drum pedestals
    extrudeBevel(THREE, [[-1.52, 1.04], [-0.98, 1.04], [-0.98, 2.38], [-1.42, 2.38]], 1.32, 0.02, 'x'),
    extrudeBevel(THREE, [[2.30, 1.04], [2.98, 1.04], [2.98, 2.56], [2.42, 2.56]], 1.54, 0.02, 'x'),
    // Rear safety bumper + mudguard arches
    extrudeBevel(THREE, [[3.28, 0.50], [3.48, 0.50], [3.48, 0.72], [3.28, 0.72]], 2.26, 0.02, 'x')
  ];
  for (const sx of [-1.04, 1.04]) {
    iron.push(extrudeBevel(THREE, [[-0.85, 0.66], [0.65, 0.66], [0.65, 0.73], [-0.85, 0.73]], 0.06, 0.01, 'x').translate(sx, 0, 0));
    iron.push(extrudeBevel(THREE, [[0.82, 1.04], [1.22, 1.16], [2.66, 1.16], [3.08, 1.04], [3.08, 0.96], [2.62, 1.08], [1.26, 1.08], [0.82, 0.96]], 0.62, 0.015, 'x').translate(sx, 0, 0));
  }
  root.add(makeMesh(THREE, 'MIX_CHASSIS_IRON', mergeGeos(THREE, iron), mats.iron));

  const steel = [];
  for (const sx of [-0.92, 0.92]) {
    steel.push(cylGeo(THREE, [sx, 0.46, -2.55], [sx, 1.04, -2.55], 0.03, 6));
    steel.push(cylGeo(THREE, [sx, 1.10, 2.95], [sx, 2.86, 2.95], 0.032, 6));
  }
  for (let ly = 1.45; ly <= 2.65; ly += 0.4) {
    steel.push(cylGeo(THREE, [-0.92, ly, 2.95], [0.92, ly, 2.95], 0.025, 6));
  }
  steel.push(cylGeo(THREE, [-0.62, 1.06, -1.48], [-0.62, 2.98, -1.48], 0.065, 10));
  steel.push(cylGeo(THREE, [-0.62, 2.98, -1.48], [-0.72, 3.22, -1.32], 0.055, 8));
  // Side water tank for drum washing
  steel.push(cylGeo(THREE, [0.88, 2.16, -0.58], [0.88, 2.16, 0.58], 0.24, 12));
  root.add(makeMesh(THREE, 'MIX_FRAME_STEEL', mergeGeos(THREE, steel), mats.steel));

  const bcn = makeMesh(THREE, 'MIX_BEACON', new THREE.CylinderGeometry(0.11, 0.13, 0.18, 10), new THREE.MeshBasicMaterial({ color: P.YELLOW_LT }), [0, 3.55, -2.62]);
  bcn.castShadow = false;
  const hd = makeMesh(
    THREE,
    'MIX_HEADLIGHTS',
    mergeGeos(THREE, [
      extrudeBevel(THREE, [[-0.08, 0.62], [0.08, 0.62], [0.08, 0.78], [-0.08, 0.78]], 0.16, 0.01, 'x').translate(-0.74, 0, -3.54),
      extrudeBevel(THREE, [[-0.08, 0.62], [0.08, 0.62], [0.08, 0.78], [-0.08, 0.78]], 0.16, 0.01, 'x').translate(0.74, 0, -3.54)
    ]),
    new THREE.MeshBasicMaterial({ color: P.SKY_LOW })
  );
  const tl = makeMesh(
    THREE,
    'MIX_TAILLIGHTS',
    mergeGeos(THREE, [
      extrudeBevel(THREE, [[-0.04, 0.56], [0.04, 0.56], [0.04, 0.68], [-0.04, 0.68]], 0.24, 0.01, 'x').translate(-0.84, 0, 3.48),
      extrudeBevel(THREE, [[-0.04, 0.56], [0.04, 0.56], [0.04, 0.68], [-0.04, 0.68]], 0.24, 0.01, 'x').translate(0.84, 0, 3.48)
    ]),
    new THREE.MeshBasicMaterial({ color: P.RUST_DK })
  );
  root.add(bcn, hd, tl);
}

function buildMixWheels(THREE, root, mats) {
  const flP = new THREE.Group();
  const frP = new THREE.Group();
  flP.name = 'MIX_STEER_FL';
  frP.name = 'MIX_STEER_FR';
  flP.position.set(-1.02, MIX_CFG.WHEEL_R, -2.35);
  frP.position.set(1.02, MIX_CFG.WHEEL_R, -2.35);

  const wfL = buildDetailedWheel(THREE, { name: 'MIX_WH_FL', radius: MIX_CFG.WHEEL_R, width: 0.34, lugs: 14, dual: false, rimMat: mats.steel }, mats);
  const wfR = buildDetailedWheel(THREE, { name: 'MIX_WH_FR', radius: MIX_CFG.WHEEL_R, width: 0.34, lugs: 14, dual: false, rimMat: mats.steel }, mats);
  flP.add(wfL);
  frP.add(wfR);
  root.add(flP, frP);

  // Build 4 rear dual-tire assemblies as 2 InstancedMeshes (tire + rim)
  const sampleDual = buildDetailedWheel(THREE, { name: 'MIX_WH_REAR', radius: MIX_CFG.WHEEL_R, width: 0.28, lugs: 14, dual: true, dualGap: 0.07, rimMat: mats.steel }, mats);
  const tireMesh = sampleDual.children[0];
  const rimMesh = sampleDual.children[1];
  const rearSlots = [[-0.96, MIX_CFG.WHEEL_R, 1.35], [0.96, MIX_CFG.WHEEL_R, 1.35], [-0.96, MIX_CFG.WHEEL_R, 2.52], [0.96, MIX_CFG.WHEEL_R, 2.52]];
  const tireIm = new THREE.InstancedMesh(tireMesh.geometry, mats.iron, rearSlots.length);
  const rimIm = new THREE.InstancedMesh(rimMesh.geometry, mats.steel, rearSlots.length);
  tireIm.name = 'MIX_REAR_TIRES';
  rimIm.name = 'MIX_REAR_RIMS';
  tireIm.castShadow = rimIm.castShadow = true;
  tireIm.receiveShadow = rimIm.receiveShadow = true;
  const dm = new THREE.Object3D();
  rearSlots.forEach((p, idx) => {
    dm.position.set(...p);
    dm.rotation.set(0, 0, 0);
    dm.scale.set(1, 1, 1);
    dm.updateMatrix();
    tireIm.setMatrixAt(idx, dm.matrix);
    rimIm.setMatrixAt(idx, dm.matrix);
  });
  tireIm.instanceMatrix.needsUpdate = rimIm.instanceMatrix.needsUpdate = true;
  root.add(tireIm, rimIm);

  return { flP, frP, frontWheels: [wfL, wfR], rearSlots, tireIm, rimIm };
}

function buildMixDrumChain(THREE, root, mats, P) {
  // Parent-child chain: MIX_ROOT -> MIX_BOOM_PIVOT (tilted drum cradle) -> MIX_STICK_PIVOT (rotating drum) -> MIX_BUCKET_PIVOT (swinging chute)
  const boomPivot = new THREE.Group();
  boomPivot.name = 'MIX_BOOM_PIVOT';
  boomPivot.position.set(0, 2.02, 0.72);
  boomPivot.rotation.x = 0.22;
  root.add(boomPivot);

  const stickPivot = new THREE.Group();
  stickPivot.name = 'MIX_STICK_PIVOT';
  boomPivot.add(stickPivot);

  // Pear-shaped LatheGeometry mixing drum (axis along Z after rotateX(PI/2))
  const drumProf = [
    [0.02, -2.05],
    [0.58, -2.02],
    [1.06, -1.25],
    [1.16, -0.25],
    [1.08, 0.72],
    [0.78, 1.58],
    [0.54, 1.98],
    [0.44, 1.98],
    [0.56, 1.45],
    [0.44, 1.45]
  ];
  const drumGeo = lathePart(THREE, drumProf, 24);
  drumGeo.rotateX(Math.PI * 0.5);
  const drumMat = new THREE.MeshToonMaterial({ color: P.UI_TEXT, gradientMap: mats.body.gradientMap });
  const drumMesh = makeMesh(THREE, 'MIX_DRUM', drumGeo, drumMat);
  stickPivot.add(drumMesh);

  // Helical yellow/orange warning bands wrapped around the drum so rotation is unmistakably visible
  const bandPts1 = [];
  const bandPts2 = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const z = -1.65 + t * 3.1;
    const r = t < 0.45 ? 0.72 + (t / 0.45) * 0.46 : 1.18 - ((t - 0.45) / 0.55) * 0.56;
    const a1 = t * Math.PI * 3.2;
    const a2 = a1 + Math.PI;
    bandPts1.push([Math.cos(a1) * r, Math.sin(a1) * r, z]);
    bandPts2.push([Math.cos(a2) * r, Math.sin(a2) * r, z]);
  }
  const stripeGeo = mergeGeos(THREE, [hoseGeo(THREE, bandPts1, 0.055, 28, 6), hoseGeo(THREE, bandPts2, 0.055, 28, 6)]);
  stickPivot.add(makeMesh(THREE, 'MIX_DRUM_STRIPES', stripeGeo, mats.stripe || mats.bodyDk));

  // Top feed hopper + rear discharge collector ring mounted on boomPivot
  const hopperGeo = mergeGeos(THREE, [
    new THREE.CylinderGeometry(0.46, 0.24, 0.56, 12).translate(0, 0.92, 2.08),
    new THREE.CylinderGeometry(0.18, 0.14, 0.35, 10).rotateX(Math.PI * 0.5).translate(0, 0.42, 2.05)
  ]);
  boomPivot.add(makeMesh(THREE, 'MIX_HOPPER', hopperGeo, mats.steel));

  // Bucket pivot = swinging rear concrete discharge chute
  const bucketPivot = new THREE.Group();
  bucketPivot.name = 'MIX_BUCKET_PIVOT';
  bucketPivot.position.set(0, 1.98, 2.95);
  root.add(bucketPivot);

  const chuteGeo = mergeGeos(THREE, [
    extrudeBevel(THREE, [[-0.24, -0.10], [0.24, -0.10], [0.20, 0.14], [0.14, 0.14], [0.16, -0.02], [-0.16, -0.02], [-0.14, 0.14], [-0.20, 0.14]], 1.42, 0.015, 'z').translate(0, 0, 0.70),
    extrudeBevel(THREE, [[-0.18, -0.08], [0.18, -0.08], [0.14, 0.10], [-0.14, 0.10]], 0.55, 0.01, 'z').translate(0, -0.16, 1.38)
  ]);
  const chute = makeMesh(THREE, 'MIX_CHUTE', chuteGeo, mats.bodyDk);
  chute.rotation.x = 0.46;
  bucketPivot.add(chute);

  // >= 3 hydraulic cylinders + >= 2 hydraulic hoses (chute pair merged by material to keep draw calls lean)
  addCyl(THREE, root, 'MIX_CYL_DRIVE', [0, 1.25, -1.25], [0, 1.85, -1.05], 0.11, mats.iron, mats.steel);
  root.add(
    makeMesh(
      THREE,
      'MIX_CYL_CHUTE_BARRELS',
      mergeGeos(THREE, [
        cylGeo(THREE, [-0.34, 1.52, 2.86], [-0.27, 1.69, 3.07], 0.045, 8),
        cylGeo(THREE, [0.34, 1.52, 2.86], [0.27, 1.69, 3.07], 0.045, 8)
      ]),
      mats.iron
    ),
    makeMesh(
      THREE,
      'MIX_CYL_CHUTE_RODS',
      mergeGeos(THREE, [
        cylGeo(THREE, [-0.29, 1.64, 3.01], [-0.22, 1.82, 3.22], 0.024, 8),
        cylGeo(THREE, [0.29, 1.64, 3.01], [0.22, 1.82, 3.22], 0.024, 8)
      ]),
      mats.steel
    )
  );

  const hoses = mergeGeos(THREE, [
    hoseGeo(THREE, [[-0.45, 1.06, -1.35], [-0.62, 1.48, -1.25], [-0.28, 1.86, -1.08]], 0.032, 14, 6),
    hoseGeo(THREE, [[0.45, 1.06, -1.35], [0.62, 1.48, -1.25], [0.28, 1.86, -1.08]], 0.032, 14, 6)
  ]);
  root.add(makeMesh(THREE, 'MIX_HOSES', hoses, mats.iron));

  const dMat = makeMixDecalMat(THREE, P);
  const dec = new THREE.Mesh(
    mergeGeos(THREE, [
      decalPlane(THREE, 1.15, 0.28, [0.46, 0.5, 0.98, 1], [-1.12, 1.42, -2.55], -Math.PI * 0.5),
      decalPlane(THREE, 1.15, 0.28, [0.46, 0.5, 0.98, 1], [1.12, 1.42, -2.55], Math.PI * 0.5),
      decalPlane(THREE, 1.55, 0.34, [0.02, 0.02, 0.98, 0.48], [0, 0.66, 3.49], 0)
    ]),
    dMat
  );
  dec.name = 'MIX_DECALS';
  dec.castShadow = dec.receiveShadow = false;
  root.add(dec);

  const loadMat = new THREE.MeshToonMaterial({ color: P.CONCRETE, gradientMap: mats.body.gradientMap });
  const load = makeMesh(THREE, 'MIX_LOAD_CONCRETE', new THREE.SphereGeometry(0.24, 10, 8), loadMat, [0, 1.38, 4.18]);
  load.visible = false;
  root.add(load);

  return { boomPivot, stickPivot, bucketPivot, load };
}

export function buildMixRig(THREE, mats) {
  const P = (typeof window !== 'undefined' && window.EM?.look?.PALETTE) || PALETTE;
  const root = new THREE.Group();
  root.name = 'MIX_ROOT';
  buildMixChassisAndCab(THREE, root, mats, P);
  const wh = buildMixWheels(THREE, root, mats);
  const chain = buildMixDrumChain(THREE, root, mats, P);
  return { root, ...wh, ...chain };
}

export function buildMixModule() {
  const mixSt = {
    rig: null,
    ctrlMode: 'AI',
    stage: 'HAUL_MIX',
    stageT: 0,
    pourIdx: 0,
    v: 0,
    steer: 0,
    wheelRot: 0,
    drumAngle: 0,
    drumFast: false,
    chuteYaw: 0,
    chuteDeployed: false,
    loadM3: 6.5,
    pouredTotal: 0,
    pouring: false,
    pourPulseT: 0,
    dryRisk: 0,
    aiPath: null,
    aiWpIdx: 0,
    chainIdx: 0,
    keys: {}
  };

  const normAngle = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

  function groundMix(rig) {
    const r = rig.root;
    const gy = window.EM?.phys?.groundY;
    if (!gy) return;
    const cy = Math.cos(r.rotation.y);
    const sy = Math.sin(r.rotation.y);
    const hy = [
      gy(r.position.x - 1.0 * cy - 2.35 * sy, r.position.z + 1.0 * sy - 2.35 * cy),
      gy(r.position.x + 1.0 * cy - 2.35 * sy, r.position.z - 1.0 * sy - 2.35 * cy),
      gy(r.position.x - 1.0 * cy + 2.52 * sy, r.position.z + 1.0 * sy + 2.52 * cy),
      gy(r.position.x + 1.0 * cy + 2.52 * sy, r.position.z - 1.0 * sy + 2.52 * cy)
    ];
    r.position.y = Math.max(gy(r.position.x, r.position.z), ...hy);
  }

  function stepDrive(dt, thr, str) {
    const r = mixSt.rig.root;
    mixSt.steer += (str * MIX_CFG.MAX_STEER - mixSt.steer) * Math.min(1, 6 * dt);
    const tgt = thr * MIX_CFG.MAX_V;
    const rate = thr ? (tgt * mixSt.v < 0 ? MIX_CFG.DECEL : MIX_CFG.ACCEL) : MIX_CFG.DECEL;
    mixSt.v += Math.sign(tgt - mixSt.v) * Math.min(Math.abs(tgt - mixSt.v), rate * dt);
    if (Math.abs(mixSt.v) > 0.01) {
      r.rotation.y += (mixSt.v / MIX_CFG.WB) * Math.tan(mixSt.steer) * dt;
      r.position.x -= Math.sin(r.rotation.y) * mixSt.v * dt;
      r.position.z -= Math.cos(r.rotation.y) * mixSt.v * dt;
      mixSt.wheelRot -= (mixSt.v * dt) / MIX_CFG.WHEEL_R;
    }
  }

  function driveTo(dt, tx, tz, arrR = 2.0) {
    const r = mixSt.rig.root;
    const dx = tx - r.position.x;
    const dz = tz - r.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= arrR) return true;
    const err = normAngle(Math.atan2(-dx, -dz) - r.rotation.y);
    const fwd = Math.abs(err) <= 1.8;
    let thr = fwd ? Math.min(0.85, Math.max(0.35, dist * 0.14)) : -0.45;
    let str = Math.max(-1, Math.min(1, (fwd ? err : -normAngle(err + Math.PI)) * 1.4));
    const safe = window.EM?.ai?.steerSafe?.('mix', tx, tz, thr, str);
    if (safe) { thr = safe.thr; str = safe.str; }
    stepDrive(dt, thr, str);
    return false;
  }

  function emitPourParticles(dt) {
    mixSt.pourPulseT += dt;
    if (mixSt.pourPulseT >= 0.14 && mixSt.rig?.load) {
      mixSt.pourPulseT = 0;
      const wp = mixSt.rig.load.getWorldPosition(mixSt.rig.load.position.clone());
      window.EM?.phys?.spawnFX?.(
        wp.x,
        wp.y,
        wp.z,
        (Math.random() - 0.5) * 0.9,
        -1.2,
        (Math.random() - 0.5) * 0.9,
        0.9,
        1.1,
        9.8,
        'CONCRETE'
      );
    }
  }

  function isImmobileDuringWork() {
    return mixSt.stage === 'POUR' || mixSt.pouring;
  }

  function drivePath(dt, tx, tz, arrR = 2.0, pathOpts = null) {
    const r = mixSt.rig.root;
    const dist = Math.hypot(tx - r.position.x, tz - r.position.z);
    if (dist <= arrR) {
      mixSt.aiPath = null;
      return true;
    }
    if (dist > 9.5 && window.EM?.ai?.findPath) {
      if (!mixSt.aiPath || Math.hypot(mixSt.aiPath[mixSt.aiPath.length - 1].x - tx, mixSt.aiPath[mixSt.aiPath.length - 1].z - tz) > 2.5) {
        mixSt.aiPath = window.EM.ai.findPath(r.position.x, r.position.z, tx, tz, pathOpts);
        mixSt.aiWpIdx = mixSt.aiPath.length > 1 ? 1 : 0;
      }
      const wp = mixSt.aiPath[Math.min(mixSt.aiWpIdx, mixSt.aiPath.length - 1)];
      if (wp && Math.hypot(wp.x - r.position.x, wp.z - r.position.z) <= 2.4 && mixSt.aiWpIdx < mixSt.aiPath.length - 1) {
        mixSt.aiWpIdx++;
      }
      const cur = mixSt.aiPath[Math.min(mixSt.aiWpIdx, mixSt.aiPath.length - 1)];
      if (cur) {
        driveTo(dt, cur.x, cur.z, 1.4);
        return false;
      }
    }
    mixSt.aiPath = null;
    return driveTo(dt, tx, tz, arrR);
  }

  function stepMixAI(dt) {
    mixSt.stageT += dt;
    mixSt.pouring = false;
    const r = mixSt.rig.root;
    const phaseIdx = Math.min(MIX_CFG.POUR_BY_PHASE.length - 1, Math.max(0, window.EM?.ai?.getPhase?.()?.idx || 0));
    const pourList = MIX_CFG.POUR_BY_PHASE[phaseIdx] || MIX_CFG.POUR_WPS;
    const intent = window.EM?.ai?.getIntent?.('mix');
    if (intent) {
      if (driveTo(dt, intent.tx, intent.tz, intent.arrivalR || 1.6)) {
        stepDrive(dt, 0, 0);
        if ((intent.mode === 'parade' || intent.mode === 'garage') && Number.isFinite(intent.yaw)) {
          const dy = normAngle(intent.yaw - r.rotation.y);
          r.rotation.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.8 * dt);
          if (intent.mode === 'garage') mixSt.stage = 'GARAGE_STANDBY';
        }
        mixSt.chuteDeployed = false;
        window.EM?.ai?.notifyArrived?.('mix');
      }
      return;
    }
    if (mixSt.stage === 'GARAGE_STANDBY') {
      mixSt.stage = 'LOAD_PLANT';
      mixSt.stageT = 0;
    }
    if (mixSt.stage === 'LOAD_PLANT') {
      if (drivePath(dt, MIX_CFG.PLANT_WP[0], MIX_CFG.PLANT_WP[1], 2.4)) {
        stepDrive(dt, 0, 0);
        mixSt.loadM3 = Math.min(MIX_CFG.CAP_M3, mixSt.loadM3 + 2.8 * dt);
        if (mixSt.loadM3 >= MIX_CFG.CAP_M3 - 0.05) {
          mixSt.aiPath = null;
          mixSt.stage = 'HAUL_MIX';
          mixSt.stageT = 0;
        }
      }
    } else if (mixSt.stage === 'HAUL_MIX') {
      const wp = pourList[mixSt.pourIdx % pourList.length];
      if (drivePath(dt, wp[0], wp[1], 2.4)) {
        stepDrive(dt, 0, 0);
        mixSt.aiPath = null;
        mixSt.stage = 'POUR';
        mixSt.stageT = 0;
        mixSt.chuteDeployed = true;
      }
    } else if (mixSt.stage === 'POUR') {
      stepDrive(dt, 0, 0);
      mixSt.pouring = true;
      mixSt.loadM3 = Math.max(0, mixSt.loadM3 - 1.6 * dt);
      emitPourParticles(dt);
      if (mixSt.loadM3 <= 0.1 || mixSt.stageT >= 4.5) {
        mixSt.pouring = false;
        mixSt.chuteDeployed = false;
        mixSt.pouredTotal += 3.5;
        window.EM?.workflow?.recordConcretePoured?.(3.5, r.position.x, r.position.z);
        mixSt.pourIdx++;
        mixSt.aiPath = null;
        if (phaseIdx >= 2 && phaseIdx <= 6 && mixSt.pourIdx % 2 === 1) {
          mixSt.chainIdx = 0;
          mixSt.stage = 'CITY_EXIT';
        } else {
          mixSt.stage = 'RINSE';
        }
        mixSt.stageT = 0;
      }
    } else if (mixSt.stage === 'CITY_EXIT') {
      const wp = MIX_CFG.EXIT_CHAIN[Math.min(mixSt.chainIdx, MIX_CFG.EXIT_CHAIN.length - 1)];
      const opts = mixSt.chainIdx === 0 ? { allowEastGate: true, machineId: 'mix' } : null;
      if (drivePath(dt, wp[0], wp[1], 2.4, opts) || mixSt.stageT > 10) {
        mixSt.stageT = 0;
        mixSt.aiPath = null;
        if (mixSt.chainIdx < MIX_CFG.EXIT_CHAIN.length - 1) mixSt.chainIdx++;
        else mixSt.stage = 'CITY_LOAD';
      }
    } else if (mixSt.stage === 'CITY_LOAD') {
      stepDrive(dt, 0, 0);
      mixSt.loadM3 = Math.min(MIX_CFG.CAP_M3, mixSt.loadM3 + 4.5 * dt);
      if (mixSt.stageT >= 1.8) {
        mixSt.loadM3 = MIX_CFG.CAP_M3;
        window.EM?.workflow?.recordCitySupply?.('concrete', 6.0);
        mixSt.chainIdx = 0;
        mixSt.aiPath = null;
        mixSt.stage = 'CITY_RETURN';
        mixSt.stageT = 0;
      }
    } else if (mixSt.stage === 'CITY_RETURN') {
      const wp = MIX_CFG.RETURN_CHAIN[Math.min(mixSt.chainIdx, MIX_CFG.RETURN_CHAIN.length - 1)];
      if (drivePath(dt, wp[0], wp[1], 2.4, { allowEastGate: true, machineId: 'mix' }) || mixSt.stageT > 9) {
        mixSt.stageT = 0;
        mixSt.aiPath = null;
        if (mixSt.chainIdx < MIX_CFG.RETURN_CHAIN.length - 1) mixSt.chainIdx++;
        else mixSt.stage = 'HAUL_MIX';
      }
    } else {
      if (drivePath(dt, MIX_CFG.PLANT_WP[0], MIX_CFG.PLANT_WP[1], 2.4)) {
        mixSt.aiPath = null;
        mixSt.stage = 'LOAD_PLANT';
        mixSt.stageT = 0;
      }
    }
  }

  function stepMixPlayer(dt, keys) {
    stepDrive(dt, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0));
    if (keys.KeyF) {
      keys.KeyF = false;
      mixSt.chuteDeployed = !mixSt.chuteDeployed;
    }
    if (keys.KeyR) {
      keys.KeyR = false;
      mixSt.drumFast = !mixSt.drumFast;
    }
    const r = mixSt.rig.root;
    const atCitySupply = Math.hypot(r.position.x - MIX_CFG.CITY_DEPOT[0], r.position.z - MIX_CFG.CITY_DEPOT[1]) < 7.5;
    if (keys.Space && atCitySupply) {
      mixSt.loadM3 = MIX_CFG.CAP_M3;
      mixSt.pouring = false;
      window.EM?.workflow?.recordCitySupply?.('concrete', 6.0);
      window.EM?.audio?.playSfx?.('dump');
      window.EM?.core?.emit?.('player:process', { kind: 'mix-city', machine: 'mix', work: 24 });
      window.EM?.toast?.('✅ 已在城市商砼补给站完成商砼补料！', 2400);
      keys.Space = false;
      return;
    }
    mixSt.pouring = !!(keys.Space && mixSt.loadM3 > 0.05);
    if (mixSt.pouring) {
      const prev = mixSt.loadM3;
      mixSt.loadM3 = Math.max(0, mixSt.loadM3 - 1.8 * dt);
      mixSt.pouredTotal += prev - mixSt.loadM3;
      emitPourParticles(dt);
      if (mixSt.loadM3 <= 0.05) {
        const r = mixSt.rig.root;
        window.EM?.workflow?.recordConcretePoured?.(3.5, r.position.x, r.position.z);
        mixSt.loadM3 = MIX_CFG.CAP_M3;
        window.EM?.audio?.playSfx?.('dump');
        window.EM?.core?.emit?.('player:process', { kind: 'mix-pour', machine: 'mix', work: 18 });
      }
    }
  }

  function mixUpdate(dt, keys = mixSt.keys) {
    if (!mixSt.rig) return;
    const hs = window.EM?.phys?.getHealthState?.('mix');
    if (hs?.stopped) {
      mixSt.v = 0;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    if (mixSt.ctrlMode === 'PLAYER' && keys.Escape) mixSt.ctrlMode = 'AI';
    if (mixSt.ctrlMode === 'AI') stepMixAI(dtEff);
    else stepMixPlayer(dtEff, keys);

    const spinRate = mixSt.pouring ? -2.8 : (mixSt.drumFast ? 3.2 : 1.35);
    mixSt.drumAngle = (mixSt.drumAngle + spinRate * dtEff) % (Math.PI * 200);
    mixSt.chuteYaw += ((mixSt.chuteDeployed ? 0.52 : 0) - mixSt.chuteYaw) * Math.min(1, 5 * dtEff);

    const rig = mixSt.rig;
    rig.flP.rotation.y = rig.frP.rotation.y = mixSt.steer;
    rig.frontWheels.forEach((w) => { w.rotation.x = mixSt.wheelRot; });
    const dm = new THREE.Object3D();
    rig.rearSlots.forEach((p, idx) => {
      dm.position.set(...p);
      dm.rotation.set(mixSt.wheelRot, 0, 0);
      dm.scale.set(1, 1, 1);
      dm.updateMatrix();
      rig.tireIm.setMatrixAt(idx, dm.matrix);
      rig.rimIm.setMatrixAt(idx, dm.matrix);
    });
    rig.tireIm.instanceMatrix.needsUpdate = rig.rimIm.instanceMatrix.needsUpdate = true;

    rig.stickPivot.rotation.z = mixSt.drumAngle;
    rig.bucketPivot.rotation.y = mixSt.chuteYaw;
    rig.load.visible = mixSt.pouring;
    if (mixSt.pouring) {
      const s = 0.85 + Math.sin(mixSt.drumAngle * 3.0) * 0.2;
      rig.load.scale.set(s, 1.35, s);
    }
    groundMix(rig);

    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (hm) {
      hm.dataset.mixState = JSON.stringify({
        stage: mixSt.stage,
        loadM3: +mixSt.loadM3.toFixed(2),
        pouring: mixSt.pouring,
        drumFast: mixSt.drumFast
      });
    }
  }

  function getMixGeoStats() {
    if (!mixSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    mixSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('MIX_')) nodes++;
      if (o.isMesh && o.geometry) {
        calls++;
        tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0) / 3) * (o.isInstancedMesh ? o.count : 1);
      }
    });
    return { nodes, boxParts: 0, boxRatio: 0, calls, tris: Math.round(tris) };
  }

  let THREE = null;
  return {
    create(T, mats) {
      THREE = T;
      mixSt.rig = buildMixRig(T, mats);
      mixSt.rig.root.position.set(...MIX_CFG.SPAWN);
      mixSt.rig.root.rotation.y = Math.PI * 0.25;
      const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (hm) hm.dataset.mixGeo = JSON.stringify(getMixGeoStats());
      return mixSt.rig.root;
    },
    update: mixUpdate,
    getRig: () => mixSt.rig,
    toggleControl(m) {
      mixSt.ctrlMode = m || (mixSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    },
    isImmobileDuringWork,
    isOnShuttle: () => (window.EM?.ai?.getPhase?.()?.idx || 0) < 7,
    onWallHit(nx, nz) {
      const r = mixSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * mixSt.v * nx + -Math.cos(r.rotation.y) * mixSt.v * nz < -0.02) mixSt.v = 0;
    },
    getSpeed: () => mixSt.v,
    setSpeed(v) { mixSt.v = Number(v) || 0; },
    getGeoStats: getMixGeoStats,
    getState() {
      return {
        ctrlMode: mixSt.ctrlMode,
        stage: mixSt.stage,
        loadM3: +mixSt.loadM3.toFixed(2),
        pouring: mixSt.pouring,
        chuteDeployed: mixSt.chuteDeployed,
        drumFast: mixSt.drumFast,
        pouredTotal: +mixSt.pouredTotal.toFixed(2),
        immobileDuringWork: isImmobileDuringWork()
      };
    },
    getDebug() {
      return { v: mixSt.v, steer: mixSt.steer, wheelRot: mixSt.wheelRot, drumAngle: mixSt.drumAngle, chuteYaw: mixSt.chuteYaw };
    }
  };
}
