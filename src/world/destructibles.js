import * as THREE from 'three';
import { PALETTE } from '../geo/palette.js';
import { getActiveProject } from '../registries/projectRegistry.js';

const PROP_SPECS = {
  parkedCar: { penalty: 15, labelZh: '停放车辆', r: 1.75, m: 1400, model: 'car', avoid: true },
  lamp: { penalty: 8, labelZh: '路灯', r: 0.42, m: 180, model: 'pole', avoid: true },
  tower: { penalty: 8, labelZh: '照明灯塔', r: 0.55, m: 240, model: 'pole', avoid: true },
  powerPole: { penalty: 8, labelZh: '电线杆', r: 0.45, m: 260, model: 'pole', avoid: true },
  flagpole: { penalty: 6, labelZh: '旗杆', r: 0.42, m: 160, model: 'pole', avoid: true },
  sign: { penalty: 6, labelZh: '工地标牌', r: 0.55, m: 120, model: 'pole', avoid: true },
  gateArm: { penalty: 6, labelZh: '道闸杆', r: 1.55, m: 45, model: 'gate', avoid: false },
  cone: { penalty: 2, labelZh: '安全锥桶', r: 0.25, m: 3, model: 'small', avoid: false },
  crate: { penalty: 2, labelZh: '物资木箱', r: 0.42, m: 12, model: 'small', avoid: false },
  rock: { penalty: 2, labelZh: '路边石块', r: 0.34, m: 18, model: 'small', avoid: false },
  brickPallet: { penalty: 2, labelZh: '砖块托盘', r: 0.85, m: 38, model: 'small', avoid: false }
};

const dSt = {
  items: [],
  byId: new Map(),
  nextSeq: 1,
  hitEvents: 0,
  prevMach: {},
  dummy: new THREE.Object3D(),
  colTmp: new THREE.Color(),
  qYaw: new THREE.Quaternion(),
  qTilt: new THREE.Quaternion(),
  axisTmp: new THREE.Vector3(),
  upVec: new THREE.Vector3(0, 1, 0)
};

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

function ensureBulbColors(bulbIm) {
  if (!bulbIm || bulbIm.instanceColor || !bulbIm.count) return;
  const col = new THREE.Color(PALETTE.YELLOW_LT);
  for (let i = 0; i < bulbIm.count; i++) bulbIm.setColorAt(i, col);
  if (bulbIm.instanceColor) bulbIm.instanceColor.needsUpdate = true;
}

function setItemBulbsColor(item, hex) {
  if (!item.bulbIm || typeof item.bulbIm.setColorAt !== 'function') return;
  ensureBulbColors(item.bulbIm);
  dSt.colTmp.set(hex);
  const indices = Array.isArray(item.bulbIndices)
    ? item.bulbIndices
    : (item.bulbIdx !== undefined && item.bulbIdx !== null ? [item.bulbIdx] : []);
  for (const idx of indices) item.bulbIm.setColorAt(idx, dSt.colTmp);
  if (item.bulbIm.instanceColor) item.bulbIm.instanceColor.needsUpdate = true;
}

