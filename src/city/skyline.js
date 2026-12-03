import { PALETTE } from '../geo/palette.js';
import { extrudeBevel, mergeGeos, makeDecalTexture } from '../geo/builder.js';

function boxGeo(T, w, h, d, bevel = 0) {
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
    bevelSegments: bevel > 0 ? 2 : 1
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

function createFacadeAtlases(T) {
  if (typeof document === 'undefined') {
    return [0, 1, 2].map(() => new T.MeshToonMaterial({ color: PALETTE.CONCRETE }));
  }
  const makeAtlas = (drawFn) => {
    const tex = makeDecalTexture(T, 512, 512, drawFn);
    if (tex && T.RepeatWrapping) {
      tex.wrapS = T.RepeatWrapping;
      tex.wrapT = T.RepeatWrapping;
    }
    return new T.MeshToonMaterial({ map: tex });
  };

  // Atlas 0: Shophouse upper apartments (concrete panels, recessed dark sashes, warm lit panes)
  const mShop = makeAtlas((ctx) => {
    ctx.fillStyle = PALETTE.CONCRETE;
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 4; row++) {
      const y0 = row * 128;
      ctx.fillStyle = PALETTE.STEEL;
      ctx.fillRect(0, y0, 512, 10);
      ctx.fillStyle = PALETTE.UI_TEXT;
      ctx.fillRect(0, y0 + 10, 512, 4);
      for (let col = 0; col < 4; col++) {
        const x0 = col * 128;
        ctx.fillStyle = PALETTE.ROCK_DK;
        ctx.fillRect(x0 + 14, y0 + 24, 100, 78);
        ctx.fillStyle = PALETTE.IRON;
        ctx.fillRect(x0 + 18, y0 + 28, 92, 70);
        const lit = (row * 5 + col * 3) % 7 === 0;
        const paneCol = lit ? PALETTE.YELLOW_LT : ((row + col) % 3 === 0 ? PALETTE.SKY_LOW : PALETTE.GLASS);
        ctx.fillStyle = paneCol;
        ctx.fillRect(x0 + 22, y0 + 32, 40, 62);
        ctx.fillRect(x0 + 66, y0 + 32, 40, 62);
        ctx.fillStyle = PALETTE.UI_TEXT;
        ctx.fillRect(x0 + 14, y0 + 102, 100, 6);
      }
    }
  });

  // Atlas 1: Modern glass curtain-wall office (cool glass grid + aluminum mullions + spandrel)
  const mOffice = makeAtlas((ctx) => {
    ctx.fillStyle = PALETTE.GLASS;
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 4; row++) {
      const y0 = row * 128;
      ctx.fillStyle = PALETTE.STEEL;
      ctx.fillRect(0, y0, 512, 26);
      ctx.fillStyle = PALETTE.SKY_TOP;
      ctx.fillRect(0, y0 + 26, 512, 4);
      for (let col = 0; col < 8; col++) {
        const x0 = col * 64;
        ctx.fillStyle = (row * 3 + col * 5) % 9 === 0 ? PALETTE.YELLOW_LT : ((row + col) % 2 === 0 ? PALETTE.WATER_LT : PALETTE.GLASS);
        ctx.fillRect(x0 + 5, y0 + 32, 54, 90);
        ctx.fillStyle = PALETTE.SKY_LOW;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x0 + 8, y0 + 36, 16, 80);
        ctx.globalAlpha = 1;
        ctx.fillStyle = PALETTE.STEEL;
        ctx.fillRect(x0, y0, 5, 128);
      }
    }
  });

  // Atlas 2: Warm residential plaster + brick waist band + mullioned warm windows
  const mRes = makeAtlas((ctx) => {
    ctx.fillStyle = PALETTE.SKY_WARM;
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 4; row++) {
      const y0 = row * 128;
      ctx.fillStyle = PALETTE.RUST;
      ctx.fillRect(0, y0 + 108, 512, 20);
      ctx.fillStyle = PALETTE.DIRT_DRY;
      ctx.fillRect(0, y0, 512, 8);
      for (let col = 0; col < 4; col++) {
        const x0 = col * 128;
        ctx.fillStyle = PALETTE.RUST_DK;
        ctx.fillRect(x0 + 18, y0 + 22, 92, 76);
        ctx.fillStyle = (row + col * 2) % 5 === 0 ? PALETTE.YELLOW_LT : PALETTE.SKY_LOW;
        ctx.fillRect(x0 + 24, y0 + 28, 38, 64);
        ctx.fillRect(x0 + 66, y0 + 28, 38, 64);
        ctx.fillStyle = PALETTE.CLOUD;
        ctx.fillRect(x0 + 22, y0 + 58, 84, 4);
      }
    }
  });

  return [mShop, mOffice, mRes];
}

