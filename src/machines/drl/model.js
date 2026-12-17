import { PALETTE } from '../../geo/palette.js';
import {
  extrudeBevel,
  cylGeo,
  hoseGeo,
  mergeGeos,
  makeMesh,
  addCyl,
  buildCabShell,
  decalPlane
} from '../../geo/builder.js';

const DRL_CFG = {
  SPAWN: [18.5, 0, -1.65],
  PILES: [[18.5, -4.6], [23.8, -4.6], [15.8, -1.2]],
  PHASE_PILES: [
    [[18.5, -4.6], [23.8, -4.6], [15.8, -1.2]],
    [[18.5, -4.6], [23.8, -4.6], [15.8, -1.2]],
    [[18.5, -4.6], [23.8, -4.6], [15.8, -1.2], [-11.8, -4.6], [-15.8, -4.6], [-20.4, -12.0]],
    [[18.5, -4.6], [23.8, -4.6], [15.8, -1.2]],
    [[15.8, -1.2], [-11.8, -4.6], [23.8, -4.6]],
    [[15.8, -1.2], [-11.8, -4.6], [23.8, -4.6]],
    [[-15.8, -4.6], [15.8, -1.2], [23.8, -4.6]]
  ],
  MAX_DEPTH: 28,
  STRATA: [['topsoil', 3, 28, 35], ['clay', 9, 24, 50], ['sand', 18, 12, 25], ['rock', 28, 10, 75]],
  STAGE_ZH: { GARAGE_STANDBY: '车库待机', LEVEL_MAST: '对位立桅', DRILL_DOWN: '加压钻进', EXTRACT_SPOIL: '提钻甩土', NEXT_PILE: '沿建筑移位' }
};