function syncItemVisual(item) {
  const d = dSt.dummy;
  d.position.set(item.x, item.y, item.z);
  const [sx, sy, sz] = item.originalScale;
  d.scale.set(sx, sy, sz);

  if (item.model === 'pole' && item.tilt > 0.0005) {
    dSt.qYaw.setFromAxisAngle(dSt.upVec, item.ry);
    dSt.axisTmp.set(item.dirZ, 0, -item.dirX).normalize();
    dSt.qTilt.setFromAxisAngle(dSt.axisTmp, item.tilt);
    d.quaternion.copy(dSt.qTilt).multiply(dSt.qYaw);
  } else {
    d.rotation.order = 'YXZ';
    d.rotation.set(item.rx, item.ry, item.rz);
  }

  if (item.mesh) {
    if (item.localPos) {
      item.mesh.position.set(
        item.localPos[0] + (item.x - item.x0),
        item.localPos[1] + (item.y - item.y0),
        item.localPos[2] + (item.z - item.z0)
      );
    } else {
      item.mesh.position.copy(d.position);
    }
    if (item.model === 'gate' && !item.knocked) {
      item.mesh.rotation.set(item.rx, item.ry, item.rz);
    } else {
      item.mesh.quaternion.copy(d.quaternion);
    }
    item.mesh.scale.copy(d.scale);
  }
  if (item.im && item.idx !== undefined && item.idx !== null) {
    d.updateMatrix();
    item.im.setMatrixAt(item.idx, d.matrix);
    item.im.instanceMatrix.needsUpdate = true;
    if (item.syncBulbMatrix && item.bulbIm && item.bulbIdx !== undefined && item.bulbIdx !== null) {
      item.bulbIm.setMatrixAt(item.bulbIdx, d.matrix);
      item.bulbIm.instanceMatrix.needsUpdate = true;
    }
  }
  if (item.prItem) {
    item.prItem.x = item.x;
    item.prItem.y = item.y;
    item.prItem.z = item.z;
    item.prItem.rx = item.rx;
    item.prItem.rz = item.rz;
    item.prItem.vx = item.vx;
    item.prItem.vy = item.vy;
    item.prItem.vz = item.vz;
  }
}

function register(cfg = {}) {
  const kind = PROP_SPECS[cfg.kind] ? cfg.kind : 'cone';
  const spec = PROP_SPECS[kind];
  const id = cfg.id || `${kind}_${dSt.nextSeq++}`;
  if (dSt.byId.has(id)) {
    const oldIdx = dSt.items.indexOf(dSt.byId.get(id));
    if (oldIdx >= 0) dSt.items.splice(oldIdx, 1);
  }
  const scale = Array.isArray(cfg.originalScale) ? cfg.originalScale.slice(0, 3) : [1, 1, 1];
  const item = {
    id,
    kind,
    model: spec.model,
    labelZh: cfg.labelZh || spec.labelZh,
    penalty: Number.isFinite(cfg.penalty) ? cfg.penalty : spec.penalty,
    r: Number.isFinite(cfg.r) ? cfg.r : spec.r,
    m: Number.isFinite(cfg.m) ? cfg.m : spec.m,
    avoid: cfg.avoidable !== undefined ? !!cfg.avoidable : spec.avoid,
    x0: cfg.x || 0,
    y0: cfg.y || 0,
    z0: cfg.z || 0,
    ry0: cfg.ry || 0,
    x: cfg.x || 0,
    y: cfg.y || 0,
    z: cfg.z || 0,
    ry: cfg.ry || 0,
    rx: 0,
    rz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    tilt: 0,
    tiltVel: 0,
    dirX: 1,
    dirZ: 0,
    damaged: false,
    knocked: false,
    hitCool: 0,
    mesh: cfg.mesh || null,
    localPos: Array.isArray(cfg.localPos) ? cfg.localPos.slice(0, 3) : null,
    im: cfg.im || null,
    idx: cfg.idx,
    originalScale: scale,
    bulbIm: cfg.bulbIm || null,
    bulbIdx: cfg.bulbIdx,
    bulbIndices: cfg.bulbIndices || null,
    syncBulbMatrix: cfg.syncBulbMatrix !== undefined ? !!cfg.syncBulbMatrix : !cfg.mesh,
    beam: cfg.beam || null,
    wireObj: cfg.wireObj || null,
    isClosed: typeof cfg.isClosed === 'function' ? cfg.isClosed : null,
    prItem: cfg.prItem || null,
    _steppedByProps: false
  };
  if (item.bulbIm) ensureBulbColors(item.bulbIm);
  dSt.items.push(item);
  dSt.byId.set(id, item);
  syncItemVisual(item);
  return item;
}

