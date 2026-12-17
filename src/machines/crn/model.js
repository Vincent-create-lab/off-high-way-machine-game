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

const CRN_CFG = {
  SPAWN: [26.8, 0, -2.2],
  YAW0: 0,
  BEAM_T: 12.0,
  MAX_V: 3.2,
  WHEEL_R: 0.50,
  PADS: {
    west_rebar: { x: -20.5, z: -11.0, yaw: 0, pickSlew: 1.45, placeSlew: -1.45, tele: 3.5, label: '西侧钢筋区→主体钢柱' },
    se_hall: { x: 26.8, z: -2.2, yaw: 0, pickSlew: -1.4, placeSlew: 0.72, tele: 3.6, label: '东南工位→主体屋架' },
    south_canopy: { x: 16.8, z: 3.2, yaw: 0, pickSlew: -1.35, placeSlew: 0.75, tele: 3.4, label: '入口雨棚与幕墙吊装' },
    east_dock: { x: 32.9, z: -12.8, yaw: 0, pickSlew: -1.5, placeSlew: 1.45, tele: 3.0, label: '东侧月台与屋面设备吊装' }
  },
  PHASE_PADS: [
    ['se_hall', 'west_rebar'],
    ['se_hall', 'west_rebar'],
    ['se_hall', 'west_rebar'],
    ['se_hall', 'west_rebar'],
    ['se_hall', 'east_dock', 'south_canopy', 'west_rebar'],
    ['south_canopy', 'se_hall', 'east_dock', 'west_rebar'],
    ['south_canopy', 'se_hall']
  ],
  STAGE_ZH: {
    GARAGE_STANDBY: '车库待机',
    DEPLOY_OUTRIGGERS: '伸展支腿',
    SLEW_PICK: '回转取梁',
    HOIST_SWING: '起吊就位',
    PLACE_BEAM: '落钩安装',
    RETURN: '空钩复位',
    RETRACT_MOVE: '收腿转场',
    TRAVEL_PAD: '移位换跨'
  }
};