function xfGeo(geo, x, y, z, ry = 0) {
  if (ry) geo.rotateY(ry);
  return geo.translate(x, y, z);
}

function pushFacadeBox(T, buckets, atlasIdx, x, y0, z, w, h, d, ry, tileW = 10, tileH = 11) {
  const mkWall = (pw, ph, lx, ly, lz, wRy) => {
    const g = new T.PlaneGeometry(pw, ph);
    const uv = g.attributes.uv;
    const sx = Math.max(1, pw / tileW);
    const sy = Math.max(1, ph / tileH);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
    if (wRy) g.rotateY(wRy);
    g.translate(lx, ly, lz);
    return xfGeo(g, x, 0, z, ry);
  };
  const ym = y0 + h * 0.5;
  buckets.facades[atlasIdx].push(
    mkWall(w, h, 0, ym, -d * 0.5, Math.PI),
    mkWall(w, h, 0, ym, d * 0.5, 0),
    mkWall(d, h, w * 0.5, ym, 0, Math.PI * 0.5),
    mkWall(d, h, -w * 0.5, ym, 0, -Math.PI * 0.5)
  );
}

function pushSolid(T, buckets, geo, col, x, y, z, ry = 0) {
  buckets.solids.push(bakeCol(T, xfGeo(geo, x, y, z, ry), col));
}

function pushGlass(T, buckets, geo, x, y, z, ry = 0) {
  buckets.glass.push(xfGeo(geo, x, y, z, ry));
}

// 1. Ground-floor retail + upper apartment shophouse
function buildShophouse(T, buckets, [x, z, w, h, d, ry = 0]) {
  const podH = 3.6;
  const upH = Math.max(6, h - podH);
  pushSolid(T, buckets, boxGeo(T, w * 1.06, podH, d * 1.06), PALETTE.ROCK, x, 0, z, ry);
  // Storefront glass window & signboard on front (-Z) face
  const fz = -d * 0.53 - 0.12;
  const gGlass = boxGeo(T, w * 0.84, 2.3, 0.14).translate(0, 0.25, -d * 0.53);
  pushGlass(T, buckets, gGlass, x, 0, z, ry);
  const signG = boxGeo(T, w * 0.78, 0.78, 0.24).translate(0, podH - 0.3, fz);
  pushSolid(T, buckets, signG, PALETTE.YELLOW_LT, x, 0, z, ry);
  // Sloped colorful awnings
  const awnPts = [[0, 0], [0.95, -0.35], [0.95, -0.48], [0, -0.14]];
  const awnCols = [PALETTE.RUST, PALETTE.WATER_LT, PALETTE.YELLOW];
  const segW = (w * 0.88) / 3;
  for (let i = 0; i < 3; i++) {
    const ax = -w * 0.44 + segW * (i + 0.5);
    const ag = extrudeBevel(T, awnPts, segW * 0.92, 0.015, 'x').rotateY(Math.PI * 0.5);
    ag.translate(ax, 2.75, -d * 0.53);
    pushSolid(T, buckets, ag, awnCols[i], x, 0, z, ry);
  }
  // Upper facade + protruding balconies & AC units
  pushFacadeBox(T, buckets, 0, x, podH, z, w, upH, d, ry, 9.5, 10.5);
  for (let y = podH + 2.8; y < h - 1.4; y += 3.2) {
    for (const bx of [-w * 0.26, w * 0.26]) {
      pushSolid(T, buckets, boxGeo(T, 3.2, 0.18, 0.95).translate(bx, y, -d * 0.5 - 0.45), PALETTE.CONCRETE, x, 0, z, ry);
      pushSolid(T, buckets, boxGeo(T, 3.2, 0.72, 0.08).translate(bx, y + 0.18, -d * 0.5 - 0.88), PALETTE.STEEL, x, 0, z, ry);
    }
    pushSolid(T, buckets, boxGeo(T, 0.75, 0.55, 0.36).translate(0, y + 0.2, -d * 0.5 - 0.18), PALETTE.UI_TEXT, x, 0, z, ry);
  }
  pushSolid(T, buckets, boxGeo(T, w * 1.04, 0.55, d * 1.04), PALETTE.STEEL, x, h, z, ry);
}