function obbVsCircle(mx, mz, yaw, hull, px, pz, pr) {
  const cY = Math.cos(yaw);
  const sY = Math.sin(yaw);
  const dx = px - mx;
  const dz = pz - mz;
  const lx = dx * cY - dz * sY;
  const lz = dx * sY + dz * cY;
  const hx = hull?.hx || 1.6;
  const hz = hull?.hz || 2.8;
  const cx = clamp(lx, -hx, hx);
  const cz = clamp(lz, -hz, hz);
  const dlx = lx - cx;
  const dlz = lz - cz;
  const d2 = dlx * dlx + dlz * dlz;
  if (d2 >= pr * pr) return null;

  let nlx = 0;
  let nlz = 0;
  let pen = 0;
  if (d2 > 1e-6) {
    const dist = Math.sqrt(d2);
    nlx = dlx / dist;
    nlz = dlz / dist;
    pen = pr - dist;
  } else {
    const ox = hx - Math.abs(lx);
    const oz = hz - Math.abs(lz);
    if (ox < oz) {
      nlx = lx >= 0 ? 1 : -1;
      pen = pr + ox;
    } else {
      nlz = lz >= 0 ? 1 : -1;
      pen = pr + oz;
    }
  }
  return {
    nx: nlx * cY + nlz * sY,
    nz: -nlx * sY + nlz * cY,
    pen
  };
}

function getCollisionStatics() {
  const proj = getActiveProject();
  if (typeof proj?.getInteriorStatics === 'function') {
    return proj.getInteriorStatics(window.EM?.props?.getStats?.());
  }
  return proj?.statics || [];
}

function emitPlayerDamage(item) {
  dSt.hitEvents++;
  item.damaged = true;
  if (item.hitCool <= 0) {
    item.hitCool = 3.0;
    window.EM?.core?.emit?.('prop:damaged', {
      id: item.id,
      kind: item.kind,
      penalty: item.penalty,
      labelZh: item.labelZh
    });
    window.EM?.score?.recordPropDamage?.(item.penalty, item.labelZh, item.kind);
  }
}

function spawnHitParticles(item, col, count = 6, up = 2.2) {
  const spawn = window.EM?.phys?.spawnFX;
  if (typeof spawn !== 'function') return;
  const y = item.y + (item.model === 'pole' ? 1.4 : 0.6);
  for (let i = 0; i < count; i++) {
    spawn(
      item.x + (Math.random() - 0.5) * 0.6,
      y,
      item.z + (Math.random() - 0.5) * 0.6,
      (Math.random() - 0.5) * 4.2,
      up * (0.6 + Math.random() * 0.7),
      (Math.random() - 0.5) * 4.2,
      0.85,
      1.1,
      8.5,
      col
    );
  }
}

