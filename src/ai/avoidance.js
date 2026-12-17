import { getMachineMeta, listMachines } from '../registries/machineRegistry.js';

export const PARADE_SLOTS = {
  exc: { x: -11.5, z: 4.5, yaw: -Math.PI * 0.5, side: 'left' },
  loa: { x: -11.5, z: 10.0, yaw: -Math.PI * 0.5, side: 'left' },
  gar: { x: -11.5, z: 15.5, yaw: -Math.PI * 0.5, side: 'left' },
  dmp: { x: -11.5, z: 21.0, yaw: -Math.PI * 0.5, side: 'left' },
  crn: { x: 17.5, z: 4.5, yaw: Math.PI * 0.5, side: 'right' },
  drl: { x: 17.5, z: 10.0, yaw: Math.PI * 0.5, side: 'right' },
  rol: { x: 17.5, z: 15.5, yaw: Math.PI * 0.5, side: 'right' },
  mix: { x: 17.5, z: 21.0, yaw: Math.PI * 0.5, side: 'right' }
};

export const GARAGE_SLOTS = {
  exc: { x: -1.5, z: 28.5, yaw: 0, bay: 1, wing: 'south' },
  loa: { x: 3.5, z: 28.5, yaw: 0, bay: 2, wing: 'south' },
  rol: { x: 8.5, z: 28.5, yaw: 0, bay: 3, wing: 'south' },
  dmp: { x: 13.5, z: 28.5, yaw: 0, bay: 4, wing: 'south' },
  gar: { x: 18.5, z: 28.5, yaw: 0, bay: 5, wing: 'south' },
  drl: { x: 29.8, z: 9.0, yaw: Math.PI * 0.5, bay: 6, wing: 'east' },
  crn: { x: 29.8, z: 14.5, yaw: Math.PI * 0.5, bay: 7, wing: 'east' },
  mix: { x: 29.8, z: 19.6, yaw: Math.PI * 0.5, bay: 8, wing: 'east' }
};

const avoidMem = {};