// 2. Stepped glass curtain-wall office tower with aluminum fins
function buildOffice(T, buckets, [x, z, w, h, d, ry = 0]) {
  const lobH = 3.8;
  const midH = Math.max(8, h - lobH - 3.6);
  pushSolid(T, buckets, boxGeo(T, w * 1.04, 0.35, d * 1.04), PALETTE.ROCK_DK, x, 0, z, ry);
  pushGlass(T, buckets, boxGeo(T, w * 0.92, lobH - 0.3, d * 0.92), x, 0.35, z, ry);
  pushSolid(T, buckets, boxGeo(T, w * 1.08, 0.5, d * 1.08), PALETTE.STEEL, x, lobH, z, ry);
  // Main tower + setback upper tier
  pushFacadeBox(T, buckets, 1, x, lobH + 0.5, z, w, midH, d, ry, 8.5, 11);
  const topY = lobH + 0.5 + midH;
  pushFacadeBox(T, buckets, 1, x, topY, z, w * 0.76, 3.6, d * 0.76, ry, 8.5, 11);
  // Vertical aluminum sunshade fins on front/rear
  for (let i = -2; i <= 2; i++) {
    const fx = i * (w * 0.18);
    pushSolid(T, buckets, boxGeo(T, 0.18, midH, 0.42).translate(fx, lobH + 0.5, -d * 0.5 - 0.18), PALETTE.SKY_LOW, x, 0, z, ry);
  }
  // Rooftop mechanical penthouse & spire
  pushSolid(T, buckets, boxGeo(T, w * 0.8, 0.45, d * 0.8), PALETTE.STEEL, x, topY + 3.6, z, ry);
  pushSolid(T, buckets, boxGeo(T, w * 0.42, 1.5, d * 0.42), PALETTE.CONCRETE, x, topY + 4.05, z, ry);
  pushSolid(T, buckets, new T.CylinderGeometry(0.08, 0.14, 4.2, 6), PALETTE.STEEL, x, topY + 7.6, z, ry);
}