function applyImpact(item, hit, speed, isPlayer) {
  if (item.model === 'car') {
    const push = Math.min(8.5, Math.max(2.6, speed * 1.15 + hit.pen * 2.2));
    item.x += hit.nx * (hit.pen + 0.08);
    item.z += hit.nz * (hit.pen + 0.08);
    item.vx += hit.nx * push;
    item.vz += hit.nz * push;
    item.vry += (hit.nx * Math.cos(item.ry) - hit.nz * Math.sin(item.ry)) * 1.8;
    item.vrx += hit.nz * 1.6;
    item.vrz -= hit.nx * 1.6;
    if (!item.damaged || item.hitCool <= 0) {
      window.EM?.audio?.playSfx?.('carAlarm');
      spawnHitParticles(item, 'IRON', 7, 1.8);
    }
    if (isPlayer) emitPlayerDamage(item);
    else item.damaged = true;
    return;
  }

  if (item.model === 'pole') {
    if (item.knocked) return;
    const heavy = speed >= 1.15 || hit.pen > item.r * 0.42 || item.tilt > 0.32;
    item.dirX = hit.nx;
    item.dirZ = hit.nz;
    if (heavy) {
      item.knocked = true;
      item.tilt = Math.max(item.tilt, 0.22);
      item.tiltVel = Math.max(item.tiltVel, 2.6 + Math.min(3.0, speed * 0.8));
      setItemBulbsColor(item, PALETTE.IRON);
      if (item.beam) item.beam.visible = false;
      if (item.wireObj) item.wireObj.visible = false;
      window.EM?.audio?.playSfx?.('propCrash');
      window.EM?.audio?.playSfx?.('spark');
      spawnHitParticles(item, 'YELLOW_LT', 8, 2.8);
      if (isPlayer) emitPlayerDamage(item);
      else item.damaged = true;
    } else {
      item.tilt = Math.max(item.tilt, 0.08);
      item.tiltVel = Math.max(item.tiltVel, 1.3);
      if (isPlayer && item.hitCool <= 0) {
        window.EM?.audio?.playSfx?.('clank');
        emitPlayerDamage(item);
      }
    }
    return;
  }

  if (item.model === 'gate') {
    if (item.knocked || (item.isClosed && !item.isClosed())) return;
    if (speed < 0.55 && hit.pen < 0.22) return;
    item.knocked = true;
    item.ry = item.ry0 + (hit.nx >= 0 ? 0.95 : -0.95);
    item.rz = hit.nz >= 0 ? 0.42 : -0.42;
    window.EM?.audio?.playSfx?.('propCrash');
    spawnHitParticles(item, 'YELLOW_LT', 6, 2.2);
    if (isPlayer) emitPlayerDamage(item);
    else item.damaged = true;
    return;
  }

  // Small props: cone, crate, rock, brickPallet
  const imp = (hit.pen * 4.5) + (isPlayer ? 2.6 : 1.4) / Math.sqrt(item.m);
  item.x += hit.nx * Math.min(0.4, hit.pen + 0.03);
  item.z += hit.nz * Math.min(0.4, hit.pen + 0.03);
  item.vx += hit.nx * imp;
  item.vz += hit.nz * imp;
  item.vy = Math.max(item.vy, isPlayer ? 1.7 : 0.9);
  item.vrx += hit.nz * 3.6;
  item.vrz -= hit.nx * 3.6;
  item.vry += (Math.random() - 0.5) * 3.0;
  if (isPlayer) {
    if (item.hitCool <= 0) window.EM?.audio?.playSfx?.('thud');
    emitPlayerDamage(item);
  }
}