function makeDrlDecalMat(THREE, P) {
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
  c.strokeText('DR-280 · 90t', 376, 64);
  c.fillText('DR-280 · 90t', 376, 64);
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
    c.fillRect(((i * 71 + 13) % 490) + 8, ((i * 37 + 19) % 235) + 8, 5 + (i % 9), 3 + (i % 5));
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

function drlPlaceShoes(im, phase, d) {
  const r = 0.36;
  const perim = 8.8 + 2 * Math.PI * r;
  const N = im.count;
  for (let i = 0; i < N; i++) {
    let s = ((((i / N + phase) % 1) + 1) % 1) * perim;
    let y = 0.38;
    let z = 0;
    let rx = 0;
    if (s < 4.4) {
      z = 2.2 - s;
      y = 0.74;
    } else if ((s -= 4.4) < Math.PI * r) {
      const a = s / r;
      z = -2.2 - Math.sin(a) * r;
      y = 0.38 + Math.cos(a) * r;
      rx = -a;
    } else if ((s -= Math.PI * r) < 4.4) {
      z = -2.2 + s;
      y = 0.04;
      rx = Math.PI;
    } else {
      const a = (s - 4.4) / r;
      z = 2.2 + Math.sin(a) * r;
      y = 0.38 - Math.cos(a) * r;
      rx = Math.PI - a;
    }
    d.position.set(0, y, z);
    d.rotation.set(rx, 0, 0);
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
  }
  im.instanceMatrix.needsUpdate = true;
}

function buildDrlBase(THREE, root, mats, d) {
  const u = [
    extrudeBevel(
      THREE,
      [[-1.12, -1.2], [1.12, -1.2], [1.26, -0.96], [1.26, 0.96], [1.12, 1.2], [-1.12, 1.2], [-1.26, 0.96], [-1.26, -0.96]],
      0.32,
      0.025,
      'y'
    ).translate(0, 0.66, 0),
    cylGeo(THREE, [0, 0.84, 0], [0, 1.12, 0], 1.04, 20)
  ];
  const hubs = [];
  const shoeG = extrudeBevel(
    THREE,
    [[-0.085, -0.02], [0.085, -0.02], [0.06, 0.03], [0.02, 0.055], [-0.02, 0.055], [-0.06, 0.03]],
    0.64,
    0.014,
    'x'
  );
  const shoes = {};
  for (const [side, xOff] of [['L', -1.35], ['R', 1.35]]) {
    const outSign = Math.sign(xOff);
    u.push(
      extrudeBevel(THREE, [[-2.18, 0.24], [2.18, 0.24], [2.26, 0.38], [2.18, 0.58], [-2.18, 0.58], [-2.26, 0.38]], 0.48, 0.02, 'x').translate(xOff, 0, 0),
      extrudeBevel(THREE, [[-1.65, 0.22], [1.65, 0.22], [1.65, 0.34], [-1.65, 0.34]], 0.07, 0.01, 'x').translate(xOff + outSign * 0.29, 0, 0),
      cylGeo(THREE, [xOff - 0.28, 0.38, -2.2], [xOff + 0.28, 0.38, -2.2], 0.34, 14),
      cylGeo(THREE, [xOff - 0.28, 0.38, 2.2], [xOff + 0.28, 0.38, 2.2], 0.35, 14)
    );
    for (let i = 0; i < 7; i++) u.push(cylGeo(THREE, [xOff - 0.28, 0.17, -1.65 + i * 0.55], [xOff + 0.28, 0.17, -1.65 + i * 0.55], 0.1, 8));
    hubs.push(cylGeo(THREE, [xOff - 0.33, 0.38, 2.2], [xOff + 0.33, 0.38, 2.2], 0.19, 12));
    const im = new THREE.InstancedMesh(shoeG, mats.rust, 38);
    im.name = `DRL_TRACK_${side}_SHOES`;
    im.position.set(xOff, 0, 0);
    im.castShadow = im.receiveShadow = true;
    drlPlaceShoes(im, 0, d);
    im.computeBoundingSphere();
    root.add(im);
    shoes[side] = im;
  }
  root.add(makeMesh(THREE, 'DRL_UNDER_IRON', mergeGeos(THREE, u), mats.iron), makeMesh(THREE, 'DRL_TRACK_HUBS', mergeGeos(THREE, hubs), mats.rust));
  return shoes;
}

function buildDrlUpper(THREE, turret, mats, dMat, P) {
  const rust = new THREE.MeshToonMaterial({ color: P.RUST, gradientMap: mats.body.gradientMap });
  turret.add(
    makeMesh(
      THREE,
      'DRL_DECK',
      extrudeBevel(
        THREE,
        [[-1.32, -1.3], [1.32, -1.3], [1.4, -1.08], [1.4, 2.4], [1.22, 2.6], [-1.22, 2.6], [-1.4, 2.4], [-1.4, -1.08]],
        0.38,
        0.03,
        'y'
      ),
      rust,
      [0, 0.22, 0]
    )
  );
  const house = extrudeBevel(THREE, [[-0.5, 0.44], [1.95, 0.44], [2.1, 0.98], [1.88, 1.42], [-0.25, 1.42], [-0.55, 1.02]], 2.65, 0.03, 'x');
  turret.add(makeMesh(THREE, 'DRL_HOUSE', house, mats.body));
  turret.add(
    makeMesh(
      THREE,
      'DRL_COUNTERWEIGHT',
      extrudeBevel(THREE, [[-1.38, 1.98], [1.38, 1.98], [1.38, 2.48], [0.85, 2.75], [-0.85, 2.75], [-1.38, 2.48]], 1.08, 0.04, 'y'),
      mats.bodyDk,
      [0, 0.72, 0]
    )
  );

  // Panoramic sliding-door cab with visible interior & twin joysticks
  const cab = buildCabShell(
    THREE,
    {
      namePrefix: 'DRL_CAB',
      w: 1.04,
      l: 1.44,
      skirtH: 0.46,
      cabH: 1.62,
      rakeFront: 0.18,
      rakeBack: 0.04,
      pillarR: 0.036,
      frontWipers: 1,
      steeringType: 'sticks',
      dualSeat: false,
      sunVisor: true
    },
    mats
  );
  cab.position.set(-0.82, 0.44, -0.36);
  turret.add(cab);

  const iron = [
    cylGeo(THREE, [0.72, 1.4, 1.55], [0.72, 1.82, 1.55], 0.14, 10),
    hoseGeo(THREE, [[0.72, 1.78, 1.55], [0.74, 2.18, 1.6], [0.82, 2.32, 1.74]], 0.052),
    // Dual exposed rear winch drums (main + auxiliary) with side flanges
    cylGeo(THREE, [-0.62, 1.58, 1.24], [0.48, 1.58, 1.24], 0.27, 14),
    cylGeo(THREE, [-0.65, 1.58, 1.24], [-0.58, 1.58, 1.24], 0.36, 14),
    cylGeo(THREE, [0.44, 1.58, 1.24], [0.51, 1.58, 1.24], 0.36, 14),
    cylGeo(THREE, [-0.52, 1.52, 1.82], [0.38, 1.52, 1.82], 0.22, 14),
    cylGeo(THREE, [-0.55, 1.52, 1.82], [-0.49, 1.52, 1.82], 0.30, 14),
    cylGeo(THREE, [0.35, 1.52, 1.82], [0.41, 1.52, 1.82], 0.30, 14),
    // Sliding door rail on cab left side
    cylGeo(THREE, [-1.36, 1.15, -0.96], [-1.36, 1.15, 0.32], 0.022, 6),
    cylGeo(THREE, [-1.36, 1.96, -0.82], [-1.36, 1.96, 0.32], 0.022, 6)
  ];
  for (let fi = 0; fi < 5; fi++) {
    const fz = -0.92 + fi * 0.28;
    iron.push(cylGeo(THREE, [-1.32, 2.12, fz], [-0.32, 2.12, fz], 0.022, 6));
  }
  for (const fx of [-1.32, -0.82, -0.32]) {
    iron.push(cylGeo(THREE, [fx, 2.12, -0.96], [fx, 2.12, 0.28], 0.024, 6));
  }
  for (const [a, b] of [
    [[-1.34, 1.82, 0.5], [-1.34, 1.82, 1.95]],
    [[1.34, 1.82, 0.2], [1.34, 1.82, 1.95]]
  ]) {
    iron.push(cylGeo(THREE, a, b, 0.03, 8));
  }
  for (const [x, z] of [[-1.34, 0.5], [-1.34, 1.22], [-1.34, 1.95], [1.34, 0.2], [1.34, 1.08], [1.34, 1.95]]) {
    iron.push(cylGeo(THREE, [x, 1.4, z], [x, 1.82, z], 0.028, 6));
  }
  const headLenses = [];
  const tailLenses = [];
  for (const [x, y, z0, z1, isTail] of [
    [-1.12, 2.08, -1.04, -1.12, false],
    [-0.52, 2.08, -1.04, -1.12, false],
    [-0.75, 1.16, 2.66, 2.74, true],
    [0.75, 1.16, 2.66, 2.74, true]
  ]) {
    iron.push(cylGeo(THREE, [x, y, z0], [x, y, z1], 0.06, 8));
    (isTail ? tailLenses : headLenses).push(cylGeo(THREE, [x, y, z1], [x, y, z1 + Math.sign(z1 - z0) * 0.012], 0.05, 8));
  }
  turret.add(makeMesh(THREE, 'DRL_UPPER_IRON', mergeGeos(THREE, iron), mats.iron));
  turret.add(makeMesh(THREE, 'DRL_WORK_LIGHTS', mergeGeos(THREE, headLenses), new THREE.MeshBasicMaterial({ color: P.SKY_LOW })));
  turret.add(makeMesh(THREE, 'DRL_TAILLIGHTS', mergeGeos(THREE, tailLenses), new THREE.MeshBasicMaterial({ color: P.RUST_DK })));
  turret.add(
    makeMesh(
      THREE,
      'DRL_BEACON',
      cylGeo(THREE, [-0.4, 2.14, 0.25], [-0.4, 2.31, 0.25], 0.08, 10),
      new THREE.MeshToonMaterial({ color: P.UI_WARN, gradientMap: mats.body.gradientMap })
    )
  );
  const pi2 = Math.PI * 0.5;
  const db = makeMesh(
    THREE,
    'DRL_DECALS_BODY',
    mergeGeos(THREE, [
      decalPlane(THREE, 1.35, 0.34, [0.5, 0.5, 1, 1], [-1.362, 1.02, 1.05], -pi2),
      decalPlane(THREE, 1.35, 0.34, [0.5, 0.5, 1, 1], [1.362, 1.02, 1.05], pi2),
      decalPlane(THREE, 1.52, 0.14, [0, 0, 1, 0.5], [0, 0.38, 2.796], 0)
    ]),
    dMat
  );
  db.castShadow = db.receiveShadow = false;
  turret.add(db);
}

function buildDrlMast(THREE, turret, mats, dMat) {
  const boomP = new THREE.Group();
  boomP.name = 'DRL_BOOM_PIVOT';
  boomP.position.set(0, 1.25, -1.05);
  const arm = extrudeBevel(THREE, [[0.1, -0.22], [-1.62, 0.08], [-1.62, 0.38], [0.1, 0.14]], 0.2, 0.02, 'x');
  boomP.add(
    makeMesh(
      THREE,
      'DRL_BOOM_FRAME',
      mergeGeos(THREE, [arm.clone().translate(-0.46, 0, 0), arm.translate(0.46, 0, 0), cylGeo(THREE, [-0.52, 0.22, -1.55], [0.52, 0.22, -1.55], 0.11, 10)]),
      mats.bodyDk
    )
  );
  addCyl(THREE, boomP, 'DRL_CYL_MAST_L', [-0.46, -0.35, 0.12], [-0.46, 1.55, -1.48], 0.105, mats.iron, mats.steel);
  addCyl(THREE, boomP, 'DRL_CYL_MAST_R', [0.46, -0.35, 0.12], [0.46, 1.55, -1.48], 0.105, mats.iron, mats.steel);
  boomP.add(
    makeMesh(
      THREE,
      'DRL_HOSES',
      mergeGeos(THREE, [
        hoseGeo(THREE, [[-0.22, -0.08, 0.22], [-0.34, 0.42, -0.55], [-0.36, 1.35, -1.32]]),
        hoseGeo(THREE, [[0.22, -0.08, 0.22], [0.34, 0.42, -0.55], [0.36, 1.35, -1.32]])
      ]),
      mats.iron
    )
  );

  // Slotted box mast with twin front guide rails + top cathead sheave bracket + twin vertical steel ropes
  const stickP = new THREE.Group();
  stickP.name = 'DRL_STICK_PIVOT';
  stickP.position.set(0, 0.2, -1.55);
  const mastParts = [
    extrudeBevel(THREE, [[-0.22, -1.55], [0.22, -1.55], [0.18, 6.85], [-0.18, 6.85]], 0.42, 0.022, 'x'),
    extrudeBevel(THREE, [[-0.29, -1.50], [-0.16, -1.50], [-0.16, 6.80], [-0.29, 6.80]], 0.08, 0.01, 'x').translate(-0.20, 0, 0),
    extrudeBevel(THREE, [[-0.29, -1.50], [-0.16, -1.50], [-0.16, 6.80], [-0.29, 6.80]], 0.08, 0.01, 'x').translate(0.20, 0, 0),
    extrudeBevel(THREE, [[-0.62, 6.75], [0.34, 6.75], [0.24, 7.22], [-0.54, 7.22]], 0.48, 0.02, 'x'),
    cylGeo(THREE, [-0.28, 7.06, -0.32], [0.28, 7.06, -0.32], 0.34, 14),
    cylGeo(THREE, [-0.24, 6.96, 0.16], [0.24, 6.96, 0.16], 0.26, 12),
    cylGeo(THREE, [-0.08, 1.4, 0.30], [-0.08, 6.96, 0.24], 0.022, 6),
    cylGeo(THREE, [0.08, 1.4, 0.30], [0.08, 6.96, 0.24], 0.022, 6)
  ];
  stickP.add(makeMesh(THREE, 'DRL_MAST', mergeGeos(THREE, mastParts), mats.body));

  const pi2 = Math.PI * 0.5;
  const dm = makeMesh(
    THREE,
    'DRL_DECALS_MAST',
    mergeGeos(THREE, [
      decalPlane(THREE, 1.5, 0.22, [0, 0.5, 0.5, 1], [-0.252, 2.8, 0], -pi2).rotateX(-pi2),
      decalPlane(THREE, 1.5, 0.22, [0, 0.5, 0.5, 1], [0.252, 2.8, 0], pi2).rotateX(pi2)
    ]),
    dMat
  );
  dm.castShadow = dm.receiveShadow = false;
  stickP.add(dm);

  addCyl(THREE, stickP, 'DRL_CYL_CROWD', [0, 3.6, 0.28], [0, 0.4, 0.28], 0.095, mats.iron, mats.steel);

  const headParts = [
    extrudeBevel(THREE, [[-0.58, -0.35], [0.24, -0.35], [0.24, 0.35], [-0.58, 0.35]], 0.72, 0.025, 'x'),
    cylGeo(THREE, [0, -0.44, -0.35], [0, 0.48, -0.35], 0.28, 14),
    cylGeo(THREE, [-0.46, 0.32, -0.32], [-0.46, 0.92, -0.32], 0.16, 12),
    cylGeo(THREE, [0.46, 0.32, -0.32], [0.46, 0.92, -0.32], 0.16, 12),
    extrudeBevel(THREE, [[-0.18, -0.52], [0.26, -0.52], [0.26, 0.52], [-0.18, 0.52]], 0.56, 0.015, 'x')
  ];
  for (let fi = 0; fi < 4; fi++) {
    headParts.push(
      extrudeBevel(THREE, [[-0.56, -0.24 + fi * 0.16], [0.16, -0.24 + fi * 0.16], [0.16, -0.20 + fi * 0.16], [-0.56, -0.20 + fi * 0.16]], 0.78, 0.008, 'x')
    );
  }
  const head = makeMesh(THREE, 'DRL_ROTARY_HEAD', mergeGeos(THREE, headParts), mats.iron, [0, 4.8, 0]);
  stickP.add(head);

  const bp = new THREE.Group();
  bp.name = 'DRL_BUCKET_PIVOT';
  bp.position.set(0, 0, -0.35);
  const kelly = makeMesh(
    THREE,
    'DRL_KELLY',
    mergeGeos(THREE, [
      extrudeBevel(THREE, [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]], 7.2, 0.018, 'y').translate(0, 3.2, 0),
      extrudeBevel(THREE, [[-0.17, -0.04], [0.17, -0.04], [0.17, 0.04], [-0.17, 0.04]], 5.6, 0.008, 'y').translate(0, 3.0, 0),
      extrudeBevel(THREE, [[-0.04, -0.17], [0.04, -0.17], [0.04, 0.17], [-0.04, 0.17]], 5.6, 0.008, 'y').translate(0, 3.0, 0)
    ]),
    mats.steel
  );
  const aug = [cylGeo(THREE, [0, -1.65, 0], [0, -0.35, 0], 0.36, 14)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const y0 = -1.55 + i * 0.21;
    aug.push(cylGeo(THREE, [-Math.cos(a) * 0.46, y0, -Math.sin(a) * 0.46], [Math.cos(a) * 0.46, y0 + 0.15, Math.sin(a) * 0.46], 0.075, 6));
  }
  for (let ti = 0; ti < 6; ti++) {
    const ta = (ti / 6) * Math.PI * 2;
    aug.push(cylGeo(THREE, [Math.cos(ta) * 0.34, -1.62, Math.sin(ta) * 0.34], [Math.cos(ta) * 0.38, -1.78, Math.sin(ta) * 0.38], 0.04, 6));
  }
  const auger = makeMesh(THREE, 'DRL_AUGER', mergeGeos(THREE, aug), mats.rust);
  const casing = makeMesh(
    THREE,
    'DRL_CASING',
    mergeGeos(THREE, [cylGeo(THREE, [0, -2.2, 0], [0, -1.72, 0], 0.56, 18), cylGeo(THREE, [0, -1.76, 0], [0, -1.64, 0], 0.64, 18)]),
    mats.steel
  );
  bp.add(kelly, auger);
  stickP.add(bp, casing);
  boomP.add(stickP);
  turret.add(boomP);
  return { boomPivot: boomP, stickPivot: stickP, bucketPivot: bp, head, kelly, auger, casing };
}