// 3. Warm-toned residential block with pitched terracotta roof & bay windows
function buildResidential(T, buckets, [x, z, w, h, d, ry = 0]) {
  const bodyH = Math.max(7, h - 2.6);
  pushSolid(T, buckets, boxGeo(T, w * 1.03, 1.2, d * 1.03), PALETTE.ROCK, x, 0, z, ry);
  pushFacadeBox(T, buckets, 2, x, 1.2, z, w, bodyH - 1.2, d, ry, 9, 9.5);
  // Bay windows protruding on front face
  for (let y = 3.2; y < bodyH - 1.5; y += 3.1) {
    for (const bx of [-w * 0.25, w * 0.25]) {
      pushSolid(T, buckets, boxGeo(T, 2.4, 0.22, 0.72).translate(bx, y, -d * 0.5 - 0.34), PALETTE.CLOUD, x, 0, z, ry);
      pushGlass(T, buckets, boxGeo(T, 2.2, 1.45, 0.62).translate(bx, y + 0.22, -d * 0.5 - 0.3), x, 0, z, ry);
      pushSolid(T, buckets, boxGeo(T, 2.45, 0.2, 0.75).translate(bx, y + 1.67, -d * 0.5 - 0.35), PALETTE.RUST_DK, x, 0, z, ry);
    }
  }
  // Entrance canopy
  pushSolid(T, buckets, boxGeo(T, 3.6, 0.24, 1.6).translate(0, 2.6, -d * 0.5 - 0.75), PALETTE.RUST_DK, x, 0, z, ry);
  // Pitched roof + ridge tiles
  const roofPts = [[-d * 0.56, 0], [d * 0.56, 0], [0, 2.6]];
  const roofG = extrudeBevel(T, roofPts, w * 1.08, 0.04, 'x');
  pushSolid(T, buckets, roofG, PALETTE.RUST, x, bodyH, z, ry);
  pushSolid(T, buckets, boxGeo(T, w * 1.1, 0.26, 0.36), PALETTE.RUST_DK, x, bodyH + 2.52, z, ry);
}

// 4. Corner convenience store / cafe kiosk with curved wrap glass & patio umbrellas
function buildCafe(T, buckets, [x, z, w, h, d, ry = 0]) {
  const deckH = 0.28;
  pushSolid(T, buckets, boxGeo(T, w + 3.6, deckH, d + 4.4), PALETTE.DIRT_DRY, x, 0, z, ry);
  // Solid core + wrap-around storefront glass
  pushSolid(T, buckets, boxGeo(T, w * 0.88, 0.9, d * 0.88), PALETTE.RUST_DK, x, deckH, z, ry);
  pushGlass(T, buckets, boxGeo(T, w * 0.86, h - 1.7, d * 0.86), x, deckH + 0.9, z, ry);
  // Curved corner glass rotunda at front-right (-Z, +X)
  pushSolid(T, buckets, new T.CylinderGeometry(2.2, 2.2, 0.9, 14).translate(w * 0.38, deckH + 0.45, -d * 0.36), PALETTE.RUST_DK, x, 0, z, ry);
  pushGlass(T, buckets, new T.CylinderGeometry(2.15, 2.15, h - 1.7, 14).translate(w * 0.38, deckH + 0.9 + (h - 1.7) * 0.5, -d * 0.36), x, 0, z, ry);
  // Overhanging roof canopy + glowing fascia sign
  pushSolid(T, buckets, boxGeo(T, w * 1.14, 0.55, d * 1.16), PALETTE.YELLOW_DK, x, deckH + h - 0.8, z, ry);
  pushSolid(T, buckets, boxGeo(T, w * 0.72, 0.72, 0.24).translate(0, deckH + h - 0.22, -d * 0.56), PALETTE.YELLOW_LT, x, 0, z, ry);
  // Outdoor patio tables + colorful umbrellas
  const uCols = [PALETTE.YELLOW, PALETTE.WATER_LT, PALETTE.RUST];
  for (let i = 0; i < 3; i++) {
    const ux = -w * 0.34 + i * (w * 0.34);
    const uz = -d * 0.5 - 1.65;
    pushSolid(T, buckets, new T.CylinderGeometry(0.65, 0.65, 0.08, 10).translate(ux, deckH + 0.74, uz), PALETTE.CLOUD, x, 0, z, ry);
    pushSolid(T, buckets, new T.CylinderGeometry(0.05, 0.05, 2.35, 6).translate(ux, deckH + 1.18, uz), PALETTE.IRON, x, 0, z, ry);
    pushSolid(T, buckets, new T.ConeGeometry(1.35, 0.58, 10).translate(ux, deckH + 2.45, uz), uCols[i], x, 0, z, ry);
  }
}