function crnBakeColor(THREE, geo, hex) {
  const ng = geo.index ? geo.toNonIndexed() : geo;
  if (ng !== geo) geo.dispose();
  const n = ng.attributes.position.count;
  const c = new Float32Array(n * 3);
  const tmp = new THREE.Color(hex);
  for (let i = 0; i < n; i++) {
    c[i * 3] = tmp.r;
    c[i * 3 + 1] = tmp.g;
    c[i * 3 + 2] = tmp.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return ng;
}

function makeCrnDecalMat(THREE, P) {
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
  c.strokeText('TC-500 · 50t', 376, 64);
  c.fillText('TC-500 · 50t', 376, 64);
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
    c.fillRect(((i * 59 + 29) % 490) + 8, ((i * 37 + 17) % 235) + 8, 5 + (i % 9), 3 + (i % 5));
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

function buildCrnCarrier(THREE, root, mats, P) {
  // Lower heavy carrier chassis, 4 axles, arched wheel-well fenders, bumper, grille, outrigger sleeves
  const iron = [
    extrudeBevel(THREE, [[-3.72, 0.62], [3.48, 0.62], [3.48, 0.98], [-3.72, 0.98]], 2.16, 0.03, 'x'),
    // Heavy front bumper + grille frame
    extrudeBevel(THREE, [[-3.90, 0.48], [-3.64, 0.48], [-3.64, 0.94], [-3.90, 0.86]], 2.24, 0.025, 'x'),
    extrudeBevel(THREE, [[-0.78, 1.02], [0.78, 1.02], [0.78, 1.44], [-0.78, 1.44]], 0.06, 0.015, 'z').translate(0, 0, -3.76),
    // Slew ring turret pedestal
    cylGeo(THREE, [0, 0.98, 0.35], [0, 1.26, 0.35], 0.96, 18),
    // Fixed outrigger housing sleeves at front & rear
    extrudeBevel(THREE, [[-0.24, 0.54], [0.24, 0.54], [0.24, 0.92], [-0.24, 0.92]], 2.22, 0.02, 'x').rotateY(Math.PI * 0.5).translate(0, 0, -1.85),
    extrudeBevel(THREE, [[-0.24, 0.54], [0.24, 0.54], [0.24, 0.92], [-0.24, 0.92]], 2.22, 0.02, 'x').rotateY(Math.PI * 0.5).translate(0, 0, 1.90),
    // Toolboxes & air brake tanks
    extrudeBevel(THREE, [[-0.45, 0.54], [0.45, 0.54], [0.45, 0.90], [-0.45, 0.90]], 0.36, 0.015, 'x').translate(-1.02, 0, 0.05),
    cylGeo(THREE, [0.96, 0.64, -0.35], [0.96, 0.64, 0.35], 0.13, 10),
    cylGeo(THREE, [0.96, 0.86, -0.35], [0.96, 0.86, 0.35], 0.12, 10)
  ];
  for (const az of [-2.6, -1.1, 1.2, 2.55]) {
    iron.push(cylGeo(THREE, [-1.14, 0.50, az], [1.14, 0.50, az], 0.12, 8));
    for (const sx of [-1, 1]) {
      iron.push(
        extrudeBevel(
          THREE,
          [[az - 0.56, 0.72], [az - 0.34, 1.04], [az + 0.34, 1.04], [az + 0.56, 0.72], [az + 0.46, 0.68], [az + 0.28, 0.96], [az - 0.28, 0.96], [az - 0.46, 0.68]],
          0.38,
          0.015,
          'x'
        ).translate(sx * 1.12, 0, 0)
      );
    }
  }
  for (let gi = 0; gi < 3; gi++) {
    iron.push(cylGeo(THREE, [-0.68, 1.10 + gi * 0.11, -3.80], [0.68, 1.10 + gi * 0.11, -3.80], 0.02, 8));
  }
  const headLenses = [];
  const tailLenses = [];
  for (const sx of [-1, 1]) {
    iron.push(
      // Mirror arms + housings
      cylGeo(THREE, [sx * 1.10, 1.98, -3.48], [sx * 1.32, 1.96, -3.60], 0.018, 6),
      cylGeo(THREE, [sx * 1.10, 1.56, -3.48], [sx * 1.32, 1.58, -3.60], 0.018, 6),
      extrudeBevel(THREE, [[-0.07, -0.15], [0.07, -0.15], [0.07, 0.15], [-0.07, 0.15]], 0.04, 0.01, 'z').translate(sx * 1.33, 1.77, -3.61),
      // Boarding steps behind front axle
      extrudeBevel(THREE, [[-0.14, -0.02], [0.14, -0.02], [0.14, 0.02], [-0.14, 0.02]], 0.16, 0.008, 'x').translate(sx * 1.08, 0.56, -2.02),
      extrudeBevel(THREE, [[-0.14, -0.02], [0.14, -0.02], [0.14, 0.02], [-0.14, 0.02]], 0.16, 0.008, 'x').translate(sx * 1.08, 0.80, -2.02),
      // Headlight & taillight housings
      extrudeBevel(THREE, [[-0.16, -0.08], [0.16, -0.08], [0.16, 0.08], [-0.16, 0.08]], 0.05, 0.01, 'z').translate(sx * 0.84, 0.68, -3.89),
      extrudeBevel(THREE, [[-0.14, -0.06], [0.14, -0.06], [0.14, 0.06], [-0.14, 0.06]], 0.05, 0.01, 'z').translate(sx * 0.88, 0.78, 3.49)
    );
    headLenses.push(
      cylGeo(THREE, [sx * 0.90, 0.68, -3.90], [sx * 0.90, 0.68, -3.93], 0.048, 10),
      cylGeo(THREE, [sx * 0.78, 0.68, -3.90], [sx * 0.78, 0.68, -3.93], 0.042, 10)
    );
    tailLenses.push(extrudeBevel(THREE, [[-0.11, -0.04], [0.11, -0.04], [0.11, 0.04], [-0.11, 0.04]], 0.02, 0.004, 'z').translate(sx * 0.88, 0.78, 3.52));
  }
  root.add(makeMesh(THREE, 'CRN_CARRIER_IRON', mergeGeos(THREE, iron), mats.iron));
  root.add(makeMesh(THREE, 'CRN_HEADLIGHTS', mergeGeos(THREE, headLenses), new THREE.MeshBasicMaterial({ color: P.SKY_LOW })));
  root.add(makeMesh(THREE, 'CRN_TAILLIGHTS', mergeGeos(THREE, tailLenses), new THREE.MeshBasicMaterial({ color: P.RUST_DK })));

  // Lower carrier panoramic cab (#1 fix: hollow openings + transparent glass + visible dual seats & wheel)
  const lowCab = buildCabShell(
    THREE,
    {
      namePrefix: 'CRN_CAB',
      w: 2.22,
      l: 1.48,
      skirtH: 0.48,
      cabH: 1.18,
      rakeFront: 0.22,
      rakeBack: 0.04,
      pillarR: 0.04,
      frontWipers: 2,
      steeringType: 'wheel',
      dualSeat: true,
      sunVisor: true
    },
    mats
  );
  lowCab.position.set(0, 0.98, -2.98);
  root.add(lowCab);

  // Mechanical 2-stage H-type outriggers (#5 fix: rigid translation via InstancedMesh, zero scale.x stretching!)
  const beamGeo = mergeGeos(THREE, [
    extrudeBevel(THREE, [[0, -0.11], [1.18, -0.11], [1.18, 0.11], [0, 0.11]], 0.28, 0.015, 'x'),
    cylGeo(THREE, [1.08, -0.22, 0], [1.08, 0.24, 0], 0.125, 12)
  ]);
  const jackGeo = mergeGeos(THREE, [
    cylGeo(THREE, [1.08, -0.44, 0], [1.08, 0.04, 0], 0.075, 10),
    cylGeo(THREE, [1.08, -0.50, 0], [1.08, -0.42, 0], 0.28, 8)
  ]);
  const outBeams = new THREE.InstancedMesh(beamGeo, mats.bodyDk, 4);
  const outJacks = new THREE.InstancedMesh(jackGeo, mats.steel, 4);
  outBeams.name = 'CRN_OUT_BEAMS';
  outJacks.name = 'CRN_OUT_JACKS';
  outBeams.castShadow = outBeams.receiveShadow = true;
  outJacks.castShadow = outJacks.receiveShadow = true;
  const d = new THREE.Object3D();
  const outSlots = [
    { sx: -1, z: -1.85 },
    { sx: 1, z: -1.85 },
    { sx: -1, z: 1.90 },
    { sx: 1, z: 1.90 }
  ];
  outSlots.forEach((s, i) => {
    d.position.set(s.sx * 0.12, 0.72, s.z);
    d.rotation.set(0, s.sx < 0 ? Math.PI : 0, 0);
    d.scale.set(1, 1, 1);
    d.updateMatrix();
    outBeams.setMatrixAt(i, d.matrix);
    outJacks.setMatrixAt(i, d.matrix);
  });
  outBeams.instanceMatrix.needsUpdate = outJacks.instanceMatrix.needsUpdate = true;
  outBeams.computeBoundingSphere();
  outJacks.computeBoundingSphere();
  root.add(outBeams, outJacks);

  // 4-axle 8 detailed wheels (InstancedMesh built from buildDetailedWheel)
  const wSample = buildDetailedWheel(THREE, { name: 'CRN_W', radius: 0.50, width: 0.34, lugs: 14, dual: false, rimMat: mats.rust }, mats);
  const tireGeo = wSample.getObjectByName('CRN_W_TIRE').geometry;
  const rimGeo = wSample.getObjectByName('CRN_W_RIM').geometry;
  const tireIm = new THREE.InstancedMesh(tireGeo, mats.iron, 8);
  const rimIm = new THREE.InstancedMesh(rimGeo, mats.rust, 8);
  tireIm.name = 'CRN_WHEELS_TIRE';
  rimIm.name = 'CRN_WHEELS_RIM';
  tireIm.castShadow = tireIm.receiveShadow = true;
  rimIm.castShadow = rimIm.receiveShadow = true;
  let wi = 0;
  for (const z of [-2.6, -1.1, 1.2, 2.55]) {
    for (const x of [-1.14, 1.14]) {
      d.position.set(x, 0.50, z);
      d.rotation.set(0, 0, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      tireIm.setMatrixAt(wi, d.matrix);
      rimIm.setMatrixAt(wi, d.matrix);
      wi++;
    }
  }
  tireIm.instanceMatrix.needsUpdate = rimIm.instanceMatrix.needsUpdate = true;
  tireIm.computeBoundingSphere();
  rimIm.computeBoundingSphere();
  root.add(tireIm, rimIm);

  return { outBeams, outJacks, outD: d, outSlots, tireIm, rimIm };
}

function buildCrnUpper(THREE, root, mats, dMat, P) {
  const turret = new THREE.Group();
  turret.name = 'CRN_TURRET';
  turret.position.set(0, 1.26, 0.35);

  const deck = extrudeBevel(THREE, [[-1.12, -1.35], [1.12, -1.35], [1.18, 2.1], [-1.18, 2.1]], 0.3, 0.025, 'y');
  const uBox = extrudeBevel(THREE, [[-0.45, 0.34], [1.92, 0.34], [2.02, 1.22], [-0.42, 1.22]], 1.28, 0.03, 'x').translate(0.45, 0, 0);
  turret.add(makeMesh(THREE, 'CRN_UPPER_BODY', mergeGeos(THREE, [deck, uBox]), mats.body));
  turret.add(
    makeMesh(
      THREE,
      'CRN_COUNTERWEIGHT',
      extrudeBevel(THREE, [[-1.18, 1.6], [1.18, 1.6], [1.18, 2.32], [0.75, 2.56], [-0.75, 2.56], [-1.18, 2.32]], 0.98, 0.04, 'y'),
      mats.bodyDk,
      [0, 0.68, 0]
    )
  );

  // Upper panoramic operator cab with skylight (#1 fix)
  const upCab = buildCabShell(
    THREE,
    {
      namePrefix: 'CRN_UCAB',
      w: 0.96,
      l: 1.54,
      skirtH: 0.46,
      cabH: 1.56,
      rakeFront: 0.24,
      rakeBack: 0.04,
      pillarR: 0.036,
      frontWipers: 1,
      steeringType: 'sticks',
      dualSeat: false,
      skylight: true,
      sunVisor: false
    },
    mats
  );
  upCab.position.set(-0.68, 0.34, -0.22);
  turret.add(upCab);

  const iron = [
    cylGeo(THREE, [0.1, 1.26, 1.3], [0.85, 1.26, 1.3], 0.34, 14),
    cylGeo(THREE, [0.75, 1.18, 1.2], [0.78, 1.92, 1.3], 0.09, 8),
    cylGeo(THREE, [-1.08, 1.56, 0.2], [-1.08, 1.56, 1.8], 0.03, 6),
    cylGeo(THREE, [1.08, 1.56, 0.2], [1.08, 1.56, 1.8], 0.03, 6),
    cylGeo(THREE, [-1.08, 1.22, 0.5], [-1.08, 1.56, 0.5], 0.025, 6),
    cylGeo(THREE, [-1.08, 1.22, 1.5], [-1.08, 1.56, 1.5], 0.025, 6),
    cylGeo(THREE, [1.08, 1.22, 0.5], [1.08, 1.56, 0.5], 0.025, 6),
    cylGeo(THREE, [1.08, 1.22, 1.5], [1.08, 1.56, 1.5], 0.025, 6)
  ];
  turret.add(makeMesh(THREE, 'CRN_UPPER_IRON', mergeGeos(THREE, iron), mats.iron));
  turret.add(
    makeMesh(
      THREE,
      'CRN_BEACON',
      cylGeo(THREE, [-0.68, 1.90, 0.14], [-0.68, 2.06, 0.14], 0.075, 10),
      new THREE.MeshToonMaterial({ color: P.UI_WARN, gradientMap: mats.body.gradientMap })
    )
  );

  const pi2 = Math.PI * 0.5;
  const dt = makeMesh(
    THREE,
    'CRN_DECALS_TURRET',
    mergeGeos(THREE, [
      decalPlane(THREE, 1.4, 0.34, [0.5, 0.5, 1, 1], [1.126, 0.78, 0.72], pi2),
      decalPlane(THREE, 1.4, 0.34, [0.5, 0.5, 1, 1], [-1.186, 0.78, 0.72], -pi2),
      decalPlane(THREE, 1.42, 0.14, [0, 0, 1, 0.5], [0, 0.36, 2.58], 0)
    ]),
    dMat
  );
  dt.castShadow = dt.receiveShadow = false;
  turret.add(dt);

  // Multi-section telescopic boom + 4-strand rope + sheave block C-hook
  const boomP = new THREE.Group();
  boomP.name = 'CRN_BOOM_PIVOT';
  boomP.position.set(0.18, 1.05, 0.85);
  boomP.add(
    makeMesh(
      THREE,
      'CRN_BOOM',
      mergeGeos(THREE, [
        extrudeBevel(THREE, [[0.32, -0.28], [-7.4, -0.22], [-7.4, 0.24], [0.32, 0.34]], 0.58, 0.035, 'x'),
        extrudeBevel(THREE, [[-7.38, -0.26], [-7.12, -0.26], [-7.12, 0.28], [-7.38, 0.28]], 0.64, 0.015, 'x')
      ]),
      mats.body
    )
  );
  const db = makeMesh(
    THREE,
    'CRN_DECALS_BOOM',
    mergeGeos(THREE, [
      decalPlane(THREE, 2.1, 0.3, [0, 0.5, 0.5, 1], [-0.33, 0.02, -3.4], -pi2),
      decalPlane(THREE, 2.1, 0.3, [0, 0.5, 0.5, 1], [0.33, 0.02, -3.4], pi2)
    ]),
    dMat
  );
  db.castShadow = db.receiveShadow = false;
  boomP.add(db);
  addCyl(THREE, boomP, 'CRN_CYL_LUFF_L', [-0.42, -0.58, 0.05], [-0.42, -0.22, -2.55], 0.11, mats.iron, mats.steel);
  addCyl(THREE, boomP, 'CRN_CYL_LUFF_R', [0.42, -0.58, 0.05], [0.42, -0.22, -2.55], 0.11, mats.iron, mats.steel);
  boomP.add(
    makeMesh(
      THREE,
      'CRN_HOSES',
      mergeGeos(THREE, [
        hoseGeo(THREE, [[-0.22, -0.1, 0.3], [-0.36, -0.38, -0.45], [-0.42, -0.35, -1.2]]),
        hoseGeo(THREE, [[0.22, -0.1, 0.3], [0.36, -0.38, -0.45], [0.42, -0.35, -1.2]])
      ]),
      mats.iron
    )
  );

  const stickP = new THREE.Group();
  stickP.name = 'CRN_STICK_PIVOT';
  stickP.position.set(0, 0, -5.2);
  stickP.add(
    makeMesh(
      THREE,
      'CRN_BOOM_TELE',
      mergeGeos(THREE, [
        extrudeBevel(THREE, [[0.2, -0.20], [-2.5, -0.18], [-2.5, 0.18], [0.2, 0.22]], 0.44, 0.025, 'x'),
        extrudeBevel(THREE, [[-2.4, -0.16], [-4.65, -0.14], [-4.65, 0.15], [-2.4, 0.17]], 0.34, 0.02, 'x'),
        // Multi-sheave boom nose head
        extrudeBevel(THREE, [[-4.55, -0.22], [-4.95, -0.34], [-4.95, 0.16], [-4.55, 0.18]], 0.38, 0.02, 'x'),
        cylGeo(THREE, [-0.24, -0.06, -4.78], [0.24, -0.06, -4.78], 0.25, 14),
        cylGeo(THREE, [-0.22, -0.22, -4.82], [0.22, -0.22, -4.82], 0.18, 12)
      ]),
      mats.bodyDk
    )
  );
  addCyl(THREE, stickP, 'CRN_CYL_TELE', [0, 0.28, 0.4], [0, 0.22, -1.6], 0.085, mats.iron, mats.steel);

  const bp = new THREE.Group();
  bp.name = 'CRN_BUCKET_PIVOT';
  bp.position.set(0, -0.15, -4.80);
  // 4-strand wire rope reeving
  const ropes = [
    cylGeo(THREE, [-0.08, 0, -0.04], [-0.08, -1.0, -0.04], 0.014, 6),
    cylGeo(THREE, [0.08, 0, -0.04], [0.08, -1.0, -0.04], 0.014, 6),
    cylGeo(THREE, [-0.08, 0, 0.04], [-0.08, -1.0, 0.04], 0.014, 6),
    cylGeo(THREE, [0.08, 0, 0.04], [0.08, -1.0, 0.04], 0.014, 6)
  ];
  bp.add(makeMesh(THREE, 'CRN_ROPE', mergeGeos(THREE, ropes), mats.iron));

  const hook = makeMesh(
    THREE,
    'CRN_HOOK',
    mergeGeos(THREE, [
      extrudeBevel(THREE, [[-0.20, -0.26], [0.20, -0.26], [0.16, 0.20], [-0.16, 0.20]], 0.18, 0.02, 'x'),
      cylGeo(THREE, [-0.11, 0.04, 0], [0.11, 0.04, 0], 0.14, 12),
      cylGeo(THREE, [0, -0.44, 0], [0, -0.24, 0], 0.055, 8),
      hoseGeo(THREE, [[0, -0.42, 0], [0.12, -0.54, 0], [0.06, -0.72, 0], [-0.10, -0.68, 0], [-0.12, -0.56, 0]], 0.042)
    ]),
    mats.rust,
    [0, -3.4, 0]
  );
  const loadGeo = mergeGeos(THREE, [
    crnBakeColor(THREE, extrudeBevel(THREE, [[-2.05, -0.05], [2.05, -0.05], [2.05, 0.05], [-2.05, 0.05]], 0.36, 0.015, 'x').translate(0, -1.04, 0), P.STEEL),
    crnBakeColor(THREE, extrudeBevel(THREE, [[-2.05, 0.24], [2.05, 0.24], [2.05, 0.34], [-2.05, 0.34]], 0.36, 0.015, 'x').translate(0, -1.04, 0), P.STEEL),
    crnBakeColor(THREE, extrudeBevel(THREE, [[-2.02, 0.04], [2.02, 0.04], [2.02, 0.26], [-2.02, 0.26]], 0.14, 0.01, 'x').translate(0, -1.04, 0), P.RUST),
    crnBakeColor(THREE, cylGeo(THREE, [0, -0.62, 0], [0, -0.72, -1.35], 0.024, 6), P.IRON),
    crnBakeColor(THREE, cylGeo(THREE, [0, -0.62, 0], [0, -0.72, 1.35], 0.024, 6), P.IRON),
    crnBakeColor(THREE, cylGeo(THREE, [-0.14, -0.72, -1.35], [0.14, -0.72, -1.35], 0.04, 6), P.YELLOW_LT),
    crnBakeColor(THREE, cylGeo(THREE, [-0.14, -0.72, 1.35], [0.14, -0.72, 1.35], 0.04, 6), P.YELLOW_LT)
  ]);
  hook.add(makeMesh(THREE, 'CRN_LOAD', loadGeo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: mats.body.gradientMap })));
  bp.add(hook);
  stickP.add(bp);
  boomP.add(stickP);
  turret.add(boomP);
  root.add(turret);

  // Clean above-ground rest pose so hook & load never dip below y=0 in studio or frame 0
  boomP.rotation.x = 0.68;
  stickP.position.z = -3.8;
  bp.rotation.x = -0.68;
  const rope = bp.getObjectByName('CRN_ROPE');
  rope.scale.y = 2.4;
  hook.position.y = -2.4;
  const load = hook.getObjectByName('CRN_LOAD');
  load.visible = false;

  return { turret, boomPivot: boomP, stickPivot: stickP, bucketPivot: bp, rope, hook, load };
}

export function buildCrnRig(THREE, mats) {
  const root = new THREE.Group();
  root.name = 'CRN_ROOT';
  const P = PALETTE;
  const dMat = makeCrnDecalMat(THREE, P);
  return { root, ...buildCrnCarrier(THREE, root, mats, P), ...buildCrnUpper(THREE, root, mats, dMat, P) };
}

export function buildCrnModule() {
  const crnSt = {
    v: 0,
    rig: null,
    ctrlMode: 'AI',
    stage: 'DEPLOY_OUTRIGGERS',
    stageT: 0,
    outriggers: 0,
    slew: 0,
    prevSlew: 0,
    luff: 0.72,
    tele: 2.6,
    hoist: 3.4,
    loadT: 0,
    beamsPlaced: 0,
    padIdx: 0,
    beamsAtPad: 0,
    wheelRot: 0,
    aiPath: null,
    aiWpIdx: 0,
    yawVel: 0,
    swingX: 0,
    swingZ: 0,
    vx: 0,
    vz: 0,
    tAcc: 0,
    ratedT: 32,
    loadPct: 37,
    locked: false,
    keys: {}
  };

  function crnChart(luff, tele, loadT) {
    const len = 7.4 + tele;
    const reach = Math.max(8, Math.cos(luff) * len * 2.5);
    const ratedT = +(480 / reach).toFixed(1);
    const loadPct = Math.round((loadT / ratedT) * 100);
    return { reach: +reach.toFixed(1), ratedT, loadPct, locked: loadPct >= 100 };
  }

  function stepCrnPendulum(dt) {
    crnSt.tAcc += dt;
    const ds = (crnSt.slew - crnSt.prevSlew) / (dt || 0.016);
    crnSt.prevSlew = crnSt.slew;
    const wind = Math.sin(crnSt.tAcc * 1.3) * 0.45;
    const L = Math.max(1.5, crnSt.hoist);
    const g = 9.81;
    crnSt.vx += (-(g / L) * crnSt.swingX - 0.85 * crnSt.vx + wind - ds * 0.4) * dt;
    crnSt.vz += (-(g / L) * crnSt.swingZ - 0.85 * crnSt.vz + Math.cos(crnSt.tAcc * 0.9) * 0.25) * dt;
    crnSt.swingX = Math.max(-0.35, Math.min(0.35, crnSt.swingX + crnSt.vx * dt));
    crnSt.swingZ = Math.max(-0.35, Math.min(0.35, crnSt.swingZ + crnSt.vz * dt));
  }

  function isImmobileDuringWork() {
    return crnSt.outriggers > 0.05 || crnSt.loadT > 0.5;
  }

  function activePad() {
    const pi = Math.min(CRN_CFG.PHASE_PADS.length - 1, Math.max(0, window.EM?.ai?.getPhase?.()?.idx || 0));
    const keys = CRN_CFG.PHASE_PADS[pi] || CRN_CFG.PHASE_PADS[0];
    return CRN_CFG.PADS[keys[crnSt.padIdx % keys.length]] || CRN_CFG.PADS.se_hall;
  }

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function groundCrn(rig) {
    const r = rig.root;
    const w = window.EM?.world;
    if (!w?.sampleHeight) return;
    window.EM?.phys?.clampToSite?.(r.position);
    const yaw = r.rotation.y;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const pts = [[-1.14, -2.6], [1.14, -2.6], [-1.14, 2.55], [1.14, 2.55]];
    const hy = pts.map(([lx, lz]) => w.sampleHeight(r.position.x + lx * cy + lz * sy, r.position.z - lx * sy + lz * cy));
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

  function stepCrnDriveSmooth(dt, r, wx, wz, distGoal, arrLimit, maxV = CRN_CFG.MAX_V) {
    const dx = wx - r.position.x;
    const dz = wz - r.position.z;
    const dist = Math.hypot(dx, dz);
    const err = normAngle(Math.atan2(-dx, -dz) - r.rotation.y);
    const safe = window.EM?.ai?.steerSafe?.('crn', wx, wz, Math.abs(err) < 0.85 ? 0.8 : 0.2, Math.max(-1, Math.min(1, err * 1.4)));
    const avoidActive = !!(safe && (safe.yielding || safe.blocked));
    let rawTurn = avoidActive ? (safe.str || 0) * 0.9 : err;
    if (Math.abs(rawTurn) < 0.05) rawTurn = 0;
    const tgtYawVel = Math.max(-1.15, Math.min(1.15, rawTurn * 1.6));
    crnSt.yawVel += (tgtYawVel - crnSt.yawVel) * Math.min(1, 6.5 * dt);
    r.rotation.y += crnSt.yawVel * dt;

    if (safe && safe.yielding && safe.thr <= 0.02) {
      crnSt.v += (0 - crnSt.v) * Math.min(1, 8.0 * dt);
    } else if ((!avoidActive && Math.abs(err) < 0.85) || (avoidActive && safe.thr > 0.08)) {
      const spdScale = safe ? Math.max(0.25, Math.min(1, safe.thr / 0.8)) : 1;
      const tgtV = Math.min(maxV, Math.max(0.5, (distGoal ?? dist) * 1.15)) * spdScale;
      crnSt.v += (tgtV - crnSt.v) * Math.min(1, 5.5 * dt);
      r.position.x -= Math.sin(r.rotation.y) * crnSt.v * dt;
      r.position.z -= Math.cos(r.rotation.y) * crnSt.v * dt;
      crnSt.wheelRot -= (crnSt.v * dt) / CRN_CFG.WHEEL_R;
    } else {
      crnSt.v += (0 - crnSt.v) * Math.min(1, 8.0 * dt);
    }
    return distGoal <= arrLimit;
  }

  function stepCrnAI(dt) {
    crnSt.stageT += dt;
    const r = crnSt.rig.root;
    const intent = window.EM?.ai?.getIntent?.('crn');
    if (intent) {
      if (isImmobileDuringWork()) {
        if (intent.mode !== 'zone') {
          crnSt.slew += -crnSt.slew * 2.5 * dt;
          crnSt.hoist += (2.4 - crnSt.hoist) * 2.5 * dt;
          crnSt.loadT = 0;
          crnSt.outriggers = Math.max(0, crnSt.outriggers - 1.2 * dt);
          crnSt.v = 0;
          crnSt.yawVel = 0;
          if (crnSt.outriggers <= 0.05) {
            crnSt.outriggers = 0;
            crnSt.stage = 'RETRACT_MOVE';
            crnSt.stageT = 0;
          }
          return;
        }
      } else {
        const dx = intent.tx - r.position.x;
        const dz = intent.tz - r.position.z;
        const dist = Math.hypot(dx, dz);
        const arrR = intent.arrivalR || 1.3;
        if (dist <= arrR) {
          crnSt.v = 0;
          crnSt.yawVel = 0;
          if (intent.mode === 'parade' || intent.mode === 'garage') {
            crnSt.slew += -crnSt.slew * 2.5 * dt;
            crnSt.tele += (0.8 - crnSt.tele) * 2.0 * dt;
            crnSt.hoist += (2.2 - crnSt.hoist) * 2.2 * dt;
            crnSt.loadT = 0;
            if (Number.isFinite(intent.yaw)) {
              const dy = normAngle(intent.yaw - r.rotation.y);
              r.rotation.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.6 * dt);
            }
            if (intent.mode === 'garage') crnSt.stage = 'GARAGE_STANDBY';
          }
          window.EM?.ai?.notifyArrived?.('crn');
          return;
        }
        stepCrnDriveSmooth(dt, r, intent.tx, intent.tz, dist, arrR, 2.6);
        return;
      }
    }
    if (crnSt.stage === 'GARAGE_STANDBY') {
      crnSt.stage = 'TRAVEL_PAD';
      crnSt.stageT = 0;
    }
    const pad = activePad();
    if (crnSt.stage === 'DEPLOY_OUTRIGGERS') {
      crnSt.v = 0;
      crnSt.outriggers = Math.min(1, crnSt.outriggers + 0.9 * dt);
      crnSt.tele += ((pad.tele || 2.8) - crnSt.tele) * 2.0 * dt;
      if (crnSt.outriggers >= 1) {
        crnSt.stage = 'SLEW_PICK';
        crnSt.stageT = 0;
      }
    } else if (crnSt.stage === 'SLEW_PICK') {
      crnSt.v = 0;
      crnSt.slew += (pad.pickSlew - crnSt.slew) * 1.8 * dt;
      crnSt.luff += (0.72 - crnSt.luff) * 2 * dt;
      crnSt.loadT = CRN_CFG.BEAM_T;
      if (crnSt.stageT >= 1.6) {
        crnSt.stage = 'HOIST_SWING';
        crnSt.stageT = 0;
      }
    } else if (crnSt.stage === 'HOIST_SWING') {
      crnSt.v = 0;
      crnSt.hoist += (2.4 - crnSt.hoist) * 1.8 * dt;
      crnSt.slew += (pad.placeSlew - crnSt.slew) * 1.4 * dt;
      if (crnSt.stageT >= 2.2) {
        crnSt.stage = 'PLACE_BEAM';
        crnSt.stageT = 0;
      }
    } else if (crnSt.stage === 'PLACE_BEAM') {
      crnSt.v = 0;
      crnSt.hoist += (4.4 - crnSt.hoist) * 1.8 * dt;
      if (crnSt.stageT >= 1.6) {
        crnSt.beamsPlaced++;
        crnSt.beamsAtPad++;
        window.EM?.workflow?.recordBeamInstalled?.(pad.label, r.position.x, r.position.z);
        if (crnSt.ctrlMode === 'PLAYER') {
          window.EM.audio?.playSfx?.('clank');
          window.EM.core.emit('player:process', { kind: 'crn-beam', machine: 'crn', work: 20 });
        }
        crnSt.loadT = 0;
        crnSt.stage = 'RETURN';
        crnSt.stageT = 0;
      }
    } else if (crnSt.stage === 'RETURN') {
      crnSt.v = 0;
      crnSt.hoist += (2.6 - crnSt.hoist) * 2 * dt;
      crnSt.slew += -crnSt.slew * 1.6 * dt;
      if (crnSt.stageT >= 1.8) {
        if (crnSt.beamsAtPad >= 2) {
          crnSt.beamsAtPad = 0;
          crnSt.padIdx++;
          const nextPad = activePad();
          if (Math.hypot(nextPad.x - r.position.x, nextPad.z - r.position.z) < 2.5) {
            crnSt.padIdx++;
          }
          crnSt.stage = 'RETRACT_MOVE';
        } else {
          crnSt.stage = 'SLEW_PICK';
        }
        crnSt.stageT = 0;
      }
    } else if (crnSt.stage === 'RETRACT_MOVE') {
      crnSt.v = 0;
      crnSt.slew += -crnSt.slew * 2.5 * dt;
      crnSt.tele += (0.8 - crnSt.tele) * 2.0 * dt;
      crnSt.hoist += (2.2 - crnSt.hoist) * 2.2 * dt;
      crnSt.outriggers = Math.max(0, crnSt.outriggers - 1.1 * dt);
      if (crnSt.outriggers <= 0.02) {
        crnSt.outriggers = 0;
        crnSt.aiPath = null;
        crnSt.stage = 'TRAVEL_PAD';
        crnSt.stageT = 0;
      }
    } else {
      crnSt.slew += -crnSt.slew * 2.5 * dt;
      crnSt.tele += (0.8 - crnSt.tele) * 2.0 * dt;
      const distGoal = Math.hypot(pad.x - r.position.x, pad.z - r.position.z);
      let wx = pad.x;
      let wz = pad.z;
      if (distGoal > 6.5 && window.EM?.ai?.findPath) {
        if (!crnSt.aiPath || Math.hypot(crnSt.aiPath[crnSt.aiPath.length - 1].x - pad.x, crnSt.aiPath[crnSt.aiPath.length - 1].z - pad.z) > 2.0) {
          crnSt.aiPath = window.EM.ai.findPath(r.position.x, r.position.z, pad.x, pad.z);
          crnSt.aiWpIdx = crnSt.aiPath.length > 1 ? 1 : 0;
        }
        const wp = crnSt.aiPath[Math.min(crnSt.aiWpIdx, crnSt.aiPath.length - 1)];
        if (wp && Math.hypot(wp.x - r.position.x, wp.z - r.position.z) <= 2.0 && crnSt.aiWpIdx < crnSt.aiPath.length - 1) {
          crnSt.aiWpIdx++;
        }
        const cur = crnSt.aiPath[Math.min(crnSt.aiWpIdx, crnSt.aiPath.length - 1)];
        if (cur) { wx = cur.x; wz = cur.z; }
      }
      if (distGoal <= 1.5 || crnSt.stageT > 18) {
        crnSt.v = 0;
        crnSt.yawVel = 0;
        crnSt.aiPath = null;
        r.rotation.y += normAngle(pad.yaw - r.rotation.y) * Math.min(1, 3 * dt);
        crnSt.stage = 'DEPLOY_OUTRIGGERS';
        crnSt.stageT = 0;
      } else {
        stepCrnDriveSmooth(dt, r, wx, wz, distGoal, 1.5, CRN_CFG.MAX_V);
      }
    }
  }

  function stepCrnPlayer(dt, keys) {
    if (keys.KeyX) {
      keys.KeyX = false;
      crnSt.outriggers = crnSt.outriggers > 0.5 ? 0 : 1;
    }
    if (crnSt.outriggers < 0.1) {
      const r = crnSt.rig.root;
      const drv = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      const turn = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
      crnSt.v = drv * CRN_CFG.MAX_V;
      if (Math.abs(crnSt.v) > 0.01) {
        r.rotation.y += turn * 0.85 * Math.sign(crnSt.v) * dt;
        r.position.x -= Math.sin(r.rotation.y) * crnSt.v * dt;
        r.position.z -= Math.cos(r.rotation.y) * crnSt.v * dt;
        crnSt.wheelRot -= (crnSt.v * dt) / CRN_CFG.WHEEL_R;
      } else if (turn !== 0) {
        r.rotation.y += turn * 0.65 * dt;
      }
      return;
    }
    crnSt.v = 0;
    if (crnSt.outriggers < 0.95) return;
    const ch = crnChart(crnSt.luff, crnSt.tele, crnSt.loadT);
    crnSt.slew += ((keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0)) * 0.7 * dt;
    const dl = ((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)) * 0.45 * dt;
    const dr = ((keys.KeyR ? 1 : 0) - (keys.KeyF ? 1 : 0)) * 1.8 * dt;
    if (!ch.locked || dl > 0) crnSt.luff = Math.max(0.2, Math.min(1.25, crnSt.luff + dl));
    if (!ch.locked || dr < 0) crnSt.tele = Math.max(0.5, Math.min(4.2, crnSt.tele + dr));
    const dh = ((keys.KeyQ ? -1 : 0) + (keys.KeyE ? 1 : 0)) * 2.2 * dt;
    if (!ch.locked || dh > 0) crnSt.hoist = Math.max(1.2, Math.min(6.0, crnSt.hoist + dh));
    if (keys.Space) {
      keys.Space = false;
      if (crnSt.loadT <= 0.5) {
        crnSt.loadT = CRN_CFG.BEAM_T;
        window.EM.audio?.playSfx?.('clank');
      } else if (crnSt.hoist >= 4.0) {
        crnSt.beamsPlaced++;
        crnSt.loadT = 0;
        window.EM?.workflow?.recordBeamInstalled?.('玩家吊装', crnSt.rig.root.position.x, crnSt.rig.root.position.z);
        window.EM.audio?.playSfx?.('clank');
        window.EM.core.emit('player:process', { kind: 'crn-beam', machine: 'crn', work: 20 });
      }
    } else if (crnSt.loadT > 0.5 && crnSt.hoist >= 5.2) {
      crnSt.beamsPlaced++;
      crnSt.loadT = 0;
      window.EM?.workflow?.recordBeamInstalled?.('玩家吊装', crnSt.rig.root.position.x, crnSt.rig.root.position.z);
      window.EM.audio?.playSfx?.('clank');
      window.EM.core.emit('player:process', { kind: 'crn-beam', machine: 'crn', work: 20 });
    }
  }

  function crnUpdate(dt, keys = crnSt.keys) {
    if (!crnSt.rig) return;
    const hs = window.EM?.phys?.getHealthState?.('crn');
    if (hs?.stopped) {
      crnSt.v = 0;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    if (crnSt.ctrlMode === 'PLAYER' && keys.Escape) crnSt.ctrlMode = 'AI';
    if (crnSt.ctrlMode === 'AI') stepCrnAI(dtEff);
    else stepCrnPlayer(dtEff, keys);
    stepCrnPendulum(dtEff);

    const ch = crnChart(crnSt.luff, crnSt.tele, crnSt.loadT);
    Object.assign(crnSt, { ratedT: ch.ratedT, loadPct: ch.loadPct, locked: ch.locked });
    const rig = crnSt.rig;
    groundCrn(rig);

    // 2-stage mechanical outrigger translation (#5 fix: never distort jack cylinders via scale.x)
    const tBeam = Math.min(1, crnSt.outriggers * 1.45);
    const tJack = Math.max(0, Math.min(1, (crnSt.outriggers - 0.52) / 0.48));
    if (rig.outBeams && rig.outJacks && rig.outD && rig.outSlots) {
      rig.outSlots.forEach((s, i) => {
        const bx = s.sx * (0.12 + tBeam * 1.15);
        rig.outD.rotation.set(0, s.sx < 0 ? Math.PI : 0, 0);
        rig.outD.scale.set(1, 1, 1);
        rig.outD.position.set(bx, 0.72, s.z);
        rig.outD.updateMatrix();
        rig.outBeams.setMatrixAt(i, rig.outD.matrix);
        rig.outD.position.set(bx, 0.72 - tJack * 0.24, s.z);
        rig.outD.updateMatrix();
        rig.outJacks.setMatrixAt(i, rig.outD.matrix);
      });
      rig.outBeams.instanceMatrix.needsUpdate = true;
      rig.outJacks.instanceMatrix.needsUpdate = true;
    }
    window.EM?.phys?.setHullHalfSize?.('crn', +(1.45 + tBeam * 1.05).toFixed(2), 3.9);

    if (rig.tireIm && rig.rimIm && Math.abs(crnSt.v) > 0.01) {
      let wi = 0;
      for (const z of [-2.6, -1.1, 1.2, 2.55]) {
        for (const x of [-1.14, 1.14]) {
          rig.outD.position.set(x, 0.5, z);
          rig.outD.rotation.set(crnSt.wheelRot, 0, 0);
          rig.outD.scale.set(1, 1, 1);
          rig.outD.updateMatrix();
          rig.tireIm.setMatrixAt(wi, rig.outD.matrix);
          rig.rimIm.setMatrixAt(wi, rig.outD.matrix);
          wi++;
        }
      }
      rig.tireIm.instanceMatrix.needsUpdate = rig.rimIm.instanceMatrix.needsUpdate = true;
    }
    rig.turret.rotation.y = crnSt.slew;
    rig.boomPivot.rotation.x = crnSt.luff;
    rig.stickPivot.position.z = -3.4 - crnSt.tele;
    rig.bucketPivot.rotation.set(-crnSt.luff + crnSt.swingZ, 0, crnSt.swingX);
    rig.rope.scale.y = crnSt.hoist;
    rig.hook.position.y = -crnSt.hoist;
    rig.load.visible = crnSt.loadT > 0.5;

    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (hm) hm.dataset.crnState = JSON.stringify({ stage: crnSt.stage, ratedT: crnSt.ratedT, loadPct: crnSt.loadPct, beams: crnSt.beamsPlaced });
  }

  function getCrnGeoStats() {
    if (!crnSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    crnSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('CRN_')) nodes++;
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
      crnSt.rig = buildCrnRig(THREE, mats);
      crnSt.rig.root.position.set(...CRN_CFG.SPAWN);
      crnSt.rig.root.rotation.y = CRN_CFG.YAW0;
      const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (hm) hm.dataset.crnGeo = JSON.stringify(getCrnGeoStats());
      return crnSt.rig.root;
    },
    update: crnUpdate,
    getRig() {
      return crnSt.rig;
    },
    toggleControl(m) {
      crnSt.ctrlMode = m || (crnSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    },
    isImmobileDuringWork,
    isOnShuttle: () => crnSt.stage === 'TRAVEL_PAD' || crnSt.stage === 'RETRACT_MOVE',
    onWallHit(nx, nz) {
      const r = crnSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * crnSt.v * nx + -Math.cos(r.rotation.y) * crnSt.v * nz < -0.02 || Math.abs(crnSt.v) > 0) crnSt.v = 0;
    },
    getSpeed() {
      return crnSt.v;
    },
    setSpeed(v) {
      crnSt.v = Number(v) || 0;
    },
    getOutriggers: () => crnSt.outriggers,
    setOutriggers(v) {
      crnSt.outriggers = Math.max(0, Math.min(1, Number(v) || 0));
    },
    getGeoStats: getCrnGeoStats,
    getState() {
      return {
        ctrlMode: crnSt.ctrlMode,
        stage: crnSt.stage,
        ratedT: crnSt.ratedT,
        loadPct: crnSt.loadPct,
        locked: crnSt.locked,
        beamsPlaced: crnSt.beamsPlaced,
        immobileDuringWork: isImmobileDuringWork()
      };
    },
    getDebug() {
      return {
        v: crnSt.v,
        outriggers: crnSt.outriggers,
        slew: crnSt.slew,
        luff: crnSt.luff,
        tele: crnSt.tele,
        hoist: crnSt.hoist,
        swingX: crnSt.swingX,
        swingZ: crnSt.swingZ
      };
    },
    chart: crnChart
  };
}