function stepItemBody(item, dt, statics, sampleHeight) {
  if (item.hitCool > 0) item.hitCool = Math.max(0, item.hitCool - dt);

  if (item.model === 'pole') {
    if (item.knocked) {
      if (item.tilt < 1.46) {
        item.tiltVel += 9.8 * Math.sin(Math.max(0.18, item.tilt)) * dt;
        item.tilt = Math.min(1.46, item.tilt + item.tiltVel * dt);
        if (item.tilt >= 1.46) item.tiltVel = 0;
        item.rx = item.dirZ * item.tilt;
        item.rz = -item.dirX * item.tilt;
        syncItemVisual(item);
      }
    } else if (item.tilt > 0.001 || Math.abs(item.tiltVel) > 0.001) {
      item.tiltVel -= item.tilt * 26 * dt;
      item.tiltVel *= Math.exp(-5.5 * dt);
      item.tilt += item.tiltVel * dt;
      if (item.tilt < 0) { item.tilt = 0; item.tiltVel *= -0.25; }
      item.tilt = Math.min(0.48, item.tilt);
      item.rx = item.dirZ * item.tilt;
      item.rz = -item.dirX * item.tilt;
      syncItemVisual(item);
    }
    return;
  }

  if (item.model === 'gate') {
    if (item.knocked) syncItemVisual(item);
    return;
  }

  if (item._steppedByProps) {
    item._steppedByProps = false;
    return;
  }

  const moving = Math.hypot(item.vx, item.vy, item.vz) > 0.005 || Math.abs(item.vry) > 0.005 || Math.abs(item.vrx) > 0.005 || Math.abs(item.vrz) > 0.005 || item.y > (sampleHeight ? sampleHeight(item.x, item.z) : item.y0) + 0.01;
  if (!moving) return;

  if (item.model === 'car') {
    item.x += item.vx * dt;
    item.z += item.vz * dt;
    item.ry += item.vry * dt;
    item.rx = clamp(item.rx + item.vrx * dt, -0.22, 0.22);
    item.rz = clamp(item.rz + item.vrz * dt, -0.22, 0.22);
    const f = Math.exp(-3.8 * dt);
    item.vx *= f;
    item.vz *= f;
    item.vry *= Math.exp(-4.5 * dt);
    item.vrx -= item.rx * 18 * dt;
    item.vrz -= item.rz * 18 * dt;
    item.vrx *= Math.exp(-7 * dt);
    item.vrz *= Math.exp(-7 * dt);
    for (const [sx, sz, hx, hz] of statics) {
      const dx = item.x - sx;
      const dz = item.z - sz;
      const ox = hx + item.r - Math.abs(dx);
      const oz = hz + item.r - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) { item.x += dx >= 0 ? ox : -ox; item.vx = -item.vx * 0.4; }
        else { item.z += dz >= 0 ? oz : -oz; item.vz = -item.vz * 0.4; }
      }
    }
    item.x = clamp(item.x, -62, 62);
    item.z = clamp(item.z, -62, 62);
    syncItemVisual(item);
    return;
  }

  // Small scatter physics (cone, crate, rock, brickPallet)
  item.vy -= 9.8 * dt;
  item.x = clamp(item.x + item.vx * dt, -36.5, 36.5);
  item.z = clamp(item.z + item.vz * dt, -34.5, 34.5);
  item.y += item.vy * dt;
  for (let pass = 0; pass < 2; pass++) {
    let pushed = false;
    for (const [sx, sz, hx, hz] of statics) {
      const dx = item.x - sx;
      const dz = item.z - sz;
      const ox = hx + item.r - Math.abs(dx);
      const oz = hz + item.r - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        pushed = true;
        if (ox < oz) { item.x += dx >= 0 ? ox : -ox; item.vx = -item.vx * 0.35; }
        else { item.z += dz >= 0 ? oz : -oz; item.vz = -item.vz * 0.35; }
      }
    }
    if (!pushed) break;
    item.x = clamp(item.x, -36.5, 36.5);
    item.z = clamp(item.z, -34.5, 34.5);
  }
  const gy = sampleHeight ? sampleHeight(item.x, item.z) : item.y0;
  if (item.y <= gy) {
    item.y = gy;
    if (item.vy < -1.2) item.vy *= -0.35;
    else item.vy = 0;
    item.vx *= 0.84;
    item.vz *= 0.84;
    item.vrx *= 0.78;
    item.vrz *= 0.78;
    item.vry *= 0.8;
  } else {
    item.vx *= 0.99;
    item.vz *= 0.99;
  }
  item.rx = clamp(item.rx + item.vrx * dt, -1.2, 1.2);
  item.rz = clamp(item.rz + item.vrz * dt, -1.2, 1.2);
  item.ry += item.vry * dt;
  syncItemVisual(item);
}