function buildPocketPark(T, buckets, trees, cx, cz, size = 15) {
  const hs = size * 0.5;
  pushSolid(T, buckets, boxGeo(T, size, 0.16, size), PALETTE.CONCRETE, cx, 0, cz);
  pushSolid(T, buckets, boxGeo(T, size - 0.8, 0.22, size - 0.8), PALETTE.GREEN, cx, 0.04, cz);
  // Curved winding footpath across the park
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const px = cx - hs + 1.4 + t * (size - 2.8);
    const pz = cz - hs + 1.4 + t * (size - 2.8) + Math.sin(t * Math.PI) * 2.4;
    pushSolid(T, buckets, new T.CylinderGeometry(0.95, 1.0, 0.12, 10), PALETTE.DIRT_DRY, px, 0.22, pz);
  }
  // Hexagonal wooden gazebo
  const gx = cx + 2.6;
  const gz = cz - 2.4;
  pushSolid(T, buckets, new T.CylinderGeometry(2.4, 2.55, 0.28, 6), PALETTE.CONCRETE, gx, 0.26, gz);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pushSolid(T, buckets, new T.CylinderGeometry(0.09, 0.1, 2.6, 6), PALETTE.RUST_DK, gx + Math.cos(a) * 2.0, 1.65, gz + Math.sin(a) * 2.0);
  }
  pushSolid(T, buckets, new T.ConeGeometry(2.85, 1.45, 6), PALETTE.RUST, gx, 3.65, gz);
  pushSolid(T, buckets, new T.CylinderGeometry(0.14, 0.22, 0.35, 6), PALETTE.YELLOW_LT, gx, 4.45, gz);
  // Wooden park benches
  for (const [bx, bz, bry] of [[cx - 2.8, cz + 1.8, 0.4], [cx + 0.4, cz + 4.4, 0], [cx - 4.2, cz - 1.8, 1.2]]) {
    pushSolid(T, buckets, boxGeo(T, 2.0, 0.12, 0.62), PALETTE.RUST, bx, 0.62, bz, bry);
    pushSolid(T, buckets, boxGeo(T, 2.0, 0.48, 0.1).translate(0, 0.26, 0.26), PALETTE.RUST, bx, 0.62, bz, bry);
    pushSolid(T, buckets, boxGeo(T, 0.14, 0.44, 0.56).translate(-0.78, -0.22, 0), PALETTE.IRON, bx, 0.62, bz, bry);
    pushSolid(T, buckets, boxGeo(T, 0.14, 0.44, 0.56).translate(0.78, -0.22, 0), PALETTE.IRON, bx, 0.62, bz, bry);
  }
  // Shrubs + multi-canopy trees
  for (const [sx, sz, r] of [[cx - 5.2, cz + 4.8, 0.68], [cx + 5.2, cz + 4.5, 0.72], [cx + 5.4, cz - 5.2, 0.65], [cx - 1.2, cz - 5.0, 0.75]]) {
    pushSolid(T, buckets, new T.IcosahedronGeometry(r, 0), PALETTE.GREEN, sx, 0.22 + r * 0.65, sz);
  }
  trees.push([cx - 4.6, cz - 4.6], [cx + 4.6, cz + 4.4], [cx - 4.8, cz + 4.6], [cx + 5.0, cz - 5.0], [cx - 0.8, cz + 5.2]);
}

