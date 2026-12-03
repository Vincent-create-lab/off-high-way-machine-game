import { PALETTE } from './palette.js';

export function extrudeBevel(THREE, pts, length, bevel = 0.025, axis = 'x') {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: length,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6
  });
  geo.translate(0, 0, -length * 0.5);
  if (axis === 'x') geo.rotateY(-Math.PI * 0.5);
  else if (axis === 'y') geo.rotateX(Math.PI * 0.5);
  return geo;
}

export const extrudeProfile = extrudeBevel;

export function taperAlong(geo, topRatio, y0, y1, axis = 'x') {
  const p = geo.attributes.position;
  const span = (y1 - y0) || 1;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / span));
    const k = 1 - t * (1 - topRatio);
    if (axis === 'x') p.setX(i, p.getX(i) * k);
    else if (axis === 'z') p.setZ(i, p.getZ(i) * k);
    else {
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export const taperX = taperAlong;

export function lathePart(THREE, profilePts, segments = 16) {
  const pts = profilePts.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

export function cylGeo(THREE, a, b, r, seg = 10, rTop = r) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const len = Math.max(1e-4, d.length());
  const g = new THREE.CylinderGeometry(rTop, r, len, seg);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  );
  const mid = va.add(vb).multiplyScalar(0.5);
  return g.translate(mid.x, mid.y, mid.z);
}

export function hoseGeo(THREE, pts, r = 0.036, tubularSegments = 18, radialSegments = 7) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))),
    tubularSegments,
    r,
    radialSegments,
    false
  );
}