function step(dt) {
  const d = Math.min(0.05, Math.max(0, dt || 0));
  if (!dSt.items.length) return;
  const machines = window.EM?.machines || {};
  const hulls = window.EM?.phys?.getHulls?.() || {};
  const invDt = 1 / Math.max(0.012, d);

  for (const [id, m] of Object.entries(machines)) {
    const r = m?.getRig?.()?.root;
    if (!r) continue;
    const prev = dSt.prevMach[id];
    const vx = prev ? (r.position.x - prev[0]) * invDt : 0;
    const vz = prev ? (r.position.z - prev[1]) * invDt : 0;
    const speed = Math.hypot(vx, vz) > 18 ? 2.5 : Math.hypot(vx, vz);
    const isPlayer = m?.getState?.()?.ctrlMode === 'PLAYER';
    const hull = hulls[id] || { hx: 1.6, hz: 2.8 };

    for (const item of dSt.items) {
      if (item.model === 'gate' && item.isClosed && !item.isClosed()) continue;
      if (item.model === 'pole' && item.knocked) continue;
      const hit = obbVsCircle(r.position.x, r.position.z, r.rotation.y, hull, item.x, item.z, item.r);
      if (hit) applyImpact(item, hit, speed, isPlayer);
    }
    dSt.prevMach[id] = [r.position.x, r.position.z];
  }

  const statics = getCollisionStatics();
  const sampleHeight = window.EM?.world?.sampleHeight;
  for (const item of dSt.items) stepItemBody(item, d, statics, sampleHeight);
}

function stepSmallItems(dt) {
  const d = Math.min(0.05, Math.max(0, dt || 0));
  const statics = getCollisionStatics();
  const sampleHeight = window.EM?.world?.sampleHeight;
  for (const item of dSt.items) {
    if (item.model !== 'small') continue;
    item._steppedByProps = false;
    stepItemBody(item, d, statics, sampleHeight);
    item._steppedByProps = true;
  }
}

function restoreAll({ silent = false } = {}) {
  let damagedCount = 0;
  for (const item of dSt.items) {
    const moved = Math.hypot(item.x - item.x0, item.z - item.z0) > 0.05 || Math.abs(item.y - item.y0) > 0.05;
    const tilted = Math.abs(item.rx) > 0.05 || Math.abs(item.rz) > 0.05 || Math.abs(item.ry - item.ry0) > 0.05 || item.tilt > 0.05;
    if (item.damaged || item.knocked || moved || tilted) damagedCount++;

    item.x = item.x0;
    item.y = item.y0;
    item.z = item.z0;
    item.ry = item.ry0;
    item.rx = 0;
    item.rz = 0;
    item.vx = 0;
    item.vy = 0;
    item.vz = 0;
    item.vrx = 0;
    item.vry = 0;
    item.vrz = 0;
    item.tilt = 0;
    item.tiltVel = 0;
    item.damaged = false;
    item.knocked = false;
    item.hitCool = 0;
    item._steppedByProps = false;

    setItemBulbsColor(item, PALETTE.YELLOW_LT);
    if (item.beam) item.beam.visible = true;
    if (item.wireObj) item.wireObj.visible = true;
    syncItemVisual(item);
  }
  if (damagedCount > 0 && !silent) {
    window.EM?.toast?.('🔧 新阶段开启：场内及周边受损设施已修复复位', 3200);
  }
  return { restored: damagedCount, total: dSt.items.length };
}

function getAvoidTargets() {
  const out = [];
  for (const item of dSt.items) {
    if (!item.avoid || item.knocked) continue;
    out.push({ id: item.id, kind: item.kind, x: item.x, z: item.z, r: item.r });
  }
  return out;
}

function getStats() {
  let damaged = 0;
  let knocked = 0;
  const byKind = {};
  for (const item of dSt.items) {
    if (item.damaged) damaged++;
    if (item.knocked) knocked++;
    byKind[item.kind] = (byKind[item.kind] || 0) + 1;
  }
  return { total: dSt.items.length, damaged, knocked, hitEvents: dSt.hitEvents, byKind };
}

function clear() {
  dSt.items = [];
  dSt.byId.clear();
  dSt.nextSeq = 1;
  dSt.hitEvents = 0;
  dSt.prevMach = {};
}

export const destructiblesApi = {
  register,
  step,
  stepSmallItems,
  restoreAll,
  getStats,
  getItems: () => dSt.items,
  getAvoidTargets,
  clear
};
