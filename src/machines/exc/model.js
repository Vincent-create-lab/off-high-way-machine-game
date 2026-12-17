import { PALETTE } from '../../geo/palette.js';
import {
  extrudeBevel,
  taperAlong,
  cylGeo,
  hoseGeo,
  mergeGeos,
  makeMesh,
  addCyl,
  makeInst,
  buildCabShell,
  decalPlane
} from '../../geo/builder.js';

const IS_BUCKET_VIEW = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bucket') === '1';

const EXC_CFG = {
  SPAWN: [-12.0, 0, -2.5],
  YAW0: 0,
  CAP: 1.0,
  DIG_YAW: 0,
  DUMP_YAW: 2.85,
  BF_A: -0.55,
  BF_B: 0.55,
  PERIM: 7.2 + 2 * Math.PI * 0.33,
  ACCEL: 1.2,
  MAX_V: 1.6,
  DECEL: 2.0,
  STEER_YAW: 0.5,
  CTRL_KEYS: ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'],
  STAGE_ZH: { IDLE: '待命', GARAGE_STANDBY: '车库待机', DIG_LOWER: '挖·下斗', DIG_CURL: '挖·收斗', SWING_DUMP: '装·回转', DUMP: '装·卸土', BACKFILL: '回填平整', MOVE_STATION: '沿坑移位' }
};

const EXC_STATIONS_BY_PHASE = [
  [[-12.0, -2.5, 0, 2.85], [16.5, -2.5, 0, -2.85], [-19.5, -11.5, -Math.PI * 0.5, 2.45]],
  [[-12.0, -2.5, 0, 2.85], [16.5, -2.5, 0, -2.85], [-19.5, -11.5, -Math.PI * 0.5, 2.45]],
  [[16.5, -2.5, 0, -2.85], [-12.0, -2.5, 0, 2.85]],
  [[-12.0, -2.5, 0, 2.85], [16.5, -2.5, 0, -2.85]],
  [[-19.8, -6.0, -Math.PI * 0.5, 2.35]],
  [[-19.8, -6.0, -Math.PI * 0.5, 2.35]],
  [[-14.5, 2.0, 0, 2.65]]
];

function updateTrackShoes(im, phase, dummy) {
  const r = 0.33;
  const perim = EXC_CFG.PERIM;
  const N = im.count;
  for (let i = 0; i < N; i++) {
    const u = (((i / N + phase) % 1) + 1) % 1;
    let s = u * perim;
    let y = 0.36;
    let z = 0;
    let rx = 0;
    if (s < 3.6) {
      z = 1.8 - s;
      y = 0.69;
    } else if ((s -= 3.6) < Math.PI * r) {
      const a = s / r;
      z = -1.8 - Math.sin(a) * r;
      y = 0.36 + Math.cos(a) * r;
      rx = -a;
    } else if ((s -= Math.PI * r) < 3.6) {
      z = -1.8 + s;
      y = 0.04;
      rx = Math.PI;
    } else {
      const a = (s - 3.6) / r;
      z = 1.8 + Math.sin(a) * r;
      y = 0.36 - Math.cos(a) * r;
      rx = Math.PI - a;
    }
    dummy.position.set(0, y, z);
    dummy.rotation.set(rx, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  }
  im.instanceMatrix.needsUpdate = true;
}

function buildUndercarriage(THREE, root, mats, dummy) {
  const uGeos = [
    extrudeBevel(
      THREE,
      [[-0.88, -1.04], [0.88, -1.04], [1.02, -0.82], [1.02, 0.82], [0.88, 1.04], [-0.88, 1.04], [-1.02, 0.82], [-1.02, -0.82]],
      0.3,
      0.025,
      'y'
    ).translate(0, 0.62, 0),
    cylGeo(THREE, [0, 0.78, 0], [0, 1.0, 0], 0.72, 16),
    cylGeo(THREE, [0, 0.88, 0], [0, 0.97, 0], 0.95, 24)
  ];
  const hubGeos = [];
  const shoeGeo = extrudeBevel(
    THREE,
    [[-0.08, -0.02], [0.08, -0.02], [0.065, 0.022], [0.022, 0.025], [0.015, 0.052], [-0.015, 0.052], [-0.022, 0.025], [-0.065, 0.022]],
    0.56,
    0.014,
    'x'
  );
  const shoesOut = {};
  for (const [side, xOff] of [['L', -1.1], ['R', 1.1]]) {
    uGeos.push(
      extrudeBevel(THREE, [[-1.78, 0.24], [1.78, 0.24], [1.86, 0.36], [1.78, 0.54], [-1.78, 0.54], [-1.86, 0.36]], 0.42, 0.02, 'x').translate(xOff, 0, 0),
      cylGeo(THREE, [xOff - 0.25, 0.36, -1.8], [xOff + 0.25, 0.36, -1.8], 0.31, 14),
      cylGeo(THREE, [xOff - 0.25, 0.36, 1.8], [xOff + 0.25, 0.36, 1.8], 0.32, 14),
      // Front idler track tensioner recoil spring & grease cylinder
      cylGeo(THREE, [xOff, 0.38, -1.68], [xOff, 0.38, -1.08], 0.125, 10),
      cylGeo(THREE, [xOff, 0.38, -1.08], [xOff, 0.38, -0.78], 0.075, 8)
    );
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      const yc = 0.36 + Math.sin(a) * 0.325;
      const zc = 1.8 + Math.cos(a) * 0.325;
      uGeos.push(cylGeo(THREE, [xOff - 0.24, yc, zc], [xOff + 0.24, yc, zc], 0.028, 6));
    }
    for (const z of [-0.75, 0.75]) uGeos.push(cylGeo(THREE, [xOff - 0.24, 0.58, z], [xOff + 0.24, 0.58, z], 0.1, 10));
    for (let i = 0; i < 6; i++) uGeos.push(cylGeo(THREE, [xOff - 0.25, 0.17, -1.35 + i * 0.54], [xOff + 0.25, 0.17, -1.35 + i * 0.54], 0.095, 10));
    hubGeos.push(cylGeo(THREE, [xOff - 0.3, 0.36, 1.8], [xOff + 0.3, 0.36, 1.8], 0.17, 12));
    const im = new THREE.InstancedMesh(shoeGeo, mats.rust, 42);
    im.name = `EXC_TRACK_${side}_SHOES`;
    im.position.set(xOff, 0, 0);
    im.castShadow = im.receiveShadow = true;
    updateTrackShoes(im, 0, dummy);
    im.computeBoundingSphere();
    root.add(im);
    shoesOut[side] = im;
  }
  root.add(makeMesh(THREE, 'EXC_UNDER_IRON', mergeGeos(THREE, uGeos), mats.iron), makeMesh(THREE, 'EXC_TRACK_HUBS', mergeGeos(THREE, hubGeos), mats.rust));
  return shoesOut;
}