function normAng(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function getParadeSlot(id) {
  return PARADE_SLOTS[id] || null;
}

export function getGarageSlot(id) {
  return GARAGE_SLOTS[id] || null;
}

function effRadius(h) {
  const hx = h?.hx || 1.6;
  const hz = h?.hz || 2.8;
  return 0.78 * Math.max(hx, hz) + 0.45 * Math.min(hx, hz);
}

export function machinePriority(id) {
  const em = typeof window !== 'undefined' ? window.EM : null;
  const m = em?.machines?.[id];
  const st = m?.getState?.();
  if (st?.ctrlMode === 'PLAYER') return 1000;
  if (m?.isImmobileDuringWork?.() || st?.immobileDuringWork) return 500;
  const lead = em?.score?.phaseCfg?.()?.lead;
  let score = lead === id ? 200 : 0;
  const mass = getMachineMeta(id)?.massT || 20;
  score += mass * 0.5;
  return score;
}

function getIds() {
  const ids = listMachines().map((m) => m.id);
  return ids.length ? ids : Object.keys(PARADE_SLOTS);
}

export function computeSafeDrive(id, tx, tz, baseThr, baseStr, opts = {}) {
  const em = typeof window !== 'undefined' ? window.EM : null;
  const m = em?.machines?.[id];
  const root = m?.getRig?.()?.root;
  if (!root) return { thr: baseThr, str: baseStr, yielding: false, yieldTo: '', blocked: false };

  const px = root.position.x;
  const pz = root.position.z;
  const yaw = root.rotation.y;
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const hulls = em?.phys?.getHulls?.() || {};
  const hues = hulls[id] || { hx: 1.6, hz: 2.8 };
  const rA = effRadius(hues);
  const myPri = machinePriority(id);
  const now = Date.now();
  const mem = avoidMem[id] || (avoidMem[id] = { side: 0, expire: 0, other: '' });

  let thr = baseThr;
  let str = baseStr;
  let yielding = false;
  let yieldTo = '';
  let blocked = false;
  let avoidStr = 0;

  // 1. Dynamic machine-to-machine avoidance and yielding
  for (const otherId of getIds()) {
    if (otherId === id) continue;
    const om = em?.machines?.[otherId];
    const oRoot = om?.getRig?.()?.root;
    if (!oRoot) continue;
    const dx = oRoot.position.x - px;
    const dz = oRoot.position.z - pz;
    const dist = Math.hypot(dx, dz);
    if (dist > 13 || dist < 0.01) continue;

    const oStage = om?.getState?.()?.stage;
    const hB = hulls[otherId] || { hx: 1.6, hz: 2.8 };
    const rB = effRadius(hB);
    const safeR = rA + rB + 0.75;
    if (oStage === 'GARAGE_STANDBY' && dist >= safeR * 0.78) continue;

    // Bearing relative to machine's current forward heading (-Math.sin(yaw), -Math.cos(yaw))
    const dotFwd = (dx * fwdX + dz * fwdZ) / dist;
    const crossSide = (fwdX * dz - fwdZ * dx) / dist; // > 0 means other is to our right, < 0 to our left
    const movingDir = thr >= 0 ? 1 : -1;
    const aheadDot = dotFwd * movingDir;

    let sideSign;
    if (mem.other === otherId && now < mem.expire && mem.side !== 0) {
      sideSign = mem.side;
    } else {
      sideSign = crossSide >= 0 ? 1 : -1;
      if (aheadDot > 0.35 && dist < safeR + 2.8) {
        mem.side = sideSign;
        mem.other = otherId;
        mem.expire = now + 650;
      }
    }

    if (aheadDot > 0.35 && dist < safeR + 3.2) {
      const otherPri = machinePriority(otherId);
      const mustYield = otherPri > myPri || (otherPri === myPri && id > otherId);
      if (dist < safeR + 0.9) {
        yielding = true;
        yieldTo = otherId;
        if (mustYield) {
          thr = dist < safeR * 0.68 ? -0.22 * movingDir : 0;
          avoidStr += sideSign * 0.72;
        } else {
          thr *= 0.45;
          avoidStr += sideSign * 0.82;
        }
      } else if (aheadDot > 0.52) {
        if (mustYield) {
          yielding = true;
          yieldTo = otherId;
          thr = Math.min(thr, 0.25);
        }
        avoidStr += sideSign * 0.65 * ((safeR + 3.2 - dist) / 3.2);
      }
    } else if (dist < safeR + 0.35) {
      avoidStr += sideSign * 0.42;
    }
  }

  // 2. Static obstacle & site boundary lookahead
  const isBlocked = em?.ai?.isCellBlocked;
  if (typeof isBlocked === 'function' && Math.abs(thr) > 0.05) {
    const dirSign = thr >= 0 ? 1 : -1;
    const probe1X = px + fwdX * dirSign * 2.6;
    const probe1Z = pz + fwdZ * dirSign * 2.6;
    const probe2X = px + fwdX * dirSign * 4.8;
    const probe2Z = pz + fwdZ * dirSign * 4.8;
    const hit1 = isBlocked(Math.round(probe1X), Math.round(probe1Z));
    const hit2 = isBlocked(Math.round(probe2X), Math.round(probe2Z));
    if (hit1 || hit2) {
      blocked = true;
      const rightX = -fwdZ;
      const rightZ = fwdX;
      const rClear = !isBlocked(Math.round(px + rightX * 3.5), Math.round(pz + rightZ * 3.5));
      const lClear = !isBlocked(Math.round(px - rightX * 3.5), Math.round(pz - rightZ * 3.5));
      if (hit1) {
        thr = dirSign * 0.15;
        if (rClear && !lClear) avoidStr -= 0.95;
        else if (lClear && !rClear) avoidStr += 0.95;
        else avoidStr += 0.85;
      } else {
        thr *= 0.55;
        if (rClear && !lClear) avoidStr -= 0.55;
        else if (lClear && !rClear) avoidStr += 0.55;
      }
    }
  }

  // 3. Destructible major props avoidance (parked cars, tower, poles, signboards)
  const avoidTargets = em?.destructibles?.getAvoidTargets?.();
  if (Array.isArray(avoidTargets) && avoidTargets.length) {
    const movingDir = thr >= 0 ? 1 : -1;
    for (const tgt of avoidTargets) {
      const dx = tgt.x - px;
      const dz = tgt.z - pz;
      const dist = Math.hypot(dx, dz);
      const safeR = rA + (tgt.r || 0.6) + 1.15;
      if (dist > safeR + 4.5 || dist < 0.01) continue;
      const dotFwd = (dx * fwdX + dz * fwdZ) / dist;
      const aheadDot = dotFwd * movingDir;
      if (aheadDot <= 0.15 && dist >= safeR) continue;
      const crossSide = (fwdX * dz - fwdZ * dx) / dist;
      const steerAway = crossSide >= 0 ? 1 : -1;
      if (dist < safeR) {
        thr *= 0.45;
        avoidStr += steerAway * 0.95;
      } else if (aheadDot > 0.32) {
        const w = (safeR + 4.5 - dist) / 4.5;
        thr *= (1 - 0.35 * w);
        avoidStr += steerAway * 0.78 * w;
      }
    }
  }

  if (Math.abs(avoidStr) > 0.05) {
    str = Math.max(-1, Math.min(1, str * 0.45 + avoidStr));
  }
  if (opts.minClear && yielding) thr = 0;

  return { thr, str, yielding, yieldTo, blocked };
}

export function isParadeAligned(tolPos = 2.0, tolYaw = 0.35) {
  const em = typeof window !== 'undefined' ? window.EM : null;
  if (!em?.machines) return false;
  for (const [id, slot] of Object.entries(PARADE_SLOTS)) {
    const r = em.machines[id]?.getRig?.()?.root;
    if (!r) continue;
    const d = Math.hypot(r.position.x - slot.x, r.position.z - slot.z);
    const dy = Math.abs(normAng(r.rotation.y - slot.yaw));
    if (d > tolPos || dy > tolYaw) return false;
  }
  return true;
}
