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

const GAR_CFG = {
  SPAWN: [-23.5, 0, 6.0],
  STOPS: [[-20.0, -3.5], [-25.5, 15.5]],
  CITY_STATION: [-53.5, 1.5],
  EXIT_CHAIN: [[-27.5, 7.0], [-31.5, 7.0], [-37.5, 7.0], [-43.5, 5.5], [-49.0, 2.5], [-53.5, 1.5]],
  RETURN_CHAIN: [[-49.0, 2.5], [-43.5, 5.5], [-37.5, 7.0], [-31.5, 7.0], [-25.0, 7.0]],
  CAP_T: 8.0,
  MAX_V: 5.0,
  ACCEL: 2.8,
  BASE_DECEL: 4.2,
  MAX_STEER: 0.52,
  WHEEL_R: 0.48,
  WB: 4.25,
  STAGE_ZH: { ROUTE: '清运行驶', DEPLOY_HOPPER: '展开后装', PACK_CYCLE: '压缩装填', EXIT_TO_STATION: '出城送垃圾站', UNLOAD: '转运站倾卸', RETURN_SITE: '返场清运' }
};

function makeGarDecalMat(THREE, P) {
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
  c.strokeText('GC-120 · 12m³', 376, 64);
  c.fillText('GC-120 · 12m³', 376, 64);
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
    c.fillRect(((i * 61 + 23) % 490) + 8, ((i * 43 + 9) % 235) + 8, 5 + (i % 9), 3 + (i % 5));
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

function buildGarChassisAndCab(THREE, root, mats, P) {
  // 1. Flat-nose heavy truck cab with true hollow window openings & visible interior
  const cab = buildCabShell(
    THREE,
    {
      namePrefix: 'GAR_CAB',
      w: 2.18,
      l: 1.72,
      skirtH: 0.70,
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
    { ...mats, body: mats.cabBody || mats.body }
  );
  cab.position.set(0, 1.02, -2.38);
  root.add(cab);

  // 2. Chassis ladder rails, axles, arched mudguards, bumper, grille, steps, mirrors, tanks, exhaust
  const iron = [
    extrudeBevel(THREE, [[-3.25, 0.62], [2.72, 0.62], [2.72, 0.94], [-3.25, 0.94]], 0.22, 0.02, 'x').translate(-0.52, 0, 0),
    extrudeBevel(THREE, [[-3.25, 0.62], [2.72, 0.62], [2.72, 0.94], [-3.25, 0.94]], 0.22, 0.02, 'x').translate(0.52, 0, 0),
    extrudeBevel(THREE, [[-1.35, 0.94], [2.68, 0.94], [2.68, 1.08], [-1.35, 1.08]], 1.44, 0.018, 'x'),
    // Sculpted heavy front bumper + cowl bridge under cab apron
    extrudeBevel(THREE, [[-3.40, 0.50], [-3.14, 0.50], [-3.14, 0.88], [-3.38, 0.84], [-3.42, 0.62]], 2.22, 0.025, 'x'),
    extrudeBevel(THREE, [[-3.28, 0.86], [-3.12, 0.86], [-3.12, 1.04], [-3.28, 1.04]], 2.16, 0.015, 'x'),
    // Radiator grille bezel frame
    extrudeBevel(THREE, [[-0.78, 1.04], [0.78, 1.04], [0.78, 1.54], [-0.78, 1.54]], 0.06, 0.015, 'z').translate(0, 0, -3.26),
    // 3 solid axles
    cylGeo(THREE, [-0.96, 0.48, -2.20], [0.96, 0.48, -2.20], 0.11, 10),
    cylGeo(THREE, [-0.88, 0.48, 1.30], [0.88, 0.48, 1.30], 0.12, 10),
    cylGeo(THREE, [-0.88, 0.48, 2.42], [0.88, 0.48, 2.42], 0.12, 10),
    // Left-side compressed-air brake tanks & battery box
    cylGeo(THREE, [-0.94, 0.60, -0.82], [-0.94, 0.60, -0.22], 0.13, 10),
    cylGeo(THREE, [-0.94, 0.86, -0.82], [-0.94, 0.86, -0.22], 0.12, 10),
    extrudeBevel(THREE, [[-0.14, 0.54], [0.46, 0.54], [0.46, 0.88], [-0.14, 0.88]], 0.34, 0.02, 'x').translate(-0.92, 0, 0),
    // Right-side vertical exhaust stack & muffler barrel
    cylGeo(THREE, [0.90, 0.94, -1.36], [0.90, 2.86, -1.36], 0.055, 10),
    cylGeo(THREE, [0.90, 1.46, -1.36], [0.90, 2.24, -1.36], 0.12, 12),
    // Cab roof beacon mount
    cylGeo(THREE, [0, 2.66, -2.14], [0, 2.71, -2.14], 0.12, 10)
  ];

  const steel = [
    // Right-side diesel fuel tank & end caps
    cylGeo(THREE, [0.90, 0.68, -0.92], [0.90, 0.68, -0.08], 0.24, 14),
    // Exhaust tip & heat shield
    cylGeo(THREE, [0.90, 2.82, -1.36], [0.94, 2.98, -1.28], 0.062, 10),
    cylGeo(THREE, [0.90, 1.52, -1.36], [0.90, 2.18, -1.36], 0.135, 12)
  ];

  // 4 horizontal radiator grille bars + recessed headlight bezels + lenses
  for (let gi = 0; gi < 4; gi++) {
    steel.push(cylGeo(THREE, [-0.68, 1.12 + gi * 0.11, -3.30], [0.68, 1.12 + gi * 0.11, -3.30], 0.02, 8));
  }
  const lenses = [];
  for (const sx of [-1, 1]) {
    iron.push(
      // Front wheel arched mudguard
      extrudeBevel(
        THREE,
        [[-2.78, 0.72], [-2.52, 1.04], [-1.88, 1.04], [-1.62, 0.72], [-1.72, 0.68], [-1.94, 0.96], [-2.46, 0.96], [-2.68, 0.68]],
        0.38,
        0.015,
        'x'
      ).translate(sx * 1.02, 0, 0),
      // Rear tandem arched mudguard
      extrudeBevel(
        THREE,
        [[0.70, 0.76], [0.94, 1.05], [2.78, 1.05], [3.02, 0.76], [2.92, 0.72], [2.72, 0.98], [1.00, 0.98], [0.80, 0.72]],
        0.62,
        0.015,
        'x'
      ).translate(sx * 0.96, 0, 0),
      // Lateral 2-rail underrun protection guard
      cylGeo(THREE, [sx * 1.06, 0.48, -1.16], [sx * 1.06, 0.48, 0.56], 0.028, 8),
      cylGeo(THREE, [sx * 1.06, 0.72, -1.16], [sx * 1.06, 0.72, 0.56], 0.028, 8),
      cylGeo(THREE, [sx * 0.98, 0.46, -0.92], [sx * 0.98, 0.92, -0.92], 0.024, 8),
      cylGeo(THREE, [sx * 0.98, 0.46, 0.34], [sx * 0.98, 0.92, 0.34], 0.024, 8),
      // Cab twin boarding step brackets & side frames
      cylGeo(THREE, [sx * 1.06, 0.46, -1.78], [sx * 1.06, 1.02, -1.78], 0.022, 6),
      cylGeo(THREE, [sx * 1.06, 0.46, -1.50], [sx * 1.06, 1.02, -1.50], 0.022, 6),
      // Dual-arm main side mirror + blind-spot mirror housings
      cylGeo(THREE, [sx * 1.08, 2.38, -2.96], [sx * 1.30, 2.34, -3.12], 0.018, 6),
      cylGeo(THREE, [sx * 1.08, 1.80, -2.96], [sx * 1.30, 1.84, -3.12], 0.018, 6),
      cylGeo(THREE, [sx * 1.30, 1.76, -3.12], [sx * 1.30, 2.38, -3.12], 0.018, 6),
      extrudeBevel(THREE, [[-0.08, -0.17], [0.08, -0.17], [0.08, 0.17], [-0.08, 0.17]], 0.04, 0.012, 'z').translate(sx * 1.32, 2.16, -3.14),
      extrudeBevel(THREE, [[-0.07, -0.07], [0.07, -0.07], [0.07, 0.07], [-0.07, 0.07]], 0.035, 0.01, 'z').translate(sx * 1.32, 1.85, -3.14),
      // Headlight pocket housing
      extrudeBevel(THREE, [[-0.18, -0.09], [0.18, -0.09], [0.18, 0.09], [-0.18, 0.09]], 0.05, 0.012, 'z').translate(sx * 0.80, 0.68, -3.41)
    );
    steel.push(
      // Anti-slip boarding step treads
      extrudeBevel(THREE, [[-0.14, -0.02], [0.14, -0.02], [0.14, 0.02], [-0.14, 0.02]], 0.18, 0.008, 'x').translate(sx * 1.06, 0.48, -1.64),
      extrudeBevel(THREE, [[-0.14, -0.02], [0.14, -0.02], [0.14, 0.02], [-0.14, 0.02]], 0.18, 0.008, 'x').translate(sx * 1.06, 0.74, -1.64),
      // Mirror reflective plates
      extrudeBevel(THREE, [[-0.06, -0.14], [0.06, -0.14], [0.06, 0.14], [-0.06, 0.14]], 0.015, 0.004, 'z').translate(sx * 1.32, 2.16, -3.11),
      extrudeBevel(THREE, [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]], 0.015, 0.004, 'z').translate(sx * 1.32, 1.85, -3.11),
      // Headlight reflector rings
      cylGeo(THREE, [sx * 0.87, 0.68, -3.42], [sx * 0.87, 0.68, -3.44], 0.068, 12),
      cylGeo(THREE, [sx * 0.73, 0.68, -3.42], [sx * 0.73, 0.68, -3.44], 0.058, 12)
    );
    lenses.push(
      cylGeo(THREE, [sx * 0.87, 0.68, -3.43], [sx * 0.87, 0.68, -3.46], 0.052, 10),
      cylGeo(THREE, [sx * 0.73, 0.68, -3.43], [sx * 0.73, 0.68, -3.46], 0.044, 10)
    );
  }
  // Kerbside proximity convex mirror on front right cab brow
  iron.push(
    cylGeo(THREE, [1.06, 2.58, -2.96], [1.22, 2.66, -3.32], 0.016, 6),
    cylGeo(THREE, [1.22, 2.66, -3.32], [1.22, 2.54, -3.32], 0.085, 10)
  );

  root.add(makeMesh(THREE, 'GAR_CHASSIS_IRON', mergeGeos(THREE, iron), mats.iron));
  root.add(makeMesh(THREE, 'GAR_CHASSIS_STEEL', mergeGeos(THREE, steel), mats.steel));
  root.add(makeMesh(THREE, 'GAR_HEADLIGHTS', mergeGeos(THREE, lenses), new THREE.MeshBasicMaterial({ color: P.SKY_LOW })));
  root.add(
    makeMesh(
      THREE,
      'GAR_BEACON',
      cylGeo(THREE, [0, 2.71, -2.14], [0, 2.86, -2.14], 0.078, 12),
      new THREE.MeshToonMaterial({ color: P.UI_WARN, gradientMap: mats.body.gradientMap })
    )
  );

  // 3. Front steer wheels (single) & Rear tandem axles (dual tires with visible axial gap)
  const flP = new THREE.Group();
  const frP = new THREE.Group();
  flP.name = 'GAR_STEER_FL';
  frP.name = 'GAR_STEER_FR';
  flP.position.set(-1.02, 0.48, -2.20);
  frP.position.set(1.02, 0.48, -2.20);
  const wfl = buildDetailedWheel(THREE, { name: 'GAR_WHEEL_FL', radius: 0.48, width: 0.34, lugs: 14, dual: false, rimMat: mats.rust }, mats);
  const wfr = buildDetailedWheel(THREE, { name: 'GAR_WHEEL_FR', radius: 0.48, width: 0.34, lugs: 14, dual: false, rimMat: mats.rust }, mats);
  flP.add(wfl);
  frP.add(wfr);
  root.add(flP, frP);

  const dualSpec = (name) => ({ name, radius: 0.48, width: 0.24, lugs: 14, dual: true, dualGap: 0.08, rimMat: mats.rust });
  const wml = buildDetailedWheel(THREE, dualSpec('GAR_WHEEL_ML'), mats);
  const wmr = buildDetailedWheel(THREE, dualSpec('GAR_WHEEL_MR'), mats);
  const wrl = buildDetailedWheel(THREE, dualSpec('GAR_WHEEL_RL'), mats);
  const wrr = buildDetailedWheel(THREE, dualSpec('GAR_WHEEL_RR'), mats);
  wml.position.set(-0.96, 0.48, 1.30);
  wmr.position.set(0.96, 0.48, 1.30);
  wrl.position.set(-0.96, 0.48, 2.42);
  wrr.position.set(0.96, 0.48, 2.42);
  root.add(wml, wmr, wrl, wrr);

  return { flP, frP, wheels: [wfl, wfr, wml, wmr, wrl, wrr] };
}

function buildGarBodyAndHopper(THREE, root, mats, greenMat, dMat, P) {
  // Curved-roof sealed compactor body with 5 side ribs & top channels
  const body = [
    extrudeBevel(
      THREE,
      [[-1.24, 1.08], [2.66, 1.08], [2.66, 2.74], [2.36, 2.94], [-1.06, 2.94], [-1.24, 2.72]],
      2.26,
      0.035,
      'x'
    )
  ];
  for (let i = 0; i < 5; i++) {
    const rz = -0.82 + i * 0.78;
    body.push(extrudeBevel(THREE, [[rz - 0.07, 1.14], [rz + 0.07, 1.14], [rz + 0.07, 2.86], [rz - 0.07, 2.86]], 2.34, 0.015, 'x'));
  }
  for (const sx of [-1, 1]) {
    body.push(extrudeBevel(THREE, [[-0.95, 2.92], [2.32, 2.92], [2.32, 2.99], [-0.95, 2.99]], 0.14, 0.01, 'x').translate(sx * 0.88, 0, 0));
  }
  root.add(makeMesh(THREE, 'GAR_BODY', mergeGeos(THREE, body), greenMat));

  const pi2 = Math.PI * 0.5;
  const decals = makeMesh(
    THREE,
    'GAR_DECALS',
    mergeGeos(THREE, [
      decalPlane(THREE, 2.5, 0.44, [0, 0.5, 1, 1], [-1.185, 2.10, 0.72], -pi2),
      decalPlane(THREE, 2.5, 0.44, [0, 0.5, 1, 1], [1.185, 2.10, 0.72], pi2),
      decalPlane(THREE, 3.6, 0.12, [0, 0, 1, 0.5], [-1.185, 1.20, 0.72], -pi2),
      decalPlane(THREE, 3.6, 0.12, [0, 0, 1, 0.5], [1.185, 1.20, 0.72], pi2)
    ]),
    dMat
  );
  decals.castShadow = decals.receiveShadow = false;
  root.add(decals);

  // Articulated rear loader hopper (GAR_BOOM_PIVOT -> GAR_STICK_PIVOT -> GAR_BUCKET_PIVOT)
  const boomP = new THREE.Group();
  boomP.name = 'GAR_BOOM_PIVOT';
  boomP.position.set(0, 2.78, 2.66);

  const hopperParts = [
    // Sculpted side cheeks leaving open rear trough cavity so blade & slide are visible
    extrudeBevel(
      THREE,
      [[-0.02, 0.14], [0.84, -0.24], [1.24, -1.22], [1.14, -1.78], [0.02, -1.78], [-0.02, -0.96]],
      0.13,
      0.02,
      'x'
    ).translate(-1.04, 0, 0),
    extrudeBevel(
      THREE,
      [[-0.02, 0.14], [0.84, -0.24], [1.24, -1.22], [1.14, -1.78], [0.02, -1.78], [-0.02, -0.96]],
      0.13,
      0.02,
      'x'
    ).translate(1.04, 0, 0),
    // Upper sloped hopper roof
    extrudeBevel(THREE, [[-0.02, -0.14], [0.84, -0.34], [0.84, -0.22], [-0.02, 0.14]], 1.98, 0.02, 'x'),
    // Lower loading trough basin floor & curved lip
    extrudeBevel(
      THREE,
      [[-0.02, -1.78], [1.14, -1.78], [1.22, -1.32], [1.06, -1.30], [0.96, -1.62], [-0.02, -1.62]],
      1.98,
      0.02,
      'x'
    )
  ];
  boomP.add(makeMesh(THREE, 'GAR_HOPPER', mergeGeos(THREE, hopperParts), greenMat));

  const hopperTrim = [
    // Hydraulic locking hooks, rear operator grab rails, rear footboards & hoses
    hoseGeo(THREE, [[-0.72, 0.10, -0.28], [-0.88, -0.02, 0.25], [-0.90, -0.46, 0.48]], 0.034),
    hoseGeo(THREE, [[0.72, 0.10, -0.28], [0.88, -0.02, 0.25], [0.90, -0.46, 0.48]], 0.034)
  ];
  const tailGeos = [];
  for (const sx of [-1, 1]) {
    hopperTrim.push(
      extrudeBevel(THREE, [[-0.08, -1.36], [0.16, -1.36], [0.16, -1.24], [-0.08, -1.24]], 0.08, 0.01, 'x').translate(sx * 1.12, 0, 0),
      cylGeo(THREE, [sx * 1.08, -1.44, 1.24], [sx * 1.08, -0.32, 1.08], 0.026, 8),
      cylGeo(THREE, [sx * 1.08, -0.32, 1.08], [sx * 1.02, -0.32, 0.92], 0.026, 8),
      extrudeBevel(THREE, [[1.06, -1.79], [1.44, -1.79], [1.44, -1.72], [1.06, -1.72]], 0.38, 0.01, 'x').translate(sx * 0.78, 0, 0),
      extrudeBevel(THREE, [[-0.14, -0.055], [0.14, -0.055], [0.14, 0.055], [-0.14, 0.055]], 0.05, 0.008, 'z').translate(sx * 0.84, -1.62, 1.21)
    );
    tailGeos.push(
      extrudeBevel(THREE, [[-0.11, -0.04], [0.11, -0.04], [0.11, 0.04], [-0.11, 0.04]], 0.025, 0.004, 'z').translate(sx * 0.84, -1.62, 1.24)
    );
  }
  boomP.add(makeMesh(THREE, 'GAR_HOPPER_TRIM', mergeGeos(THREE, hopperTrim), mats.iron));
  boomP.add(makeMesh(THREE, 'GAR_TAILLIGHTS', mergeGeos(THREE, tailGeos), new THREE.MeshBasicMaterial({ color: P.RUST_DK })));

  addCyl(THREE, boomP, 'GAR_CYL_LIFT_L', [-1.06, 0.08, -0.58], [-1.06, -0.46, 0.48], 0.075, mats.iron, mats.steel);
  addCyl(THREE, boomP, 'GAR_CYL_LIFT_R', [1.06, 0.08, -0.58], [1.06, -0.46, 0.48], 0.075, mats.iron, mats.steel);

  const stickP = new THREE.Group();
  stickP.name = 'GAR_STICK_PIVOT';
  stickP.position.set(0, -0.92, 0.52);
  stickP.add(
    makeMesh(
      THREE,
      'GAR_BLADE',
      mergeGeos(THREE, [
        extrudeBevel(THREE, [[-0.24, -0.44], [0.18, -0.54], [0.22, 0.32], [-0.20, 0.36]], 1.88, 0.02, 'x'),
        extrudeBevel(THREE, [[-0.36, -0.56], [0.26, -0.56], [0.26, -0.44], [-0.36, -0.44]], 1.92, 0.015, 'x')
      ]),
      mats.rust
    )
  );
  addCyl(THREE, stickP, 'GAR_CYL_PACK', [0, 0.28, -0.52], [0, -0.05, 0.10], 0.08, mats.iron, mats.steel);

  const bp = new THREE.Group();
  bp.name = 'GAR_BUCKET_PIVOT';
  bp.position.set(0, -0.68, 0.56);
  const lBar = extrudeBevel(THREE, [[-0.08, -0.05], [0.68, -0.05], [0.74, 0.08], [-0.08, 0.08]], 0.12, 0.015, 'x');
  bp.add(
    makeMesh(
      THREE,
      'GAR_LIFTER',
      mergeGeos(THREE, [
        lBar.clone().translate(-0.56, 0, 0),
        lBar.translate(0.56, 0, 0),
        cylGeo(THREE, [-0.66, 0, 0.65], [0.66, 0, 0.65], 0.048, 8),
        cylGeo(THREE, [-0.56, 0.08, 0.65], [-0.56, 0.20, 0.62], 0.032, 6),
        cylGeo(THREE, [0.56, 0.08, 0.65], [0.56, 0.20, 0.62], 0.032, 6)
      ]),
      mats.iron
    )
  );
  const load = makeMesh(
    THREE,
    'GAR_LOAD',
    extrudeBevel(THREE, [[-0.35, -0.15], [0.35, -0.15], [0.42, 0.32], [0, 0.48], [-0.32, 0.22]], 1.56, 0.03, 'x'),
    mats.dirt,
    [0, 0.1, 0.05]
  );
  load.visible = false;
  bp.add(load);
  stickP.add(bp);
  boomP.add(stickP);
  root.add(boomP);

  return { boomPivot: boomP, stickPivot: stickP, bucketPivot: bp, load };
}

export function buildGarRig(THREE, mats) {
  const root = new THREE.Group();
  root.name = 'GAR_ROOT';
  const P = PALETTE;
  const greenMat = new THREE.MeshToonMaterial({ color: P.GREEN, gradientMap: mats.body.gradientMap });
  const dMat = makeGarDecalMat(THREE, P);
  const base = buildGarChassisAndCab(THREE, root, mats, P);
  const rear = buildGarBodyAndHopper(THREE, root, mats, greenMat, dMat, P);
  return { root, turret: root, ...base, ...rear };
}

export function buildGarModule() {
  const garSt = {
    rig: null,
    ctrlMode: 'AI',
    stage: 'ROUTE',
    stageT: 0,
    stopIdx: 0,
    stopsDone: 0,
    v: 0,
    steer: 0,
    wheelRot: 0,
    deployed: false,
    hopperAng: 0,
    packPhase: 0,
    lifterAng: 0,
    rawM3: 0,
    packedM3: 0,
    massT: 0,
    density: 0.5,
    chainIdx: 0,
    aiPath: null,
    aiWpIdx: 0,
    keys: {}
  };

  function isImmobileDuringWork() {
    return garSt.stage === 'PACK_CYCLE';
  }

  function groundGar(rig) {
    const r = rig.root;
    const w = window.EM.world;
    if (!w?.sampleHeight) return;
    if (r.position.x >= -35.5) {
      window.EM?.phys?.clampToSite?.(r.position);
    } else {
      r.position.x = Math.max(-60.5, r.position.x);
      r.position.z = r.position.x < -39.8
        ? Math.max(-5.5, Math.min(13.5, r.position.z))
        : Math.max(4.4, Math.min(9.6, r.position.z));
    }
    const yaw = r.rotation.y;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const pts = [[-1.02, -2.20], [1.02, -2.20], [-0.96, 2.42], [0.96, 2.42]];
    const hy = pts.map(([lx, lz]) => w.sampleHeight(r.position.x + lx * cy + lz * sy, r.position.z - lx * sy + lz * cy));
    const pitch = Math.max(-0.35, Math.min(0.35, Math.atan2((hy[0] + hy[1] - hy[2] - hy[3]) * 0.5, 4.62)));
    const roll = Math.max(-0.32, Math.min(0.32, Math.atan2((hy[1] + hy[3] - hy[0] - hy[2]) * 0.5, 2.0)));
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

  function stepGarDrive(dt, thr, strCmd) {
    const r = garSt.rig.root;
    const decel = GAR_CFG.BASE_DECEL / (1 + 0.65 * (garSt.massT / GAR_CFG.CAP_T));
    garSt.steer = Math.max(
      -GAR_CFG.MAX_STEER,
      Math.min(GAR_CFG.MAX_STEER, garSt.steer + (strCmd * GAR_CFG.MAX_STEER - garSt.steer) * Math.min(1, 3.2 * dt))
    );
    if (thr !== 0) {
      garSt.v = Math.max(
        -GAR_CFG.MAX_V * 0.5,
        Math.min(GAR_CFG.MAX_V, garSt.v + thr * (garSt.v * thr < 0 ? decel : GAR_CFG.ACCEL) * dt)
      );
    } else {
      const d = decel * dt;
      garSt.v = Math.abs(garSt.v) <= d ? 0 : garSt.v - Math.sign(garSt.v) * d;
    }
    if (Math.abs(garSt.v) > 0.01) {
      r.rotation.y += ((garSt.v * Math.tan(garSt.steer)) / GAR_CFG.WB) * dt;
      r.position.x -= Math.sin(r.rotation.y) * garSt.v * dt;
      r.position.z -= Math.cos(r.rotation.y) * garSt.v * dt;
      garSt.wheelRot -= (garSt.v * dt) / GAR_CFG.WHEEL_R;
    }
  }

  function garAvoidSteer() {
    const r = garSt.rig.root;
    for (const id of ['exc', 'loa', 'drl']) {
      const p = window.EM.machines[id]?.getRig?.()?.root?.position;
      if (p && Math.hypot(r.position.x - p.x, r.position.z - p.z) < 7.6) {
        let e = Math.atan2(-(r.position.x - p.x), -(r.position.z - p.z)) - r.rotation.y;
        while (e > Math.PI) e -= Math.PI * 2;
        while (e < -Math.PI) e += Math.PI * 2;
        return Math.max(-1, Math.min(1, e * 1.8));
      }
    }
    return null;
  }

  function stepGarAI(dt) {
    garSt.stageT += dt;
    const r = garSt.rig.root;
    const intent = window.EM?.ai?.getIntent?.('gar');
    if (intent) {
      if (isImmobileDuringWork()) {
        if (intent.mode !== 'zone') {
          garSt.deployed = false;
          garSt.stage = 'ROUTE';
          garSt.stageT = 0;
          stepGarDrive(dt, 0, 0);
          return;
        }
      } else {
        garSt.deployed = false;
        garSt.hopperAng += -garSt.hopperAng * 4 * dt;
        garSt.lifterAng += -garSt.lifterAng * 4 * dt;
        const dist = Math.hypot(intent.tx - r.position.x, intent.tz - r.position.z);
        const arrR = intent.arrivalR || 1.2;
        if (dist <= arrR) {
          stepGarDrive(dt, 0, 0);
          if ((intent.mode === 'parade' || intent.mode === 'garage') && Number.isFinite(intent.yaw)) {
            let dy = intent.yaw - r.rotation.y;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            r.rotation.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.8 * dt);
            if (intent.mode === 'garage') garSt.stage = 'GARAGE_STANDBY';
          }
          window.EM?.ai?.notifyArrived?.('gar');
          return;
        }
        let err = Math.atan2(-(intent.tx - r.position.x), -(intent.tz - r.position.z)) - r.rotation.y;
        while (err > Math.PI) err -= Math.PI * 2;
        while (err < -Math.PI) err += Math.PI * 2;
        let thr = 0;
        let str = 0;
        if (Math.abs(err) > 1.55) {
          let bErr = err + (err > 0 ? -Math.PI : Math.PI);
          while (bErr > Math.PI) bErr -= Math.PI * 2;
          while (bErr < -Math.PI) bErr += Math.PI * 2;
          thr = -0.52;
          str = -Math.max(-1, Math.min(1, bErr * 1.6));
        } else {
          str = Math.max(-1, Math.min(1, err * 1.8));
          thr = dist > 3.5 ? 0.78 : 0.42;
        }
        const safe = window.EM?.ai?.steerSafe?.('gar', intent.tx, intent.tz, thr, str);
        if (safe) { thr = safe.thr; str = safe.str; }
        stepGarDrive(dt, thr, str);
        return;
      }
    }
    if (garSt.stage === 'GARAGE_STANDBY') {
      garSt.stage = 'ROUTE';
      garSt.stageT = 0;
    }
    const phaseIdx = window.EM?.ai?.getPhase?.()?.idx || 0;
    const bldDebrisWp = (phaseIdx >= 4 && phaseIdx <= 5) ? [18.5, 3.5] : [-20.0, -3.5];
    const activeStop = garSt.stopIdx === 0 ? bldDebrisWp : GAR_CFG.STOPS[1];
    let thr = 0;
    let str = 0;
    const driveTowards = (tx, tz, useAstar = false) => {
      let wx = tx;
      let wz = tz;
      const distGoal = Math.hypot(tx - r.position.x, tz - r.position.z);
      if (useAstar && distGoal > 9.0 && window.EM?.ai?.findPath) {
        if (!garSt.aiPath || Math.hypot(garSt.aiPath[garSt.aiPath.length - 1].x - tx, garSt.aiPath[garSt.aiPath.length - 1].z - tz) > 2.5) {
          garSt.aiPath = window.EM.ai.findPath(r.position.x, r.position.z, tx, tz, { allowWestGate: true });
          garSt.aiWpIdx = garSt.aiPath.length > 1 ? 1 : 0;
        }
        const wp = garSt.aiPath[Math.min(garSt.aiWpIdx, garSt.aiPath.length - 1)];
        if (wp && Math.hypot(wp.x - r.position.x, wp.z - r.position.z) <= 2.3 && garSt.aiWpIdx < garSt.aiPath.length - 1) {
          garSt.aiWpIdx++;
        }
        const cur = garSt.aiPath[Math.min(garSt.aiWpIdx, garSt.aiPath.length - 1)];
        if (cur) { wx = cur.x; wz = cur.z; }
      }
      let err = Math.atan2(-(wx - r.position.x), -(wz - r.position.z)) - r.rotation.y;
      while (err > Math.PI) err -= Math.PI * 2;
      while (err < -Math.PI) err += Math.PI * 2;
      const dist = Math.hypot(wx - r.position.x, wz - r.position.z);
      if (Math.abs(err) > 1.65) {
        let bErr = err + (err > 0 ? -Math.PI : Math.PI);
        while (bErr > Math.PI) bErr -= Math.PI * 2;
        while (bErr < -Math.PI) bErr += Math.PI * 2;
        thr = -0.52;
        str = -Math.max(-1, Math.min(1, bErr * 1.6));
      } else {
        str = (useAstar ? null : garAvoidSteer()) ?? Math.max(-1, Math.min(1, err * 1.8));
        thr = dist > 3.5 ? 0.85 : 0.48;
      }
      const safe = window.EM?.ai?.steerSafe?.('gar', wx, wz, thr, str);
      if (safe) { thr = safe.thr; str = safe.str; }
      return distGoal;
    };

    if (garSt.stage === 'ROUTE') {
      garSt.deployed = false;
      garSt.hopperAng += -garSt.hopperAng * 4 * dt;
      garSt.lifterAng += -garSt.lifterAng * 4 * dt;
      const dist = driveTowards(activeStop[0], activeStop[1], true);
      if (dist <= 2.2 || garSt.stageT > 11) {
        garSt.aiPath = null;
        garSt.stage = 'DEPLOY_HOPPER';
        garSt.stageT = 0;
      }
    } else if (garSt.stage === 'DEPLOY_HOPPER') {
      garSt.deployed = true;
      garSt.lifterAng = Math.sin(Math.min(1, garSt.stageT / 1.1) * Math.PI) * 0.9;
      if (garSt.stageT >= 1.2) {
        if (garSt.stopIdx === 0) window.EM?.workflow?.consumeDebris?.(4.0);
        else window.EM?.workflow?.consumeWaste?.(6.0);
        garSt.rawM3 = Math.min(24, garSt.rawM3 + 6.0);
        garSt.stage = 'PACK_CYCLE';
        garSt.stageT = 0;
      }
    } else if (garSt.stage === 'PACK_CYCLE') {
      garSt.packPhase += 3.5 * dt;
      garSt.packedM3 = +(garSt.rawM3 * 0.5).toFixed(2);
      garSt.massT = Math.min(GAR_CFG.CAP_T, +(garSt.packedM3 * 0.65).toFixed(2));
      garSt.density = Math.min(1, 0.5 + (garSt.packedM3 / 12) * 0.5);
      if (garSt.stageT >= 1.6) {
        garSt.stopsDone++;
        if (garSt.stopIdx === 0 && garSt.packedM3 < 10) {
          garSt.stopIdx = 1;
          garSt.aiPath = null;
          garSt.stage = 'ROUTE';
        } else {
          garSt.chainIdx = 0;
          garSt.aiPath = null;
          garSt.stage = 'EXIT_TO_STATION';
        }
        garSt.stageT = 0;
      }
    } else if (garSt.stage === 'EXIT_TO_STATION') {
      garSt.deployed = false;
      garSt.hopperAng += -garSt.hopperAng * 4 * dt;
      const wp = GAR_CFG.EXIT_CHAIN[Math.min(garSt.chainIdx, GAR_CFG.EXIT_CHAIN.length - 1)];
      const dist = driveTowards(wp[0], wp[1], garSt.chainIdx === 0);
      if (dist <= 2.3 || garSt.stageT > 8) {
        garSt.stageT = 0;
        if (garSt.chainIdx < GAR_CFG.EXIT_CHAIN.length - 1) {
          garSt.chainIdx++;
        } else {
          garSt.stage = 'UNLOAD';
        }
      }
    } else if (garSt.stage === 'UNLOAD') {
      garSt.hopperAng += (0.68 - garSt.hopperAng) * 4 * dt;
      if (garSt.stageT >= 1.8) {
        window.EM?.workflow?.recordCityDisposal?.(garSt.massT || 5.0);
        garSt.rawM3 = 0;
        garSt.packedM3 = 0;
        garSt.massT = 0;
        garSt.density = 0.5;
        garSt.stopIdx = 0;
        garSt.chainIdx = 0;
        garSt.stage = 'RETURN_SITE';
        garSt.stageT = 0;
      }
    } else {
      garSt.hopperAng += -garSt.hopperAng * 4 * dt;
      const wp = GAR_CFG.RETURN_CHAIN[Math.min(garSt.chainIdx, GAR_CFG.RETURN_CHAIN.length - 1)];
      const dist = driveTowards(wp[0], wp[1], false);
      if (dist <= 2.4 || garSt.stageT > 8) {
        garSt.stageT = 0;
        if (garSt.chainIdx < GAR_CFG.RETURN_CHAIN.length - 1) {
          garSt.chainIdx++;
        } else {
          garSt.aiPath = null;
          garSt.stage = 'ROUTE';
        }
      }
    }
    stepGarDrive(dt, thr, str);
  }

  function stepGarPlayer(dt, keys) {
    stepGarDrive(dt, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0));
    if (keys.KeyF) {
      keys.KeyF = false;
      garSt.deployed = !garSt.deployed;
    }
    garSt.hopperAng += ((garSt.deployed ? 0.35 : 0) - garSt.hopperAng) * 4 * dt;
    const r = garSt.rig.root;
    const atCityStation = Math.hypot(r.position.x - GAR_CFG.CITY_STATION[0], r.position.z - GAR_CFG.CITY_STATION[1]) < 7.5;
    if (keys.Space && atCityStation && (garSt.packedM3 > 0.2 || garSt.deployed)) {
      const disposedMass = garSt.massT || 4.0;
      garSt.rawM3 = 0;
      garSt.packedM3 = 0;
      garSt.massT = 0;
      garSt.density = 0.5;
      garSt.stopsDone++;
      window.EM?.workflow?.recordCityDisposal?.(disposedMass);
      window.EM.audio?.playSfx?.('dump');
      window.EM.core.emit('player:process', { kind: 'gar-city', machine: 'gar', work: 28 });
      window.EM?.toast?.('✅ 已在城市边缘垃圾转运站完成倾倒！', 2400);
      keys.Space = false;
      return;
    }
    if (keys.Space && garSt.deployed) {
      const prevRaw = garSt.rawM3;
      garSt.packPhase += 4 * dt;
      garSt.rawM3 = Math.min(24, garSt.rawM3 + 2.4 * dt);
      garSt.packedM3 = +(garSt.rawM3 * 0.5).toFixed(2);
      garSt.massT = +(garSt.packedM3 * 0.65).toFixed(2);
      garSt.density = Math.min(1, 0.5 + (garSt.packedM3 / 12) * 0.5);
      if (prevRaw < 24 && garSt.rawM3 >= 24) {
        garSt.stopsDone++;
        window.EM.audio?.playSfx?.('pack');
        window.EM.core.emit('player:process', { kind: 'gar-stop', machine: 'gar', work: 22 });
      }
    }
  }

  function garUpdate(dt, keys = garSt.keys) {
    if (!garSt.rig) return;
    const hs = window.EM?.phys?.getHealthState?.('gar');
    if (hs?.stopped) {
      garSt.v = 0;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    if (garSt.ctrlMode === 'PLAYER' && keys.Escape) garSt.ctrlMode = 'AI';
    if (garSt.ctrlMode === 'AI') stepGarAI(dtEff);
    else stepGarPlayer(dtEff, keys);

    const rig = garSt.rig;
    rig.flP.rotation.y = rig.frP.rotation.y = garSt.steer;
    rig.wheels.forEach((w) => {
      w.rotation.x = garSt.wheelRot;
    });
    rig.boomPivot.rotation.x = -garSt.hopperAng;
    rig.stickPivot.position.z = 0.52 - Math.sin(garSt.packPhase) * 0.35;
    rig.bucketPivot.rotation.x = garSt.lifterAng;
    rig.load.visible = garSt.deployed || garSt.packedM3 > 0.2;
    groundGar(rig);

    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (hm) {
      hm.dataset.garState = JSON.stringify({
        stage: garSt.stage,
        massT: garSt.massT,
        packedM3: garSt.packedM3,
        density: +garSt.density.toFixed(2),
        stopsDone: garSt.stopsDone
      });
    }
  }

  function getGarGeoStats() {
    if (!garSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    garSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('GAR_')) nodes++;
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
      garSt.rig = buildGarRig(THREE, mats);
      garSt.rig.root.position.set(...GAR_CFG.SPAWN);
      garSt.rig.root.rotation.y = Math.PI;
      const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (hm) hm.dataset.garGeo = JSON.stringify(getGarGeoStats());
      return garSt.rig.root;
    },
    update: garUpdate,
    getRig() {
      return garSt.rig;
    },
    toggleControl(m) {
      garSt.ctrlMode = m || (garSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    },
    isImmobileDuringWork,
    isOnShuttle: () => (window.EM?.ai?.getPhase?.()?.idx || 0) < 7,
    onWallHit(nx, nz) {
      const r = garSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * garSt.v * nx + -Math.cos(r.rotation.y) * garSt.v * nz < -0.02) garSt.v = 0;
    },
    getSpeed() {
      return garSt.v;
    },
    setSpeed(v) {
      garSt.v = Number(v) || 0;
    },
    getGeoStats: getGarGeoStats,
    getState() {
      return {
        ctrlMode: garSt.ctrlMode,
        stage: garSt.stage,
        massT: garSt.massT,
        packedM3: garSt.packedM3,
        density: garSt.density,
        stopsDone: garSt.stopsDone,
        immobileDuringWork: isImmobileDuringWork()
      };
    },
    getDebug() {
      return { v: garSt.v, steer: garSt.steer, wheelRot: garSt.wheelRot, massT: garSt.massT, density: garSt.density };
    }
  };
}