function buildUpperDeck(THREE, turret, mats, rustMid, warnMat, P) {
  turret.add(
    makeMesh(
      THREE,
      'EXC_DECK',
      extrudeBevel(
        THREE,
        [[-1.16, -1.24], [1.16, -1.24], [1.24, -1.06], [1.24, 2.02], [1.08, 2.22], [-1.08, 2.22], [-1.24, 2.02], [-1.24, -1.06]],
        0.36,
        0.025,
        'y'
      ),
      rustMid,
      [0, 0.2, 0]
    )
  );
  const houseG = extrudeBevel(THREE, [[-0.52, 0.42], [1.62, 0.42], [1.74, 0.88], [1.56, 1.24], [-0.28, 1.24], [-0.54, 0.92]], 2.4, 0.03, 'x');
  turret.add(makeMesh(THREE, 'EXC_HOUSE', houseG, mats.body));
  turret.add(
    makeMesh(
      THREE,
      'EXC_COUNTERWEIGHT',
      extrudeBevel(
        THREE,
        [[-1.24, 1.66], [1.24, 1.66], [1.24, 2.08], [1.04, 2.3], [0.55, 2.36], [-0.55, 2.36], [-1.04, 2.3], [-1.24, 2.08]],
        0.94,
        0.04,
        'y'
      ),
      mats.bodyDk,
      [0, 0.65, 0]
    )
  );

  // Transparent panoramic excavator cab with visible operator seat & twin pilot joysticks
  const cab = buildCabShell(
    THREE,
    {
      namePrefix: 'EXC_CAB',
      w: 1.0,
      l: 1.44,
      skirtH: 0.44,
      cabH: 1.5,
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
  cab.position.set(-0.76, 0.42, -0.38);
  turret.add(cab);

  const ironG = [
    extrudeBevel(THREE, [[0.48, 1.24], [1.6, 1.24], [1.54, 1.44], [0.54, 1.44]], 1.4, 0.02, 'x').translate(0.2, 0, 0),
    extrudeBevel(THREE, [[0.58, 0.48], [1.5, 0.48], [1.5, 0.78], [0.58, 0.78]], 0.06, 0.015, 'x').translate(-1.22, 0, 0),
    extrudeBevel(THREE, [[-0.35, 0.42], [0.15, 0.42], [0.15, 0.72], [-0.35, 0.72]], 0.25, 0.015, 'x').translate(1.14, 0, 0),
    cylGeo(THREE, [0.65, 1.24, 1.22], [0.65, 1.56, 1.22], 0.12, 12),
    hoseGeo(THREE, [[0.65, 1.52, 1.22], [0.65, 1.88, 1.24], [0.68, 2.02, 1.34], [0.76, 2.07, 1.46]], 0.052),
    cylGeo(THREE, [0.92, 1.24, -0.15], [0.92, 1.32, -0.15], 0.06, 10),
    cylGeo(THREE, [0.92, 1.32, -0.15], [0.92, 1.36, -0.15], 0.085, 12),
    cylGeo(THREE, [-1.24, 1.55, -0.95], [-1.42, 1.62, -1.1], 0.018, 6),
    cylGeo(THREE, [1.14, 1.24, -0.92], [1.3, 1.6, -1.08], 0.018, 6),
    cylGeo(THREE, [-1.28, 0.92, -0.22], [-1.28, 1.08, -0.22], 0.03, 8)
  ];
  // Roof FOPS falling-object protective guard grille over cab
  for (let fi = 0; fi < 5; fi++) {
    const fz = -0.92 + fi * 0.28;
    ironG.push(cylGeo(THREE, [-1.24, 1.98, fz], [-0.28, 1.98, fz], 0.02, 6));
  }
  for (const fx of [-1.24, -0.76, -0.28]) {
    ironG.push(cylGeo(THREE, [fx, 1.98, -0.96], [fx, 1.98, 0.24], 0.022, 6));
  }
  for (const [x, y, z] of [[-1.42, 1.62, -1.1], [1.3, 1.6, -1.08]]) {
    ironG.push(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 12).rotateX(Math.PI * 0.5).scale(0.8, 1.55, 1).translate(x, y, z));
  }
  for (const [a, b] of [
    [[-1.18, 1.68, 0.45], [-0.3, 1.68, 0.45]],
    [[-1.18, 1.68, 0.45], [-1.18, 1.68, 1.72]],
    [[1.18, 1.68, 0.2], [1.18, 1.68, 1.72]]
  ]) {
    ironG.push(cylGeo(THREE, a, b, 0.03, 8));
  }
  for (const [x, z] of [[-1.18, 0.45], [-0.3, 0.45], [-1.18, 1.08], [-1.18, 1.72], [1.18, 0.2], [1.18, 0.96], [1.18, 1.72]]) {
    ironG.push(cylGeo(THREE, [x, 1.26, z], [x, 1.68, z], 0.028, 6));
  }
  const lensG = [];
  for (const [x, y, z0, z1] of [[-1.06, 1.94, -1.1, -1.18], [-0.46, 1.94, -1.1, -1.18], [0, 1.28, 1.64, 1.72]]) {
    ironG.push(cylGeo(THREE, [x, y, z0], [x, y, z1], 0.065, 10));
    lensG.push(cylGeo(THREE, [x, y, z1], [x, y, z1 + Math.sign(z1 - z0) * 0.012], 0.055, 10));
  }
  turret.add(makeMesh(THREE, 'EXC_UPPER_IRON', mergeGeos(THREE, ironG), mats.iron));
  turret.add(makeMesh(THREE, 'EXC_WORK_LIGHTS', mergeGeos(THREE, lensG), new THREE.MeshBasicMaterial({ color: P.SKY_LOW })));
  turret.add(makeMesh(THREE, 'EXC_BEACON', cylGeo(THREE, [-0.3, 1.98, 0.2], [-0.3, 2.15, 0.2], 0.075, 10), warnMat));
}

function buildDecals(THREE, turret, boomP, P) {
  let mat;
  if (typeof document === 'undefined') {
    mat = new THREE.MeshStandardMaterial({ color: P.YELLOW_LT, transparent: true, roughness: 0.72, metalness: 0.18 });
  } else {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const c = cv.getContext('2d');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'italic 900 92px sans-serif';
    c.lineWidth = 12;
    c.strokeStyle = P.INK_BROWN;
    c.fillStyle = P.UI_TEXT;
    c.strokeText('SITEBUILD', 256, 128);
    c.fillText('SITEBUILD', 256, 128);
    c.font = '900 84px sans-serif';
    c.lineWidth = 10;
    c.strokeStyle = P.UI_INK;
    c.fillStyle = P.UI_TEXT;
    c.strokeText('EX-100 Pro', 768, 114);
    c.fillText('EX-100 Pro', 768, 114);
    c.fillStyle = P.YELLOW_LT;
    c.fillRect(566, 174, 404, 16);
    c.font = '900 84px sans-serif';
    c.fillStyle = P.UI_TEXT;
    c.strokeStyle = P.UI_INK;
    c.lineWidth = 10;
    c.strokeText('G-TECH', 256, 330);
    c.fillText('G-TECH', 256, 330);
    c.fillStyle = P.YELLOW_LT;
    c.fillRect(96, 382, 320, 10);
    c.font = '900 66px sans-serif';
    c.fillStyle = P.UI_TEXT;
    c.strokeText('21t', 256, 438);
    c.fillText('21t', 256, 438);
    c.save();
    c.beginPath();
    c.rect(512, 256, 512, 256);
    c.clip();
    c.fillStyle = P.YELLOW_LT;
    c.fillRect(512, 256, 512, 256);
    c.fillStyle = P.UI_INK;
    for (let x = 360; x < 1120; x += 68) {
      c.beginPath();
      c.moveTo(x, 512);
      c.lineTo(x + 34, 512);
      c.lineTo(x + 290, 256);
      c.lineTo(x + 256, 256);
      c.fill();
    }
    c.restore();
    c.fillStyle = P.RUST;
    c.globalAlpha = 0.15;
    for (let i = 0; i < 96; i++) {
      c.fillRect(((i * 97 + 31) % 990) + 12, ((i * 53 + 17) % 480) + 12, 6 + (i % 14), 3 + (i % 7));
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.72,
      metalness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
  }
  const UV = { SB: [0, 0.5, 0.5, 1], EX: [0.5, 0.5, 1, 1], GT: [0, 0, 0.5, 0.5], HZ: [0.5, 0, 1, 0.5] };
  const dp = (w, h, uv, p, ry, rz = 0) => {
    const g = decalPlane(THREE, w, h, uv, [0, 0, 0], 0);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    return g.translate(...p);
  };
  const pi2 = Math.PI * 0.5;
  const dh = makeMesh(
    THREE,
    'EXC_DECALS_HOUSE',
    mergeGeos(THREE, [
      dp(1.2, 0.28, UV.EX, [-1.236, 0.96, 0.92], -pi2),
      dp(1.2, 0.28, UV.EX, [1.236, 0.96, 0.92], pi2),
      dp(0.9, 0.3, UV.GT, [0, 0.74, 2.406], 0),
      dp(0.5, 0.12, UV.EX, [-1.275, 0.62, -0.68], -pi2),
      dp(1.08, 0.12, UV.HZ, [0, 0.26, 2.406], 0),
      dp(0.5, 0.12, UV.HZ, [-0.81, 0.26, 2.371], -0.12),
      dp(0.5, 0.12, UV.HZ, [0.81, 0.26, 2.371], 0.12),
      dp(0.42, 0.12, UV.HZ, [-1.286, 0.26, 1.87], -pi2),
      dp(0.42, 0.12, UV.HZ, [1.286, 0.26, 1.87], pi2)
    ]),
    mat
  );
  const db = makeMesh(
    THREE,
    'EXC_DECALS_BOOM',
    mergeGeos(THREE, [
      dp(1.6, 0.22, UV.SB, [-0.226, 0.325, -0.98], -pi2, -0.26),
      dp(1.6, 0.22, UV.SB, [0.226, 0.325, -0.98], pi2, 0.26)
    ]),
    mat
  );
  dh.castShadow = db.castShadow = dh.receiveShadow = db.receiveShadow = false;
  turret.add(dh);
  boomP.add(db);
}

function buildBucket(THREE, stickPivot, mats) {
  const bp = new THREE.Group();
  bp.name = 'EXC_BUCKET_PIVOT';
  bp.position.set(0, 0, -2.4);
  const rIn = 0.36;
  const rOut = 0.44;
  const cz = 0.1;
  const cy = -0.35;
  const arc = [];
  const rib = [];
  for (let i = 0; i <= 9; i++) {
    const a = Math.PI - 1.08 + (i / 9) * 2.43;
    arc.push([cz + Math.cos(a) * rOut, cy + Math.sin(a) * rOut]);
    rib.push([cz + Math.cos(a) * rOut, cy + Math.sin(a) * rOut]);
  }
  arc.push([0.44, -0.845], [0.43, -0.765]);
  for (let i = 9; i >= 0; i--) {
    const a = Math.PI - 1.08 + (i / 9) * 2.43;
    arc.push([cz + Math.cos(a) * rIn, cy + Math.sin(a) * rIn]);
  }
  rib.push([0.38, -0.84], [0.38, -0.9]);
  for (let i = 9; i >= 0; i--) {
    const a = Math.PI - 1.08 + (i / 9) * 2.43;
    rib.push([cz + Math.cos(a) * (rOut + 0.06), cy + Math.sin(a) * (rOut + 0.06)]);
  }
  const ribGeo = extrudeBevel(THREE, rib, 0.06, 0.01, 'x');
  bp.add(
    makeMesh(
      THREE,
      'EXC_BUCKET_BACK',
      mergeGeos(THREE, [extrudeBevel(THREE, arc, 1.14, 0.015, 'x'), ...[-0.36, 0, 0.36].map((x) => ribGeo.clone().translate(x, 0, 0))]),
      mats.rust
    )
  );
  const sideP = [[0.08, 0.02], [0.18, -0.36], [0.44, -0.78], [0.44, -0.85], [0, -0.78], [-0.28, -0.62], [-0.34, -0.35], [-0.26, -0.08], [-0.1, 0.04]];
  const sL = extrudeBevel(THREE, sideP, 0.05, 0.012, 'x');
  const sR = sL.clone();
  const lip = extrudeBevel(THREE, [[0.51, -0.875], [0.4, -0.85], [0.4, -0.765], [0.51, -0.795]], 1.17, 0.015, 'x');
  const stL = extrudeBevel(THREE, [[0.08, -0.04], [-0.06, -0.05], [-0.06, 0.05], [0.08, 0.02]], 0.05, 0.008, 'x').rotateY(0.3).translate(-0.575, -0.58, 0.34);
  const stR = extrudeBevel(THREE, [[0.08, -0.04], [-0.06, -0.05], [-0.06, 0.05], [0.08, 0.02]], 0.05, 0.008, 'x').rotateY(-0.3).translate(0.575, -0.58, 0.34);
  bp.add(makeMesh(THREE, 'EXC_BUCKET_SIDES', mergeGeos(THREE, [sL.translate(-0.56, 0, 0), sR.translate(0.56, 0, 0), lip, stL, stR]), mats.iron));

  const tG = extrudeBevel(THREE, [[0.44, -0.87], [0.44, -0.78], [0.69, -0.905], [0.69, -0.935]], 0.08, 0.01, 'x');
  bp.add(makeInst(THREE, 'EXC_BUCKET_TEETH', tG, mats.iron, [-0.46, -0.23, 0, 0.23, 0.46].map((x) => [[x, 0, 0]])));

  const ear = extrudeBevel(THREE, [[0.08, -0.05], [-0.26, -0.08], [-0.28, 0.03], [-0.06, 0.05], [0.08, 0.04]], 0.05, 0.01, 'x');
  const eL = ear.clone().translate(-0.2, 0, 0);
  const eR = ear.translate(0.2, 0, 0);
  const link = extrudeBevel(THREE, [[0.04, -0.04], [-0.24, -0.06], [-0.24, 0.02], [0.04, 0.03]], 0.14, 0.012, 'x');
  bp.add(
    makeMesh(
      THREE,
      'EXC_BUCKET_EARS',
      mergeGeos(THREE, [eL, eR, link, cylGeo(THREE, [-0.27, 0, 0], [0.27, 0, 0], 0.055, 10), cylGeo(THREE, [-0.27, -0.02, -0.22], [0.27, -0.02, -0.22], 0.045, 10)]),
      mats.iron
    )
  );
  const load = makeMesh(THREE, 'EXC_LOAD', extrudeBevel(THREE, [[0.38, -0.73], [-0.16, -0.7], [-0.26, -0.36], [-0.06, -0.22], [0.26, -0.46]], 0.94, 0.03, 'x'), mats.dirt);
  load.visible = false;
  bp.add(load);
  stickPivot.add(bp);
  return { bucketPivot: bp, load };
}

function buildArmChain(THREE, turret, mats, P) {
  const boomP = new THREE.Group();
  boomP.name = 'EXC_BOOM_PIVOT';
  boomP.position.set(0.25, 0.8, -0.65);
  boomP.add(
    makeMesh(
      THREE,
      'EXC_BOOM',
      taperAlong(extrudeBevel(THREE, [[0.14, -0.24], [-1.92, 0.36], [-3.86, -0.14], [-3.86, 0.16], [-1.92, 0.78], [0.08, 0.31]], 0.42, 0.03, 'x'), 0.74, -0.24, 0.78),
      mats.body
    )
  );
  const lug = extrudeBevel(THREE, [[-0.25, -0.28], [0.22, -0.28], [0.22, 0.22], [-0.25, 0.22]], 0.08, 0.015, 'x');
  boomP.add(
    makeMesh(
      THREE,
      'EXC_BOOM_LUGS',
      mergeGeos(THREE, [
        lug.clone().translate(-0.28, 0, 0),
        lug.translate(0.28, 0, 0),
        cylGeo(THREE, [-0.32, 0, 0], [0.32, 0, 0], 0.11, 12),
        cylGeo(THREE, [-0.26, 0, -3.8], [0.26, 0, -3.8], 0.085, 10)
      ]),
      mats.iron
    )
  );
  addCyl(THREE, boomP, 'EXC_CYL_BOOM_L', [-0.3, -0.36, 0.15], [-0.3, 0.24, -1.75], 0.1, mats.iron, mats.steel);
  addCyl(THREE, boomP, 'EXC_CYL_BOOM_R', [0.3, -0.36, 0.15], [0.3, 0.24, -1.75], 0.1, mats.iron, mats.steel);
  addCyl(THREE, boomP, 'EXC_CYL_STICK', [0, 0.86, -1.1], [0, 0.44, -3.35], 0.09, mats.iron, mats.steel);
  boomP.add(
    makeMesh(
      THREE,
      'EXC_HOSES',
      mergeGeos(THREE, [
        hoseGeo(THREE, [[-0.16, -0.04, 0.36], [-0.24, -0.18, 0.05], [-0.3, -0.34, -0.35], [-0.3, -0.16, -0.88]]),
        hoseGeo(THREE, [[0.16, -0.04, 0.36], [0.24, -0.18, 0.05], [0.3, -0.34, -0.35], [0.3, -0.16, -0.88]]),
        hoseGeo(THREE, [[-0.18, 0.08, 0.34], [-0.26, 0.38, -0.2], [-0.26, 0.78, -0.9], [-0.14, 0.88, -1.3], [0, 0.84, -1.55]])
      ]),
      mats.iron
    )
  );
  const stickP = new THREE.Group();
  stickP.name = 'EXC_STICK_PIVOT';
  stickP.position.set(0, 0, -3.8);
  stickP.add(
    makeMesh(
      THREE,
      'EXC_STICK',
      taperAlong(extrudeBevel(THREE, [[0.48, -0.14], [0.48, 0.24], [0, 0.22], [-2.44, 0.11], [-2.44, -0.11], [0, -0.22]], 0.34, 0.025, 'x'), 0.76, -0.22, 0.24),
      mats.bodyDk
    )
  );
  addCyl(THREE, stickP, 'EXC_CYL_BUCKET', [0, 0.34, -0.15], [0, 0.24, -2.05], 0.08, mats.iron, mats.steel);
  const bk = buildBucket(THREE, stickP, mats);
  buildDecals(THREE, turret, boomP, P);
  boomP.add(stickP);
  turret.add(boomP);
  return { boomPivot: boomP, stickPivot: stickP, ...bk };
}

export function buildExcRig(THREE, mats) {
  const root = new THREE.Group();
  root.name = 'EXC_ROOT';
  const P = PALETTE;
  const gMap = mats.body.gradientMap;
  const dummy = new THREE.Object3D();
  const rustMid = new THREE.MeshToonMaterial({ color: P.RUST, gradientMap: gMap });
  const warnMat = new THREE.MeshToonMaterial({ color: P.UI_WARN, gradientMap: gMap });
  const shoes = buildUndercarriage(THREE, root, mats, dummy);
  const turret = new THREE.Group();
  turret.name = 'EXC_TURRET';
  turret.position.set(0, 1.0, 0);
  buildUpperDeck(THREE, turret, mats, rustMid, warnMat, P);
  const chain = buildArmChain(THREE, turret, mats, P);
  root.add(turret);
  return { root, turret, shoesL: shoes.L, shoesR: shoes.R, dummy, ...chain };
}

export function buildExcModule() {
  const excSt = {
    rig: null,
    ctrlMode: 'AI',
    stage: 'IDLE',
    stageT: 0,
    pulseT: 0,
    hudT: 0,
    loadM3: 0,
    scoops: 0,
    stationIdx: 0,
    aiPath: null,
    aiWpIdx: 0,
    totalDug: 0,
    totalDumped: 0,
    reach: 4.5,
    yOff: 0.65,
    v: 0,
    vL: 0,
    vR: 0,
    yawRate: 0,
    phaseL: 0,
    phaseR: 0,
    scoopAwarded: false,
    dumpAccum: 0,
    compactPulses: 0,
    heat: 0,
    coolT: 0,
    heatWarned: false
  };

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function slewToward(targetYaw, speed, dt) {
    const err = normAngle(targetYaw - excSt.rig.turret.rotation.y);
    const st = Math.sign(err) * Math.min(Math.abs(err), speed * dt);
    excSt.rig.turret.rotation.y += st;
    return err - st;
  }

  function aimAndSolve(reach, yOff) {
    const phys = window.EM.phys;
    const r = excSt.rig.root;
    const yaw = r.rotation.y + excSt.rig.turret.rotation.y;
    const tx = r.position.x - Math.sin(yaw) * reach;
    const tz = r.position.z - Math.cos(yaw) * reach;
    return phys.solveIK({ x: tx, y: phys.groundY(tx, tz) + yOff, z: tz });
  }

  function setStage(next) {
    excSt.stage = next;
    excSt.stageT = 0;
    excSt.pulseT = 0;
  }

  function tryDigAtBucket(depth) {
    const bs = window.EM.phys.contacts.bucketSphere;
    if (!bs.touching || excSt.loadM3 >= EXC_CFG.CAP) return 0;
    const take = Math.min(window.EM.world.dig(bs.center[0], bs.center[2], 1.15, depth).volume, EXC_CFG.CAP - excSt.loadM3);
    excSt.loadM3 += take;
    excSt.totalDug += take;
    return take;
  }

  function tryDumpAtBucket(amount) {
    if (excSt.loadM3 <= 0.001) return 0;
    const bs = window.EM.phys.contacts.bucketSphere;
    const give = Math.min(excSt.loadM3, amount);
    window.EM.world.deposit(bs.center[0], bs.center[2], 1.3, give);
    window.EM?.workflow?.produceSpoil?.(give, bs.center[0], bs.center[2]);
    excSt.loadM3 -= give;
    excSt.totalDumped += give;
    return give;
  }

  function isImmobileDuringWork() {
    return excSt.stage === 'DIG_LOWER' || excSt.stage === 'DIG_CURL';
  }

  function activeExcStation() {
    const pi = Math.min(EXC_STATIONS_BY_PHASE.length - 1, Math.max(0, window.EM?.ai?.getPhase?.()?.idx || 0));
    const list = EXC_STATIONS_BY_PHASE[pi] || EXC_STATIONS_BY_PHASE[0];
    return list[excSt.stationIdx % list.length];
  }

  function stepAI(dt) {
    const r = excSt.rig.root;
    const intent = window.EM?.ai?.getIntent?.('exc');
    if (intent) {
      if (isImmobileDuringWork()) {
        if (intent.mode !== 'zone') {
          aimAndSolve(4.2, 1.35);
          excSt.v = excSt.vL = excSt.vR = 0;
          setStage('IDLE');
          return true;
        }
      } else {
        const dx = intent.tx - r.position.x;
        const dz = intent.tz - r.position.z;
        const dist = Math.hypot(dx, dz);
        const arrR = intent.arrivalR || 1.2;
        aimAndSolve(4.2, 1.25);
        if (dist <= arrR) {
          excSt.v = excSt.vL = excSt.vR = 0;
          if ((intent.mode === 'parade' || intent.mode === 'garage') && Number.isFinite(intent.yaw)) {
            const dy = normAngle(intent.yaw - r.rotation.y);
            r.rotation.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.8 * dt);
            slewToward(0, 2.2, dt);
            if (intent.mode === 'garage') excSt.stage = 'GARAGE_STANDBY';
          }
          window.EM?.ai?.notifyArrived?.('exc');
          return true;
        }
        const err = normAngle(Math.atan2(-dx, -dz) - r.rotation.y);
        const safe = window.EM?.ai?.steerSafe?.('exc', intent.tx, intent.tz, Math.abs(err) < 0.65 ? 0.7 : 0, Math.max(-1, Math.min(1, err * 1.5)));
        const steerErr = safe ? safe.str * 0.65 : err;
        const maxTurn = EXC_CFG.STEER_YAW * 1.6 * dt;
        const dYaw = Math.max(-maxTurn, Math.min(maxTurn, Math.abs(err) >= 0.65 ? err : steerErr));
        r.rotation.y += dYaw;
        if (Math.abs(err) < 0.65 && (!safe || safe.thr > 0.05)) {
          const tgtV = Math.min(EXC_CFG.MAX_V, Math.max(0.45, dist * 0.9)) * (safe ? Math.max(0.1, safe.thr / 0.7) : 1);
          excSt.v += (tgtV - excSt.v) * Math.min(1, 3.0 * dt);
          r.position.x -= Math.sin(r.rotation.y) * excSt.v * dt;
          r.position.z -= Math.cos(r.rotation.y) * excSt.v * dt;
          excSt.vL = excSt.v - dYaw * 1.4;
          excSt.vR = excSt.v + dYaw * 1.4;
        } else {
          excSt.v = 0;
          excSt.vL = -Math.sign(err) * 0.9;
          excSt.vR = Math.sign(err) * 0.9;
        }
        excSt.phaseL += (excSt.vL * dt) / EXC_CFG.PERIM;
        excSt.phaseR += (excSt.vR * dt) / EXC_CFG.PERIM;
        updateTrackShoes(excSt.rig.shoesL, excSt.phaseL, excSt.rig.dummy);
        updateTrackShoes(excSt.rig.shoesR, excSt.phaseR, excSt.rig.dummy);
        return true;
      }
    }
    if (excSt.stage === 'GARAGE_STANDBY') {
      setStage('IDLE');
    }
    const bs = window.EM.phys.contacts.bucketSphere;
    const stn = activeExcStation();
    excSt.stageT += dt;
    excSt.pulseT += dt;
    if (excSt.stage === 'IDLE') {
      aimAndSolve(4.5, 0.85);
      if (excSt.stageT >= 0.3) setStage('DIG_LOWER');
    } else if (excSt.stage === 'DIG_LOWER') {
      const yawErr = normAngle(stn[2] - r.rotation.y);
      if (Math.abs(yawErr) > 0.08) r.rotation.y += Math.sign(yawErr) * Math.min(Math.abs(yawErr), 0.7 * dt);
      const err = slewToward(EXC_CFG.DIG_YAW, 1.35, dt);
      aimAndSolve(4.8, -0.35);
      if (Math.abs(err) < 0.08 && (bs.touching || excSt.stageT > 1.8)) setStage('DIG_CURL');
    } else if (excSt.stage === 'DIG_CURL') {
      aimAndSolve(4.8 - 1.2 * Math.min(1, excSt.stageT / 1.3), -0.38);
      if (excSt.pulseT >= 0.1) {
        excSt.pulseT = 0;
        tryDigAtBucket(0.11);
      }
      if (excSt.loadM3 >= EXC_CFG.CAP * 0.9 || excSt.stageT >= 1.5) setStage('SWING_DUMP');
    } else if (excSt.stage === 'SWING_DUMP') {
      aimAndSolve(4.35, 1.55);
      if (Math.abs(slewToward(stn[3] ?? EXC_CFG.DUMP_YAW, 1.35, dt)) < 0.06) setStage('DUMP');
    } else if (excSt.stage === 'DUMP') {
      aimAndSolve(4.35, 0.75);
      if (excSt.pulseT >= 0.08) {
        excSt.pulseT = 0;
        tryDumpAtBucket(0.28);
      }
      if (excSt.loadM3 <= 0.01 && excSt.stageT >= 0.45) {
        excSt.scoops++;
        setStage(excSt.scoops < 2 ? 'DIG_LOWER' : 'BACKFILL');
      }
    } else if (excSt.stage === 'BACKFILL') {
      slewToward(EXC_CFG.BF_A + (EXC_CFG.BF_B - EXC_CFG.BF_A) * Math.min(1, excSt.stageT / 2.2), 1.4, dt);
      aimAndSolve(4.3, -0.22);
      if (bs.touching && excSt.pulseT >= 0.12) {
        excSt.pulseT = 0;
        const d = window.EM.world.dig(bs.center[0], bs.center[2], 1.1, 0.04);
        if (d.volume > 0) window.EM.world.deposit(bs.center[0], bs.center[2] - 0.6, 1.2, d.volume);
        window.EM.world.compact(bs.center[0], bs.center[2], 1.25, 0.45);
      }
      if (excSt.stageT >= 2.2) {
        excSt.scoops = 0;
        const pi = Math.min(EXC_STATIONS_BY_PHASE.length - 1, Math.max(0, window.EM?.ai?.getPhase?.()?.idx || 0));
        const list = EXC_STATIONS_BY_PHASE[pi] || EXC_STATIONS_BY_PHASE[0];
        if (list.length > 1) {
          excSt.stationIdx = (excSt.stationIdx + 1) % list.length;
          excSt.aiPath = null;
          setStage('MOVE_STATION');
        } else {
          setStage('IDLE');
        }
      }
    } else if (excSt.stage === 'MOVE_STATION') {
      aimAndSolve(4.1, 1.3);
      slewToward(0, 1.5, dt);
      const tgt = activeExcStation();
      if (!excSt.aiPath) {
        excSt.aiPath = window.EM?.ai?.findPath ? window.EM.ai.findPath(r.position.x, r.position.z, tgt[0], tgt[1]) : [{ x: tgt[0], z: tgt[1] }];
        excSt.aiWpIdx = excSt.aiPath.length > 1 ? 1 : 0;
      }
      const wp = excSt.aiPath[Math.min(excSt.aiWpIdx, excSt.aiPath.length - 1)] || { x: tgt[0], z: tgt[1] };
      const dx = wp.x - r.position.x;
      const dz = wp.z - r.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 1.35) {
        if (excSt.aiWpIdx < excSt.aiPath.length - 1) excSt.aiWpIdx++;
        else {
          excSt.aiPath = null;
          excSt.v = excSt.vL = excSt.vR = 0;
          setStage('IDLE');
          return true;
        }
      } else {
        const err = normAngle(Math.atan2(-dx, -dz) - r.rotation.y);
        const safe = window.EM?.ai?.steerSafe?.('exc', wp.x, wp.z, Math.abs(err) < 0.65 ? 0.7 : 0, Math.max(-1, Math.min(1, err * 1.5)));
        const maxTurn = EXC_CFG.STEER_YAW * 1.6 * dt;
        const dYaw = Math.max(-maxTurn, Math.min(maxTurn, Math.abs(err) >= 0.65 ? err : (safe ? safe.str * 0.65 : err)));
        r.rotation.y += dYaw;
        if (Math.abs(err) < 0.65 && (!safe || safe.thr > 0.05)) {
          excSt.v = Math.min(EXC_CFG.MAX_V, Math.max(0.45, dist * 0.9)) * (safe ? Math.max(0.1, safe.thr / 0.7) : 1);
          r.position.x -= Math.sin(r.rotation.y) * excSt.v * dt;
          r.position.z -= Math.cos(r.rotation.y) * excSt.v * dt;
          excSt.vL = excSt.v - dYaw * 1.4;
          excSt.vR = excSt.v + dYaw * 1.4;
        } else {
          excSt.v = 0;
          excSt.vL = -Math.sign(err) * 0.9;
          excSt.vR = Math.sign(err) * 0.9;
        }
        excSt.phaseL += (excSt.vL * dt) / EXC_CFG.PERIM;
        excSt.phaseR += (excSt.vR * dt) / EXC_CFG.PERIM;
        updateTrackShoes(excSt.rig.shoesL, excSt.phaseL, excSt.rig.dummy);
        updateTrackShoes(excSt.rig.shoesR, excSt.phaseR, excSt.rig.dummy);
        return true;
      }
      if (excSt.stageT > 16) {
        excSt.aiPath = null;
        setStage('IDLE');
      }
    }
    return false;
  }

  function stepDrive(dt, input, isPlayer) {
    const r = excSt.rig.root;
    const mul = isPlayer && input.ShiftLeft ? 0.35 : 1;
    const maxV = EXC_CFG.MAX_V * mul;
    const drive = isPlayer ? (input.KeyW ? 1 : 0) - (input.KeyS ? 1 : 0) : 0;
    const turn = isPlayer ? (input.KeyA ? 1 : 0) - (input.KeyD ? 1 : 0) : 0;
    if (drive !== 0) {
      excSt.v = Math.max(-maxV, Math.min(maxV, excSt.v + drive * (excSt.v * drive < 0 ? EXC_CFG.DECEL : EXC_CFG.ACCEL * mul) * dt));
    } else {
      const drop = EXC_CFG.DECEL * dt;
      excSt.v = Math.abs(excSt.v) <= drop ? 0 : excSt.v - Math.sign(excSt.v) * drop;
    }
    if (drive !== 0 && turn !== 0) {
      excSt.yawRate = turn * EXC_CFG.STEER_YAW * mul * (excSt.v !== 0 ? Math.sign(excSt.v) : drive);
      r.rotation.y += excSt.yawRate * dt;
      excSt.vL = excSt.v * (turn > 0 ? 0.5 : 1.5);
      excSt.vR = excSt.v * (turn > 0 ? 1.5 : 0.5);
    } else {
      excSt.yawRate = 0;
      excSt.vL = excSt.v;
      excSt.vR = excSt.v;
      if (isPlayer && turn !== 0) excSt.rig.turret.rotation.y += turn * 1.25 * mul * dt;
    }
    r.position.x -= Math.sin(r.rotation.y) * excSt.v * dt;
    r.position.z -= Math.cos(r.rotation.y) * excSt.v * dt;
    if (excSt.vL !== 0 || excSt.vR !== 0) {
      excSt.phaseL += (excSt.vL * dt) / EXC_CFG.PERIM;
      excSt.phaseR += (excSt.vR * dt) / EXC_CFG.PERIM;
      updateTrackShoes(excSt.rig.shoesL, excSt.phaseL, excSt.rig.dummy);
      updateTrackShoes(excSt.rig.shoesR, excSt.phaseR, excSt.rig.dummy);
    }
  }

  function stepPlayer(dt, input) {
    const mul = input.ShiftLeft ? 0.35 : 1;
    stepDrive(dt, input, true);
    excSt.reach = Math.min(5.8, Math.max(2.6, excSt.reach + ((input.ArrowUp ? 1 : 0) - (input.ArrowDown ? 1 : 0)) * 2.0 * mul * dt));
    excSt.yOff = Math.min(2.2, Math.max(-2.0, excSt.yOff + ((input.ArrowRight ? 1 : 0) - (input.ArrowLeft ? 1 : 0)) * 1.8 * mul * dt));
    aimAndSolve(excSt.reach, excSt.yOff);
    excSt.pulseT += dt;
    if ((input.Space || input.Enter) && excSt.pulseT >= 0.1) {
      excSt.pulseT = 0;
      const bs = window.EM.phys.contacts.bucketSphere;
      if (bs.touching && excSt.loadM3 < EXC_CFG.CAP) {
        tryDigAtBucket(0.14);
        if (!excSt.scoopAwarded && excSt.loadM3 >= 0.85) {
          excSt.scoopAwarded = true;
          window.EM.audio?.playSfx?.('dig');
          window.EM.core.emit('player:process', { kind: 'scoop', machine: 'exc', bonus: 10 });
        }
      } else if (excSt.loadM3 > 0.02) {
        excSt.dumpAccum += tryDumpAtBucket(0.35);
        if (excSt.loadM3 <= 0.02) {
          window.EM.audio?.playSfx?.('dump');
          if (excSt.dumpAccum >= 0.6) window.EM.core.emit('player:process', { kind: 'dump', machine: 'exc', bonus: 12 });
          excSt.dumpAccum = 0;
          excSt.scoopAwarded = false;
        }
      } else if (bs.touching) {
        window.EM.world.compact(bs.center[0], bs.center[2], 1.2, 0.35);
        if (++excSt.compactPulses >= 5) {
          excSt.compactPulses = 0;
          window.EM.core.emit('player:process', { kind: 'compact', machine: 'exc', bonus: 8 });
        }
      }
    }
  }

  function syncHud(force) {
    if (excSt.rig?.load) {
      const r = excSt.loadM3 / EXC_CFG.CAP;
      excSt.rig.load.visible = r > 0.02;
      excSt.rig.load.scale.y = Math.max(0.15, r);
    }
    if (!force && excSt.hudT < 0.15) return;
    excSt.hudT = 0;
    if ((window.EM.selectedId || 'exc') !== 'exc') return;
    const elM = typeof document !== 'undefined' && document.getElementById('hud-mach');
    const elBtn = typeof document !== 'undefined' && document.getElementById('btn-takeover');
    if (elM) elM.textContent = `挖掘机 · ${excSt.ctrlMode === 'AI' ? EXC_CFG.STAGE_ZH[excSt.stage] : '玩家操控'} · ${excSt.loadM3.toFixed(2)}m³`;
    if (elBtn) elBtn.textContent = excSt.ctrlMode === 'AI' ? '接管' : '交回 AI';
  }

  function toggleControl(nextMode) {
    excSt.ctrlMode = nextMode || (excSt.ctrlMode === 'AI' ? 'PLAYER' : 'AI');
    setStage('IDLE');
    window.EM.core.setMode(excSt.ctrlMode === 'AI' ? 'Sandbox' : 'Operating');
    syncHud(true);
  }

  function updateExcavator(dt, input = {}) {
    if (!excSt.rig || IS_BUCKET_VIEW) return;
    const hs = window.EM?.phys?.getHealthState?.('exc');
    if (hs?.stopped) {
      excSt.v = 0;
      excSt.vL = 0;
      excSt.vR = 0;
      return;
    }
    const dtEff = dt * (hs?.speedScale ?? 1);
    excSt.hudT += dtEff;
    if (excSt.ctrlMode === 'PLAYER' && input.Escape) toggleControl('AI');
    const working = excSt.ctrlMode === 'PLAYER' ? EXC_CFG.CTRL_KEYS.some((k) => input[k]) : excSt.stage !== 'IDLE';
    if (!window.EM.core.stepHeat('exc', excSt, working, dtEff)) {
      if (excSt.ctrlMode === 'AI') {
        if (!stepAI(dtEff)) stepDrive(dtEff, input, false);
      } else stepPlayer(dtEff, input);
    }
    syncHud(false);
  }

  function getGeoStats() {
    if (!excSt.rig?.root) return null;
    let calls = 0;
    let tris = 0;
    let nodes = 0;
    excSt.rig.root.traverse((o) => {
      if (o.name?.startsWith('EXC_')) nodes++;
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
      excSt.rig = buildExcRig(THREE, mats);
      excSt.rig.root.position.set(...EXC_CFG.SPAWN);
      excSt.rig.root.rotation.y = EXC_CFG.YAW0;
      const el = typeof document !== 'undefined' && document.getElementById('hud-mach');
      if (el && !IS_BUCKET_VIEW) el.dataset.geo = JSON.stringify(getGeoStats());
      return IS_BUCKET_VIEW ? new THREE.Group() : excSt.rig.root;
    },
    update: updateExcavator,
    getRig() {
      return excSt.rig;
    },
    toggleControl,
    isImmobileDuringWork,
    isOnShuttle: () => excSt.stage === 'MOVE_STATION',
    onWallHit(nx, nz) {
      const r = excSt.rig?.root;
      if (!r) return;
      if (-Math.sin(r.rotation.y) * excSt.v * nx + -Math.cos(r.rotation.y) * excSt.v * nz < -0.02) {
        excSt.v = 0;
        excSt.vL = 0;
        excSt.vR = 0;
      }
    },
    getSpeed() {
      return excSt.v;
    },
    setSpeed(v) {
      excSt.v = Number(v) || 0;
    },
    getGeoStats,
    getState() {
      return {
        ctrlMode: excSt.ctrlMode,
        stage: excSt.stage,
        loadM3: excSt.loadM3,
        heat: +excSt.heat.toFixed(1),
        coolT: +excSt.coolT.toFixed(1),
        immobileDuringWork: isImmobileDuringWork(),
        phasePct: window.EM?.score ? window.EM.score.score().pct : 0
      };
    },
    getStats() {
      return { heat: +excSt.heat.toFixed(1), coolT: +excSt.coolT.toFixed(1), overheated: excSt.coolT > 0 };
    },
    getMetrics() {
      return { m3Dug: excSt.totalDug, m3Dumped: excSt.totalDumped };
    },
    getDebug() {
      return { v: excSt.v, vL: excSt.vL, vR: excSt.vR, yaw: excSt.rig ? excSt.rig.root.rotation.y : 0, phaseL: excSt.phaseL, phaseR: excSt.phaseR };
    },
    dig(depth = 0.12) {
      return tryDigAtBucket(depth);
    },
    score() {
      return window.EM?.score?.score();
    },
    aiStep: stepAI
  };
}