export function mergeGeos(THREE, list) {
  const parts = list.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  if (!parts.length) return new THREE.BufferGeometry();
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const hasUV = parts.every((g) => g.attributes.uv);
  const hasColor = parts.some((g) => g.attributes.color);
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const uv = hasUV ? new Float32Array(total * 2) : null;
  const col = hasColor ? new Float32Array(total * 3) : null;
  let off = 0;
  let uvOff = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, off);
    if (!g.attributes.normal) g.computeVertexNormals();
    norm.set(g.attributes.normal.array, off);
    if (col) {
      if (g.attributes.color) col.set(g.attributes.color.array, off);
      else col.fill(1, off, off + g.attributes.position.array.length);
    }
    off += g.attributes.position.array.length;
    if (uv) {
      uv.set(g.attributes.uv.array, uvOff);
      uvOff += g.attributes.uv.array.length;
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

export const bakeAndMerge = mergeGeos;

export function makeMesh(THREE, name, geo, mat, pos) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  if (pos) m.position.set(...pos);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function addCyl(THREE, parent, name, a, b, r, matB, matR) {
  const g = new THREE.Group();
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  g.name = name;
  g.add(makeMesh(THREE, `${name}_BARREL`, cylGeo(THREE, a, va.clone().lerp(vb, 0.58).toArray(), r, 10), matB));
  g.add(makeMesh(THREE, `${name}_ROD`, cylGeo(THREE, va.clone().lerp(vb, 0.42).toArray(), b, r * 0.54, 10), matR));
  parent.add(g);
  return g;
}

export function makeInst(THREE, name, geo, mat, items) {
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const d = new THREE.Object3D();
  im.name = name;
  im.castShadow = true;
  im.receiveShadow = true;
  items.forEach(([pos, rot], i) => {
    d.position.set(...pos);
    d.rotation.set(...(rot || [0, 0, 0]));
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
  });
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}

export function buildCabShell(THREE, spec, mats) {
  const {
    namePrefix = 'CAB',
    w = 1.6,
    l = 1.5,
    skirtH = 0.55,
    cabH = 1.55,
    rakeFront = 0.2,
    rakeBack = 0.04,
    pillarR = 0.04,
    frontWipers = 2,
    steeringType = 'wheel',
    dualSeat = false,
    sideDropWindow = false,
    skylight = false,
    sunVisor = true,
    bodyMat = mats.body,
    trimMat = mats.iron,
    glassMat = mats.glass,
    interiorMat = mats.steel
  } = spec || {};

  const g = new THREE.Group();
  g.name = `${namePrefix}_SHELL`;
  const hw = w * 0.5;
  const hl = l * 0.5;
  const roofBotY = cabH - 0.085;
  const roofTopY = cabH;
  const wallT = 0.08;

  // 1. Hollow cab body: floor + front apron + lower doors + rear corners + roof (+ visor)
  const bodyParts = [
    extrudeBevel(THREE, [[-hw + 0.03, 0], [hw - 0.03, 0], [hw - 0.03, 0.07], [-hw + 0.03, 0.07]], l - 0.06, 0.015, 'z'),
    extrudeBevel(
      THREE,
      [[-hl, 0], [-hl + 0.16, 0], [-hl + 0.16, skirtH], [-hl - 0.02, skirtH - 0.05], [-hl - 0.02, 0.08]],
      w - 0.02,
      0.02,
      'x'
    ),
    extrudeBevel(THREE, [[-hw + 0.02, 0], [hw - 0.02, 0], [hw - 0.02, skirtH + 0.16], [-hw + 0.02, skirtH + 0.16]], 0.1, 0.018, 'z')
      .translate(0, 0, hl - 0.05),
    extrudeBevel(
      THREE,
      [[hl - 0.12, skirtH + 0.14], [hl, skirtH + 0.14], [hl - rakeBack, roofBotY + 0.01], [hl - rakeBack - 0.11, roofBotY + 0.01]],
      0.22,
      0.015,
      'x'
    ).translate(-hw + 0.11, 0, 0),
    extrudeBevel(
      THREE,
      [[hl - 0.12, skirtH + 0.14], [hl, skirtH + 0.14], [hl - rakeBack, roofBotY + 0.01], [hl - rakeBack - 0.11, roofBotY + 0.01]],
      0.22,
      0.015,
      'x'
    ).translate(hw - 0.11, 0, 0),
    // Left lower door panel (-X)
    extrudeBevel(THREE, [[-hl + 0.08, 0], [hl - 0.04, 0], [hl - 0.04, skirtH], [-hl + 0.08, skirtH]], wallT, 0.015, 'x')
      .translate(-hw + wallT * 0.5, 0, 0)
  ];

  // Right lower door panel (+X), optionally with kerbside drop-window cutout
  if (sideDropWindow) {
    bodyParts.push(
      extrudeBevel(THREE, [[-hl + 0.08, 0], [hl - 0.04, 0], [hl - 0.04, 0.24], [-hl + 0.08, 0.24]], wallT, 0.015, 'x')
        .translate(hw - wallT * 0.5, 0, 0),
      extrudeBevel(THREE, [[0.04, 0.22], [hl - 0.04, 0.22], [hl - 0.04, skirtH], [0.04, skirtH]], wallT, 0.015, 'x')
        .translate(hw - wallT * 0.5, 0, 0),
      extrudeBevel(THREE, [[-hl + 0.08, 0.22], [-hl + 0.23, 0.22], [-hl + 0.23, skirtH], [-hl + 0.08, skirtH]], wallT, 0.015, 'x')
        .translate(hw - wallT * 0.5, 0, 0)
    );
  } else {
    bodyParts.push(
      extrudeBevel(THREE, [[-hl + 0.08, 0], [hl - 0.04, 0], [hl - 0.04, skirtH], [-hl + 0.08, skirtH]], wallT, 0.015, 'x')
        .translate(hw - wallT * 0.5, 0, 0)
    );
  }

  // Roof (solid or skylight-framed)
  const rZ0 = -hl + rakeFront - 0.02;
  const rZ1 = hl - rakeBack;
  if (!skylight) {
    bodyParts.push(
      extrudeBevel(
        THREE,
        [[rZ0, roofBotY], [rZ1, roofBotY], [rZ1 - 0.05, roofTopY], [rZ0 + 0.08, roofTopY]],
        w - 0.04,
        0.02,
        'x'
      )
    );
  } else {
    const skZ0 = rZ0 + 0.22;
    const skZ1 = rZ1 - 0.22;
    const skW = w * 0.58;
    const sideRailW = (w - 0.04 - skW) * 0.5;
    bodyParts.push(
      extrudeBevel(THREE, [[rZ0, roofBotY], [skZ0, roofBotY], [skZ0, roofTopY], [rZ0 + 0.06, roofTopY]], w - 0.04, 0.015, 'x'),
      extrudeBevel(THREE, [[skZ1, roofBotY], [rZ1, roofBotY], [rZ1 - 0.04, roofTopY], [skZ1, roofTopY]], w - 0.04, 0.015, 'x'),
      extrudeBevel(THREE, [[skZ0, roofBotY], [skZ1, roofBotY], [skZ1, roofTopY], [skZ0, roofTopY]], sideRailW, 0.012, 'x')
        .translate(-hw + 0.02 + sideRailW * 0.5, 0, 0),
      extrudeBevel(THREE, [[skZ0, roofBotY], [skZ1, roofBotY], [skZ1, roofTopY], [skZ0, roofTopY]], sideRailW, 0.012, 'x')
        .translate(hw - 0.02 - sideRailW * 0.5, 0, 0)
    );
  }
  if (sunVisor) {
    bodyParts.push(
      extrudeBevel(
        THREE,
        [[rZ0 - 0.2, roofBotY - 0.04], [rZ0 + 0.03, roofBotY + 0.01], [rZ0 + 0.03, roofTopY - 0.02], [rZ0 - 0.18, roofBotY + 0.02]],
        w - 0.08,
        0.01,
        'x'
      )
    );
  }
  g.add(makeMesh(THREE, `${namePrefix}_BODY`, mergeGeos(THREE, bodyParts), bodyMat));

  // 2. Structural pillars, window gasket bars, wipers & entry grab handles
  const fZ0 = -hl + 0.03;
  const fZ1 = -hl + rakeFront + 0.01;
  const fDy = roofBotY - skirtH;
  const fDz = fZ1 - fZ0;
  const fLen = Math.hypot(fDy, fDz) || 1;
  const nZ = -fDy / fLen;
  const nY = fDz / fLen;
  const trimParts = [
    // A-pillars
    cylGeo(THREE, [-hw + 0.05, skirtH - 0.02, fZ0 + 0.02], [-hw + 0.05, roofBotY + 0.02, fZ1 + 0.02], pillarR, 8),
    cylGeo(THREE, [hw - 0.05, skirtH - 0.02, fZ0 + 0.02], [hw - 0.05, roofBotY + 0.02, fZ1 + 0.02], pillarR, 8),
    // C-pillars
    cylGeo(THREE, [-hw + 0.05, skirtH - 0.02, hl - 0.05], [-hw + 0.05, roofBotY + 0.02, hl - rakeBack - 0.03], pillarR, 8),
    cylGeo(THREE, [hw - 0.05, skirtH - 0.02, hl - 0.05], [hw - 0.05, roofBotY + 0.02, hl - rakeBack - 0.03], pillarR, 8),
    // Front & rear window horizontal gasket rails
    cylGeo(THREE, [-hw + 0.05, skirtH + 0.01, fZ0 + 0.01], [hw - 0.05, skirtH + 0.01, fZ0 + 0.01], 0.028, 8),
    cylGeo(THREE, [-hw + 0.05, roofBotY - 0.01, fZ1 + 0.01], [hw - 0.05, roofBotY - 0.01, fZ1 + 0.01], 0.028, 8),
    cylGeo(THREE, [-hw + 0.2, skirtH + 0.16, hl - 0.04], [hw - 0.2, skirtH + 0.16, hl - 0.04], 0.024, 8),
    cylGeo(THREE, [-hw + 0.2, roofBotY - 0.01, hl - rakeBack - 0.03], [hw - 0.2, roofBotY - 0.01, hl - rakeBack - 0.03], 0.024, 8)
  ];
  // Side window sill/header bars & B-pillars
  for (const sx of [-1, 1]) {
    const px = sx * (hw - 0.045);
    trimParts.push(
      cylGeo(THREE, [px, skirtH + 0.01, fZ0 + 0.04], [px, skirtH + 0.01, hl - 0.06], 0.024, 8),
      cylGeo(THREE, [px, roofBotY - 0.01, fZ1 + 0.03], [px, roofBotY - 0.01, hl - rakeBack - 0.04], 0.024, 8),
      cylGeo(THREE, [px + sx * 0.035, skirtH * 0.45, hl * 0.35], [px + sx * 0.035, skirtH + 0.42, hl * 0.35], 0.018, 6)
    );
    if (l >= 1.35) {
      trimParts.push(cylGeo(THREE, [px, skirtH, hl * 0.22], [px, roofBotY, hl * 0.22], pillarR * 0.8, 8));
    }
  }
  if (sideDropWindow) {
    const kx = hw - 0.04;
    trimParts.push(
      cylGeo(THREE, [kx, 0.23, -hl + 0.22], [kx, 0.23, 0.05], 0.02, 6),
      cylGeo(THREE, [kx, 0.23, -hl + 0.22], [kx, skirtH, -hl + 0.22], 0.02, 6),
      cylGeo(THREE, [kx, 0.23, 0.05], [kx, skirtH, 0.05], 0.02, 6)
    );
  }
  if (frontWipers > 0) {
    const wXs = frontWipers >= 2 ? [-w * 0.2, w * 0.2] : [0];
    for (const wx of wXs) {
      const bx = wx;
      const by = skirtH + 0.04 + nY * 0.025;
      const bz = fZ0 + 0.01 + nZ * 0.025;
      const tx = wx + 0.16;
      const ty = skirtH + fDy * 0.56 + nY * 0.025;
      const tz = fZ0 + fDz * 0.56 + nZ * 0.025;
      trimParts.push(
        cylGeo(THREE, [bx, by, bz], [tx, ty, tz], 0.014, 6),
        cylGeo(THREE, [tx - 0.14, ty - 0.03, tz], [tx + 0.14, ty + 0.03, tz], 0.016, 6)
      );
    }
  }
  g.add(makeMesh(THREE, `${namePrefix}_FRAME`, mergeGeos(THREE, trimParts), trimMat));

  // 3. Visible cab interior: seat(s), dashboard console, steering wheel or twin joysticks
  const intParts = [
    // Dashboard console
    extrudeBevel(
      THREE,
      [[-hl + 0.14, skirtH - 0.18], [-hl + 0.42, skirtH - 0.18], [-hl + 0.46, skirtH + 0.14], [-hl + 0.18, skirtH + 0.16]],
      w * 0.72,
      0.015,
      'x'
    )
  ];
  const seatXs = dualSeat ? [-w * 0.23, w * 0.23] : [0];
  for (const sx of seatXs) {
    const sz = 0.18;
    intParts.push(
      cylGeo(THREE, [sx, 0.07, sz], [sx, skirtH - 0.14, sz], 0.11, 8),
      extrudeBevel(THREE, [[-0.2, skirtH - 0.14], [0.2, skirtH - 0.14], [0.2, skirtH - 0.02], [-0.2, skirtH - 0.02]], 0.38, 0.02, 'z')
        .translate(sx, 0, sz - 0.02),
      extrudeBevel(THREE, [[-0.19, skirtH - 0.04], [0.19, skirtH - 0.04], [0.17, skirtH + 0.54], [-0.17, skirtH + 0.54]], 0.11, 0.02, 'z')
        .rotateX(0.14)
        .translate(sx, 0, sz + 0.15),
      extrudeBevel(THREE, [[-0.11, skirtH + 0.54], [0.11, skirtH + 0.54], [0.1, skirtH + 0.72], [-0.1, skirtH + 0.72]], 0.09, 0.015, 'z')
        .translate(sx, 0, sz + 0.21)
    );
  }
  const drvX = seatXs[0];
  if (steeringType === 'wheel') {
    const colBot = [drvX, skirtH - 0.05, -hl + 0.34];
    const colTop = [drvX, skirtH + 0.34, -hl + 0.54];
    intParts.push(cylGeo(THREE, colBot, colTop, 0.036, 8));
    const rim = new THREE.TorusGeometry(0.18, 0.024, 8, 16);
    rim.rotateX(Math.PI * 0.5 - 0.48);
    rim.translate(...colTop);
    intParts.push(rim);
    intParts.push(cylGeo(THREE, [colTop[0] - 0.17, colTop[1], colTop[2]], [colTop[0] + 0.17, colTop[1], colTop[2]], 0.018, 6));
  } else {
    for (const jx of [drvX - 0.26, drvX + 0.26]) {
      intParts.push(
        cylGeo(THREE, [jx, skirtH - 0.1, 0.04], [jx, skirtH + 0.06, 0.04], 0.045, 8),
        cylGeo(THREE, [jx, skirtH + 0.06, 0.04], [jx, skirtH + 0.24, -0.02], 0.022, 8)
      );
    }
  }
  g.add(makeMesh(THREE, `${namePrefix}_INTERIOR`, mergeGeos(THREE, intParts), interiorMat));

  // 4. Flush transparent window panes (never swallowed by solid body)
  const fTilt = Math.atan2(fDz, fDy);
  const fPane = extrudeBevel(THREE, [[-hw + 0.075, -fLen * 0.48], [hw - 0.075, -fLen * 0.48], [hw - 0.075, fLen * 0.48], [-hw + 0.075, fLen * 0.48]], 0.022, 0.004, 'z');
  fPane.rotateX(fTilt);
  fPane.translate(0, (skirtH + roofBotY) * 0.5, (fZ0 + fZ1) * 0.5 + 0.015);

  const sideWinPts = [
    [-hl + 0.07, skirtH + 0.02],
    [hl - 0.07, skirtH + 0.02],
    [hl - rakeBack - 0.04, roofBotY - 0.02],
    [-hl + rakeFront + 0.04, roofBotY - 0.02]
  ];
  const sideL = extrudeBevel(THREE, sideWinPts, 0.022, 0.003, 'x').translate(-hw + 0.045, 0, 0);
  const sideR = extrudeBevel(THREE, sideWinPts, 0.022, 0.003, 'x').translate(hw - 0.045, 0, 0);
  const rearPane = extrudeBevel(
    THREE,
    [[-hw + 0.22, skirtH + 0.16], [hw - 0.22, skirtH + 0.16], [hw - 0.22, roofBotY - 0.02], [-hw + 0.22, roofBotY - 0.02]],
    0.022,
    0.003,
    'z'
  ).translate(0, 0, hl - rakeBack * 0.5 - 0.04);

  const glassParts = [fPane, sideL, sideR, rearPane];
  if (sideDropWindow) {
    glassParts.push(
      extrudeBevel(THREE, [[-hl + 0.24, 0.24], [0.03, 0.24], [0.03, skirtH - 0.02], [-hl + 0.24, skirtH - 0.02]], 0.022, 0.003, 'x')
        .translate(hw - 0.045, 0, 0)
    );
  }
  if (skylight) {
    glassParts.push(
      extrudeBevel(THREE, [[-w * 0.28, rZ0 + 0.23], [w * 0.28, rZ0 + 0.23], [w * 0.28, rZ1 - 0.23], [-w * 0.28, rZ1 - 0.23]], 0.022, 0.003, 'y')
        .translate(0, (roofBotY + roofTopY) * 0.5, 0)
    );
  }
  const glassMesh = makeMesh(THREE, `${namePrefix}_GLASS`, mergeGeos(THREE, glassParts), glassMat);
  glassMesh.castShadow = false;
  glassMesh.receiveShadow = false;
  g.add(glassMesh);
  return g;
}

export function buildDetailedWheel(THREE, spec, mats) {
  const {
    name = 'WHEEL',
    radius = 0.68,
    width = 0.44,
    lugs = 14,
    dual = false,
    dualGap = 0.08,
    boltCount = 8,
    tireMat = mats.iron,
    rimMat = mats.bodyDk
  } = spec || {};
  const g = new THREE.Group();
  g.name = name;
  const offsets = dual ? [-(width * 0.5 + dualGap * 0.5), width * 0.5 + dualGap * 0.5] : [0];
  const tireGeos = [];
  const rimGeos = [];
  const rimR = radius * 0.54;
  for (const ox of offsets) {
    const hw = width * 0.48;
    const ch = Math.min(0.06, width * 0.18);
    const prof = [
      [rimR, -hw * 0.74],
      [radius - ch, -hw],
      [radius, -hw + ch],
      [radius, hw - ch],
      [radius - ch, hw],
      [rimR, hw * 0.74]
    ];
    const tg = lathePart(THREE, prof, 20);
    tg.rotateZ(Math.PI * 0.5);
    tg.translate(ox, 0, 0);
    tireGeos.push(tg);
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * Math.PI * 2;
      const ly = Math.sin(a) * (radius + 0.012);
      const lz = Math.cos(a) * (radius + 0.012);
      const lg = extrudeBevel(THREE, [[-0.032, -0.024], [0.032, -0.024], [0.024, 0.024], [-0.024, 0.024]], width * 0.84, 0.006, 'x');
      lg.rotateX(-a);
      lg.translate(ox, ly, lz);
      tireGeos.push(lg);
    }
    const rimProf = [
      [0.02, -hw * 0.45],
      [rimR * 0.45, -hw * 0.45],
      [rimR * 0.76, -hw * 0.78],
      [rimR, -hw * 0.78],
      [rimR, hw * 0.78],
      [rimR * 0.76, hw * 0.78],
      [rimR * 0.45, hw * 0.45],
      [0.02, hw * 0.45]
    ];
    const rg = lathePart(THREE, rimProf, 16);
    rg.rotateZ(Math.PI * 0.5);
    rg.translate(ox, 0, 0);
    rimGeos.push(rg);
    rimGeos.push(cylGeo(THREE, [ox - hw * 0.68, 0, 0], [ox + hw * 0.68, 0, 0], rimR * 0.34, 12));
    for (let b = 0; b < boltCount; b++) {
      const ba = (b / boltCount) * Math.PI * 2;
      const by = Math.sin(ba) * rimR * 0.66;
      const bz = Math.cos(ba) * rimR * 0.66;
      rimGeos.push(cylGeo(THREE, [ox - hw * 0.78, by, bz], [ox - hw * 0.6, by, bz], 0.018, 6));
      rimGeos.push(cylGeo(THREE, [ox + hw * 0.6, by, bz], [ox + hw * 0.78, by, bz], 0.018, 6));
    }
  }
  if (dual) {
    rimGeos.push(cylGeo(THREE, [-dualGap * 0.6, 0, 0], [dualGap * 0.6, 0, 0], rimR * 0.82, 12));
  }
  g.add(makeMesh(THREE, `${name}_TIRE`, mergeGeos(THREE, tireGeos), tireMat));
  g.add(makeMesh(THREE, `${name}_RIM`, mergeGeos(THREE, rimGeos), rimMat));
  return g;
}