function buildBusSheltersAndCurbs(T, buckets, shelters) {
  for (const [bx, bz, ry] of shelters) {
    pushSolid(T, buckets, boxGeo(T, 4.8, 0.14, 2.1), PALETTE.CONCRETE, bx, 0.04, bz, ry);
    pushGlass(T, buckets, boxGeo(T, 4.4, 0.1, 1.7), bx, 2.45, bz, ry);
    pushGlass(T, buckets, boxGeo(T, 4.2, 2.1, 0.08).translate(0, 0.14, 0.68), bx, 0, bz, ry);
    pushSolid(T, buckets, boxGeo(T, 2.8, 0.36, 0.52).translate(0, 0.14, 0.25), PALETTE.YELLOW, bx, 0, bz, ry);
    for (const sx of [-1.95, 1.95]) {
      pushSolid(T, buckets, new T.CylinderGeometry(0.06, 0.07, 2.45, 6).translate(sx, 1.25, 0.65), PALETTE.STEEL, bx, 0, bz, ry);
    }
    // Bus stop sign post + route board
    pushSolid(T, buckets, new T.CylinderGeometry(0.06, 0.07, 2.9, 6).translate(-2.7, 1.45, -0.35), PALETTE.STEEL, bx, 0, bz, ry);
    pushSolid(T, buckets, boxGeo(T, 0.56, 0.78, 0.1).translate(-2.7, 2.55, -0.35), PALETTE.WATER_LT, bx, 0, bz, ry);
  }
  // Sidewalk curb ramps at all 4 intersection corners
  const rampPts = [[0, 0], [1.4, 0], [1.4, 0.22], [0, 0.02]];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const cr = [
      [sx * 39.4, sz * 39.2, sz > 0 ? 0 : Math.PI],
      [sx * 39.2, sz * 47.4, sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5],
      [sx * 47.4, sz * 39.4, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5]
    ];
    for (const [rx, rz, rry] of cr) {
      pushSolid(T, buckets, extrudeBevel(T, rampPts, 1.8, 0.01, 'x'), PALETTE.CONCRETE, rx, 0.01, rz, rry);
    }
  }
}

const FULL_PERIMETER_BLOCKS = [
  // North row (facing +Z toward north road)
  { kind: 'cafe', spec: [-39, -58.5, 12, 5.8, 10, Math.PI] },
  { kind: 'shophouse', spec: [-16, -63, 15, 15.5, 12, Math.PI] },
  { kind: 'office', spec: [12, -64, 14, 21.0, 13, Math.PI] },
  { kind: 'residential', spec: [38, -63, 13, 13.0, 12, Math.PI] },
  { kind: 'shophouse', spec: [64, -62, 14, 17.5, 12, Math.PI] },
  // West column (facing +X toward west road)
  { kind: 'shophouse', spec: [-63, -36, 13, 14.5, 12, -Math.PI * 0.5] },
  { kind: 'office', spec: [-64, -12, 13, 20.5, 14, -Math.PI * 0.5] },
  { kind: 'residential', spec: [-63, 14, 13, 12.0, 12, -Math.PI * 0.5] },
  { kind: 'shophouse', spec: [-63, 39, 13, 16.0, 12, -Math.PI * 0.5] },
  { kind: 'office', spec: [-64, 64, 14, 17.0, 12, -Math.PI * 0.5] },
  // East column (facing -X toward east road)
  { kind: 'office', spec: [64, -38, 13, 18.0, 13, Math.PI * 0.5] },
  { kind: 'residential', spec: [63, -12, 13, 13.5, 12, Math.PI * 0.5] },
  { kind: 'residential', spec: [63, 14, 13, 12.5, 12, Math.PI * 0.5] },
  { kind: 'office', spec: [62, 36, 13, 19.5, 14, Math.PI * 0.5] },
  // South row (facing -Z toward south road)
  { kind: 'office', spec: [-38, 63, 13, 18.5, 12, 0] },
  { kind: 'residential', spec: [-12, 63, 14, 13.0, 12, 0] },
  { kind: 'shophouse', spec: [18, 62, 15, 14.5, 12, 0] },
  { kind: 'cafe', spec: [39, 58.5, 12, 5.8, 10, 0] },
  // Outer skyline backdrop
  { kind: 'office', spec: [-84, -22, 14, 23.0, 14, -Math.PI * 0.5] },
  { kind: 'shophouse', spec: [-84, 22, 14, 17.5, 13, -Math.PI * 0.5] },
  { kind: 'office', spec: [84, -22, 14, 19.5, 14, Math.PI * 0.5] },
  { kind: 'office', spec: [84, 22, 14, 24.0, 14, Math.PI * 0.5] }
];