export function buildDrlRig(THREE, mats) {
  const root = new THREE.Group();
  root.name = 'DRL_ROOT';
  const P = PALETTE;
  const dMat = makeDrlDecalMat(THREE, P);
  const d = new THREE.Object3D();
  const shoes = buildDrlBase(THREE, root, mats, d);
  const turret = new THREE.Group();
  turret.name = 'DRL_TURRET';
  turret.position.set(0, 1.12, 0);
  buildDrlUpper(THREE, turret, mats, dMat, P);
  const mast = buildDrlMast(THREE, turret, mats, dMat);
  root.add(turret);
  return { root, turret, shoesL: shoes.L, shoesR: shoes.R, dummy: d, ...mast };
}

export function buildDrlModule() {
  const drlSt = {
    v: 0,
    rig: null,
    ctrlMode: 'AI',
    stage: 'LEVEL_MAST',
    stageT: 0,
    pulseT: 0,
    pileIdx: 0,
    pilesDone: 0,
    holeDepth: 0,
    headY: 4.8,
    rpm: 18,
    press: 35,
    torque: 20,
    collapseRisk: 0,
    casingOn: true,
    tiltX: 0,
    tiltZ: 0,
    spin: 0,
    phase: 0,
    aiPath: null,
    aiWpIdx: 0,
    yawVel: 0,
    keys: {},
    heat: 0,
    coolT: 0,
    heatWarned: false
  };

  function stratumAt(depth) {
    for (const [name, maxD, safeRpm, optPress] of DRL_CFG.STRATA) {
      if (depth <= maxD) return { name, safeRpm, optPress };
    }
    return { name: 'rock', safeRpm: 10, optPress: 75 };
  }

  function isImmobileDuringWork() {
    return drlSt.holeDepth > 0.05 || drlSt.stage === 'DRILL_DOWN' || drlSt.stage === 'EXTRACT_SPOIL';
  }

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function groundDriller(rig) {
    const r = rig.root;
    const w = window.EM.world;
    if (!w?.sampleHeight) return;
    window.EM?.phys?.clampToSite?.(r.position);
    const yaw = r.rotation.y;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const pts = [[-1.35, -2.2], [1.35, -2.2], [-1.35, 2.2], [1.35, 2.2]];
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

  function stepDrlDriveSmooth(dt, r, wx, wz, distGoal, maxV = 1.65) {
    const dx = wx - r.position.x;
    const dz = wz - r.position.z;
    const d = Math.hypot(dx, dz);
    const err = normAngle(Math.atan2(-dx, -dz) - r.rotation.y);
    const safe = window.EM?.ai?.steerSafe?.('drl', wx, wz, Math.abs(err) < 0.75 ? 0.8 : 0.2, Math.max(-1, Math.min(1, err * 1.4)));
    const avoidActive = !!(safe && (safe.yielding || safe.blocked));
    let rawTurn = avoidActive ? (safe.str || 0) * 0.85 : err;
    if (Math.abs(rawTurn) < 0.05) rawTurn = 0;
    const tgtYawVel = Math.max(-1.05, Math.min(1.05, rawTurn * 1.4));
    drlSt.yawVel += (tgtYawVel - drlSt.yawVel) * Math.min(1, 6.5 * dt);
    const dYaw = drlSt.yawVel * dt;
    r.rotation.y += dYaw;

    if (safe && safe.yielding && safe.thr <= 0.02) {
      drlSt.v += (0 - drlSt.v) * Math.min(1, 8.0 * dt);
    } else if ((!avoidActive && Math.abs(err) < 0.75) || (avoidActive && safe.thr > 0.08)) {
      const spdScale = safe ? Math.max(0.25, Math.min(1, safe.thr / 0.8)) : 1;
      const tgtV = Math.min(maxV, Math.max(0.45, (distGoal ?? d) * 1.05)) * spdScale;
      drlSt.v += (tgtV - drlSt.v) * Math.min(1, 5.5 * dt);
      const mv = Math.min(d, drlSt.v * dt);
      r.position.x -= Math.sin(r.rotation.y) * mv;
      r.position.z -= Math.cos(r.rotation.y) * mv;
      drlSt.phase += mv * 0.25;
    } else {
      drlSt.v += (0 - drlSt.v) * Math.min(1, 8.0 * dt);
      drlSt.phase += Math.abs(dYaw) * 0.35;
    }
    drlPlaceShoes(drlSt.rig.shoesL, drlSt.phase, drlSt.rig.dummy);
    drlPlaceShoes(drlSt.rig.shoesR, drlSt.phase, drlSt.rig.dummy);
  }

  function drlCollarXZ() {
    const r = drlSt.rig.root;
    const y = r.rotation.y + drlSt.rig.turret.rotation.y;
    return [r.position.x - Math.sin(y) * 2.95, r.position.z - Math.cos(y) * 2.95];
  }

  function stepDrlPhysics(dt, drilling) {
    const st = stratumAt(drlSt.holeDepth);
    const overRpm = Math.max(0, drlSt.rpm - st.safeRpm);
    const overPress = Math.max(0, drlSt.press - st.optPress);
    drlSt.torque = Math.min(100, 15 + drlSt.press * 0.65 + overPress * 0.7 + (st.name === 'rock' ? 20 : 0));
    if (st.name === 'sand' && (overRpm > 3 || !drlSt.casingOn)) drlSt.collapseRisk = Math.min(100, drlSt.collapseRisk + (6 + overRpm * 2.2) * dt);
    else drlSt.collapseRisk = Math.max(0, drlSt.collapseRisk - 8 * dt);
    if (drilling) {
      const rate = (drlSt.rpm / 16) * (drlSt.press / st.optPress) * (st.name === 'rock' ? 1.8 : 3.2);
      drlSt.holeDepth = Math.min(DRL_CFG.MAX_DEPTH, drlSt.holeDepth + Math.max(0.4, rate) * dt);
      drlSt.spin += drlSt.rpm * 0.16 * dt;
    }
  }

  function stepDrlAI(dt) {
    drlSt.stageT += dt;
    drlSt.pulseT += dt;
    const st = stratumAt(drlSt.holeDepth);
    const r = drlSt.rig.root;
    const intent = window.EM?.ai?.getIntent?.('drl');
    if (intent) {
      if (isImmobileDuringWork()) {
        if (intent.mode !== 'zone') {
          drlSt.rpm = 0;
          drlSt.v = 0;
          drlSt.yawVel = 0;
          drlSt.holeDepth = Math.max(0, drlSt.holeDepth - 14 * dt);
          drlSt.headY += (5.1 - drlSt.headY) * 3.5 * dt;
          if (drlSt.holeDepth <= 0.05) {
            drlSt.holeDepth = 0;
            drlSt.stage = 'NEXT_PILE';
            drlSt.stageT = 0;
          }
          return;
        }
      } else {
        const dx = intent.tx - r.position.x;
        const dz = intent.tz - r.position.z;
        const dist = Math.hypot(dx, dz);
        const arrR = intent.arrivalR || 1.25;
        if (dist <= arrR) {
          drlSt.v = 0;
          drlSt.yawVel = 0;
          if (intent.mode === 'parade' || intent.mode === 'garage') {
            drlSt.rpm = 0;
            drlSt.holeDepth = 0;
            drlSt.headY += (5.1 - drlSt.headY) * 3.0 * dt;
            if (Number.isFinite(intent.yaw)) {
              const dy = normAngle(intent.yaw - r.rotation.y);
              r.rotation.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.6 * dt);
            }
            if (intent.mode === 'garage') drlSt.stage = 'GARAGE_STANDBY';
          }
          window.EM?.ai?.notifyArrived?.('drl');
          return;
        }
        stepDrlDriveSmooth(dt, r, intent.tx, intent.tz, dist, 1.65);
        return;
      }
    }
    if (drlSt.stage === 'GARAGE_STANDBY') {
      drlSt.stage = 'NEXT_PILE';
      drlSt.stageT = 0;
    }
    if (drlSt.stage === 'LEVEL_MAST') {
      drlSt.tiltX *= 0.9;
      drlSt.tiltZ *= 0.9;
      drlSt.casingOn = true;
      drlSt.headY += (5.1 - drlSt.headY) * 3 * dt;
      if (drlSt.stageT >= 1.2) {
        drlSt.stage = 'DRILL_DOWN';
        drlSt.stageT = 0;
        drlSt.pulseT = 0;
      }
    } else if (drlSt.stage === 'DRILL_DOWN') {
      drlSt.rpm = st.safeRpm;
      drlSt.press = st.optPress;
      drlSt.headY = Math.max(-0.5, 5.1 - (drlSt.holeDepth / DRL_CFG.MAX_DEPTH) * 5.4);
      stepDrlPhysics(dt, true);
      if (drlSt.pulseT >= 0.45) {
        drlSt.pulseT = 0;
        const [cx, cz] = drlCollarXZ();
        window.EM.world?.dig?.(cx, cz, 0.7, 0.12, -1.6);
        const gy = window.EM?.phys?.groundY?.(cx, cz) ?? 0;
        window.EM?.phys?.spawnFX?.(cx, gy + 0.25, cz, (Math.random() - 0.5) * 1.8, 1.4, (Math.random() - 0.5) * 1.8, 0.9, 1.3, 9.8, 'DIRT_WET');
      }
      if (drlSt.holeDepth >= DRL_CFG.MAX_DEPTH || drlSt.stageT >= 5.2) {
        drlSt.stage = 'EXTRACT_SPOIL';
        drlSt.stageT = 0;
        drlSt.pulseT = 0;
      }
    } else if (drlSt.stage === 'EXTRACT_SPOIL') {
      drlSt.headY += (5.2 - drlSt.headY) * 2.6 * dt;
      drlSt.spin += 6 * dt;
      if (drlSt.pulseT >= 0.5 && drlSt.stageT < 1.6) {
        drlSt.pulseT = 0;
        const [cx, cz] = drlCollarXZ();
        window.EM.world?.deposit?.(cx + 1.6, cz, 1.0, 0.45);
        const gy = window.EM?.phys?.groundY?.(cx + 1.4, cz) ?? 0;
        window.EM?.phys?.spawnFX?.(cx + 1.4, gy + 0.35, cz, (Math.random() - 0.5) * 2.2, 1.6, (Math.random() - 0.5) * 2.2, 1.0, 1.4, 9.8, 'DIRT_DRY');
      }
      if (drlSt.stageT >= 2.2) {
        const [cx, cz] = drlCollarXZ();
        drlSt.pilesDone++;
        window.EM?.workflow?.recordPileDrilled?.(cx, cz);
        if (drlSt.ctrlMode === 'PLAYER') {
          window.EM.audio?.playSfx?.('thud');
          window.EM.core.emit('player:process', { kind: 'drl-pile', machine: 'drl', work: 27 });
        }
        const phaseIdx = Math.min(DRL_CFG.PHASE_PILES.length - 1, Math.max(0, window.EM?.ai?.getPhase?.()?.idx || 0));
        const piles = DRL_CFG.PHASE_PILES[phaseIdx] || DRL_CFG.PILES;
        drlSt.pileIdx = (drlSt.pileIdx + 1) % piles.length;
        drlSt.holeDepth = 0;
        drlSt.collapseRisk = 0;
        drlSt.aiPath = null;
        drlSt.stage = 'NEXT_PILE';
        drlSt.stageT = 0;
      }
    } else {
      const phaseIdx = Math.min(DRL_CFG.PHASE_PILES.length - 1, Math.max(0, window.EM?.ai?.getPhase?.()?.idx || 0));
      const piles = DRL_CFG.PHASE_PILES[phaseIdx] || DRL_CFG.PILES;
      const [nx, nz] = piles[drlSt.pileIdx % piles.length];
      const gx = nx;
      const gz = nz + 2.95;
      const distGoal = Math.hypot(gx - r.position.x, gz - r.position.z);
      let wx = gx;
      let wz = gz;
      if (distGoal > 6.5 && window.EM?.ai?.findPath) {
        if (!drlSt.aiPath || Math.hypot(drlSt.aiPath[drlSt.aiPath.length - 1].x - gx, drlSt.aiPath[drlSt.aiPath.length - 1].z - gz) > 2.0) {
          drlSt.aiPath = window.EM.ai.findPath(r.position.x, r.position.z, gx, gz);
          drlSt.aiWpIdx = drlSt.aiPath.length > 1 ? 1 : 0;
        }
        const wp = drlSt.aiPath[Math.min(drlSt.aiWpIdx, drlSt.aiPath.length - 1)];
        if (wp && Math.hypot(wp.x - r.position.x, wp.z - r.position.z) <= 1.8 && drlSt.aiWpIdx < drlSt.aiPath.length - 1) {
          drlSt.aiWpIdx++;
        }
        const cur = drlSt.aiPath[Math.min(drlSt.aiWpIdx, drlSt.aiPath.length - 1)];
        if (cur) { wx = cur.x; wz = cur.z; }
      }
      const dx = wx - r.position.x;
      const dz = wz - r.position.z;
      const d = Math.hypot(dx, dz);
      if (distGoal > 0.35) {
        stepDrlDriveSmooth(dt, r, wx, wz, distGoal, 1.65);
      } else {
        drlSt.v = 0;
        drlSt.yawVel = 0;
        drlSt.aiPath = null;
        r.rotation.y += normAngle(0 - r.rotation.y) * Math.min(1, 3 * dt);
        drlSt.stage = 'LEVEL_MAST';
        drlSt.stageT = 0;
      }
    }
  }

  function stepDrlPlayer(dt, keys) {
    const r = drlSt.rig.root;
    const turn = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
    const drillingActive = !!(keys.KeyE || drlSt.rpm > 2 || drlSt.holeDepth > 0.05);
    if (!drillingActive && (keys.KeyW || keys.KeyS)) {
      const drv = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      drlSt.v = drv * 1.8;
      r.position.x -= Math.sin(r.rotation.y) * drlSt.v * dt;
      r.position.z -= Math.cos(r.rotation.y) * drlSt.v * dt;
      drlSt.phase += drlSt.v * 0.25 * dt;
      drlPlaceShoes(drlSt.rig.shoesL, drlSt.phase, drlSt.rig.dummy);
      drlPlaceShoes(drlSt.rig.shoesR, drlSt.phase, drlSt.rig.dummy);
    } else {
      drlSt.v = 0;
    }
    if (turn !== 0) {
      r.rotation.y += turn * 0.5 * dt;
      drlSt.phase += turn * 0.12 * dt;
      drlPlaceShoes(drlSt.rig.shoesL, drlSt.phase, drlSt.rig.dummy);
      drlPlaceShoes(drlSt.rig.shoesR, -drlSt.phase, drlSt.rig.dummy);
    }
    drlSt.tiltX = Math.max(-0.15, Math.min(0.15, drlSt.tiltX + ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * 0.25 * dt));
    drlSt.tiltZ = Math.max(-0.15, Math.min(0.15, drlSt.tiltZ + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 0.25 * dt));
    if (drillingActive) {
      drlSt.press = Math.max(5, Math.min(100, drlSt.press + ((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)) * 35 * dt));
    }
    drlSt.rpm = Math.max(0, Math.min(36, drlSt.rpm + ((keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0)) * 18 * dt));
    if (keys.KeyR) {
      drlSt.headY = Math.min(5.2, drlSt.headY + 3.2 * dt);
      if (drlSt.holeDepth >= DRL_CFG.MAX_DEPTH && drlSt.headY >= 5.0) {
        const [cx, cz] = drlCollarXZ();
        drlSt.pilesDone++;
        drlSt.holeDepth = 0;
        window.EM?.workflow?.recordPileDrilled?.(cx, cz);
        window.EM.audio?.playSfx?.('thud');
        window.EM.core.emit('player:process', { kind: 'drl-pile', machine: 'drl', work: 27 });
      }
    } else if (drlSt.rpm > 2) {
      drlSt.headY = Math.max(-0.5, 5.1 - (drlSt.holeDepth / DRL_CFG.MAX_DEPTH) * 5.4);
      stepDrlPhysics(dt, true);
    }
    if (keys.KeyF) {
      keys.KeyF = false;
      drlSt.casingOn = !drlSt.casingOn;
    }
  }

  function drlUpdate(dt, keys = drlSt.keys) {
    if (!drlSt.rig) return;
    const hs = window.EM?.phys?.getHealthState?.('drl');
    if (hs?.stopped) {
      drlSt.v = 0;
      drlSt.rpm = 0;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    if (drlSt.ctrlMode === 'PLAYER' && keys.Escape) drlSt.ctrlMode = 'AI';
    const working =
      drlSt.ctrlMode === 'PLAYER'
        ? !!(keys.KeyW || keys.KeyE || keys.KeyR || drlSt.rpm > 2)
        : drlSt.stage === 'DRILL_DOWN' || drlSt.stage === 'EXTRACT_SPOIL';
    if (!window.EM.core.stepHeat('drl', drlSt, working, dtEff)) {
      if (drlSt.ctrlMode === 'AI') stepDrlAI(dtEff);
      else stepDrlPlayer(dtEff, keys);
    }
    const rig = drlSt.rig;
    const lift = Math.max(0, drlSt.headY);
    rig.stickPivot.rotation.set(drlSt.tiltX, 0, drlSt.tiltZ);
    rig.head.position.y = drlSt.headY;
    rig.auger.position.y = drlSt.headY - 1.15;
    rig.auger.rotation.y = drlSt.spin;
    rig.kelly.scale.y = Math.max(0.25, (6.8 - lift) / 7.2);
    rig.kelly.position.y = lift * 0.5 - 0.5;
    rig.casing.visible = drlSt.casingOn;
    groundDriller(rig);
    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (hm) {
      hm.dataset.drlState = JSON.stringify({
        stage: drlSt.stage,
        depth: +drlSt.holeDepth.toFixed(1),
        stratum: stratumAt(drlSt.holeDepth).name,
        rpm: +drlSt.rpm.toFixed(0),
        pilesDone: drlSt.pilesDone
      });
    }
  }

  function getDrlGeoStats() {
    if (!drlSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    drlSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('DRL_')) nodes++;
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
      drlSt.rig = buildDrlRig(THREE, mats);
      const [px, pz] = DRL_CFG.PILES[0];
      drlSt.rig.root.position.set(px, 0, pz + 2.95);
      const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (hm) hm.dataset.drlGeo = JSON.stringify(getDrlGeoStats());
      return drlSt.rig.root;
    },
    update: drlUpdate,
    getRig() {
      return drlSt.rig;
    },
    toggleControl(m) {
      drlSt.ctrlMode = m || (drlSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    },
    isImmobileDuringWork,
    isOnShuttle: () => drlSt.stage === 'NEXT_PILE',
    onWallHit(nx, nz) {
      const r = drlSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * drlSt.v * nx + -Math.cos(r.rotation.y) * drlSt.v * nz < -0.02 || Math.abs(drlSt.v) > 0) drlSt.v = 0;
    },
    getSpeed() {
      return drlSt.v;
    },
    setSpeed(v) {
      drlSt.v = Number(v) || 0;
    },
    getGeoStats: getDrlGeoStats,
    getState() {
      return {
        ctrlMode: drlSt.ctrlMode,
        stage: drlSt.stage,
        holeDepth: drlSt.holeDepth,
        stratum: stratumAt(drlSt.holeDepth).name,
        collapseRisk: drlSt.collapseRisk,
        pilesDone: drlSt.pilesDone,
        immobileDuringWork: isImmobileDuringWork(),
        heat: +drlSt.heat.toFixed(1),
        coolT: +drlSt.coolT.toFixed(1)
      };
    },
    getStats() {
      return { heat: +drlSt.heat.toFixed(1), coolT: +drlSt.coolT.toFixed(1), overheated: drlSt.coolT > 0 };
    },
    getDebug() {
      return {
        v: drlSt.v,
        headY: drlSt.headY,
        rpm: drlSt.rpm,
        press: drlSt.press,
        torque: drlSt.torque,
        spin: drlSt.spin,
        collapseRisk: drlSt.collapseRisk
      };
    }
  };
}