export function decalPlane(THREE, w, h, [u0, v0, u1, v1], pos, ry = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  const a = g.attributes.uv;
  for (let i = 0; i < a.count; i++) {
    a.setXY(i, u0 + a.getX(i) * (u1 - u0), v0 + a.getY(i) * (v1 - v0));
  }
  if (ry) g.rotateY(ry);
  return g.translate(...pos);
}

export function makeDecalCanvas(w, h, drawFn) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (drawFn && ctx) drawFn(ctx, w, h);
  return { canvas: cv, ctx };
}

export function makeDecalTexture(THREE, w, h, drawFn) {
  const res = makeDecalCanvas(w, h, drawFn);
  if (!res) return null;
  const tex = new THREE.CanvasTexture(res.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createLogoAtlas(THREE, code, badge = 'EXC') {
  const tex = makeDecalTexture(THREE, 1024, 512, (ctx) => {
    ctx.clearRect(0, 0, 1024, 512);
    ctx.fillStyle = PALETTE.YELLOW_DK;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = PALETTE.INK_BROWN;
    ctx.font = '900 108px ui-monospace,monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, 256, 128);
    ctx.fillStyle = PALETTE.IRON;
    ctx.fillRect(512, 0, 512, 256);
    ctx.fillStyle = PALETTE.YELLOW_LT;
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(badge, 768, 128);
    ctx.fillStyle = PALETTE.RUST;
    for (let i = 0; i < 42; i++) {
      ctx.globalAlpha = 0.14 + (i % 4) * 0.04;
      ctx.fillRect((i * 137) % 980, 260 + ((i * 59) % 210), 22 + (i % 3) * 14, 14 + (i % 4) * 9);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.YELLOW;
    ctx.fillRect(512, 256, 512, 256);
    ctx.fillStyle = PALETTE.IRON;
    for (let x = 440; x < 1100; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x + 32, 256);
      ctx.lineTo(x - 64, 512);
      ctx.lineTo(x - 96, 512);
      ctx.closePath();
      ctx.fill();
    }
  });
  return tex;
}