export function buildSkyline(T, root, staticGeos, opts = {}) {
  const sampleMode = opts.sampleMode === true;
  const buckets = { facades: [[], [], []], solids: staticGeos || [], glass: [] };
  const trees = [];
  const lamps = [];

  const blocks = sampleMode
    ? FULL_PERIMETER_BLOCKS.filter((b) => [39, 18, 62, 63].includes(b.spec[0]) && b.spec[1] > 0)
    : FULL_PERIMETER_BLOCKS;

  for (const b of blocks) {
    if (b.kind === 'cafe') buildCafe(T, buckets, b.spec);
    else if (b.kind === 'shophouse') buildShophouse(T, buckets, b.spec);
    else if (b.kind === 'office') buildOffice(T, buckets, b.spec);
    else buildResidential(T, buckets, b.spec);
  }
  buildPocketPark(T, buckets, trees, 57.5, 57.5, 15);
  if (!sampleMode) buildPocketPark(T, buckets, trees, -57.5, -57.5, 15);
  buildBusSheltersAndCurbs(T, buckets, [[29, 48.2, 0], [-14, -48.0, Math.PI]]);

  // Compact backdrop only when sampleMode is explicitly requested
  if (sampleMode) {
    const rest = [
      [-64, -64, 14, 16, 12, 0], [-38, -66, 13, 11, 11, 1], [-14, -66, 15, 13, 12, 2], [12, -66, 14, 17, 13, 0], [38, -66, 12, 11, 11, 1], [64, -64, 14, 14, 12, 0],
      [-66, -38, 12, 12, 13, 1], [-66, -12, 13, 16, 14, 0], [-66, 14, 12, 10, 12, 2], [-66, 40, 13, 13, 12, 1],
      [66, -38, 13, 15, 13, 0], [66, -12, 12, 12, 12, 2],
      [-64, 66, 14, 13, 12, 1], [-38, 66, 13, 15, 11, 0], [-12, 66, 14, 11, 12, 2],
      [-84, -22, 12, 18, 14, 0], [-84, 22, 12, 14, 14, 1], [84, -22, 12, 15, 14, 0], [84, 22, 12, 18, 14, 0]
    ];
    for (const [x, z, w, h, dep, k] of rest) {
      pushSolid(T, buckets, boxGeo(T, w * 1.08, 3.0, dep * 1.08), PALETTE.ROCK, x, 0, z);
      pushFacadeBox(T, buckets, k % 3, x, 3.0, z, w, h - 3.0, dep, 0, 10, 11);
      pushSolid(T, buckets, boxGeo(T, w * 0.82, 1.2, dep * 0.82), PALETTE.CONCRETE, x, h, z);
    }
  }

  // Street trees (skip inside SE and NW pocket parks)
  for (let p = -48; p <= 48; p += 12) {
    for (const [tx, tz] of [[p, -50.5], [p, 50.5], [-50.5, p], [50.5, p]]) {
      if ((tx > 47 && tz > 47) || (!sampleMode && tx < -47 && tz < -47)) continue;
      trees.push([tx, tz]);
    }
  }
  for (const p of [-30, -15, 0, 15, 30]) lamps.push([p, -39.1, Math.PI], [p, 39.1, 0], [39.1, p, Math.PI * 0.5]);
  for (const p of [-30, -16, -2, 14, 28]) lamps.push([-39.1, p, -Math.PI * 0.5]);
  for (const p of [-24, 0, 24]) lamps.push([p, -47.9, 0], [p, 47.9, Math.PI], [-47.9, p, Math.PI * 0.5], [47.9, p, -Math.PI * 0.5]);

  const dm = new T.Object3D();
  const treeGeo = mergeGeos(T, [
    bakeCol(T, new T.CylinderGeometry(0.18, 0.24, 1.8, 6).translate(0, 0.9, 0), PALETTE.RUST_DK),
    bakeCol(T, new T.IcosahedronGeometry(1.25, 0).scale(1, 1.1, 1).translate(0, 2.4, 0), PALETTE.GREEN),
    bakeCol(T, new T.IcosahedronGeometry(0.85, 0).translate(0, 3.3, 0), PALETTE.GREEN)
  ]);
  const trIm = new T.InstancedMesh(treeGeo, new T.MeshToonMaterial({ vertexColors: true }), trees.length);
  trIm.name = 'CITY_TREES';
  trees.forEach(([tx, tz], i) => {
    const sc = 0.88 + ((i * 37) % 5) * 0.08;
    dm.position.set(tx, 0, tz);
    dm.rotation.set(0, (i * 1.1) % 6.28, 0);
    dm.scale.set(sc, sc, sc);
    dm.updateMatrix();
    trIm.setMatrixAt(i, dm.matrix);
  });
  trIm.instanceMatrix.needsUpdate = true;
  root.add(trIm);

  const armCurve = new T.CatmullRomCurve3([
    new T.Vector3(0, 4.72, 0),
    new T.Vector3(0, 5.26, 0.24),
    new T.Vector3(0, 5.44, 0.88),
    new T.Vector3(0, 5.34, 1.48)
  ]);
  const lpGeo = mergeGeos(T, [
    new T.CylinderGeometry(0.14, 0.19, 0.45, 8).translate(0, 0.225, 0),
    new T.CylinderGeometry(0.065, 0.1, 4.75, 8).translate(0, 2.65, 0),
    new T.TubeGeometry(armCurve, 8, 0.048, 6, false),
    boxGeo(T, 0.34, 0.12, 0.56).translate(0, 5.28, 1.56)
  ]);
  const lbGeo = boxGeo(T, 0.26, 0.06, 0.44).translate(0, 5.21, 1.58);
  const lpIm = new T.InstancedMesh(lpGeo, new T.MeshToonMaterial({ color: PALETTE.STEEL }), lamps.length);
  const lbIm = new T.InstancedMesh(lbGeo, new T.MeshBasicMaterial({ color: PALETTE.YELLOW_LT }), lamps.length);
  lpIm.name = 'CITY_LAMP_POLES';
  lbIm.name = 'CITY_LAMP_BULBS';
  lamps.forEach(([lx, lz, ry], i) => {
    dm.position.set(lx, 0, lz);
    dm.rotation.set(0, ry, 0);
    dm.scale.set(1, 1, 1);
    dm.updateMatrix();
    lpIm.setMatrixAt(i, dm.matrix);
    lbIm.setMatrixAt(i, dm.matrix);
  });
  lpIm.instanceMatrix.needsUpdate = true;
  lbIm.instanceMatrix.needsUpdate = true;
  root.add(lpIm, lbIm);

  const fMats = createFacadeAtlases(T);
  buckets.facades.forEach((geos, idx) => {
    if (!geos.length) return;
    const m = new T.Mesh(mergeGeos(T, geos), fMats[idx]);
    m.name = `CITY_FACADE_${idx}`;
    root.add(m);
  });
  if (buckets.glass.length) {
    const gm = new T.Mesh(mergeGeos(T, buckets.glass), new T.MeshToonMaterial({ color: PALETTE.GLASS, transparent: true, opacity: 0.56 }));
    gm.name = 'CITY_ARCH_GLASS';
    root.add(gm);
  }
  return { archetypes: 4, atlases: 3, parks: sampleMode ? 1 : 2, buildings: blocks.length };
}
