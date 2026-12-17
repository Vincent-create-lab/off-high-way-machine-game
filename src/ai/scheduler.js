import { PALETTE } from '../geo/palette.js';
import { listMachines, getMachineMeta } from '../registries/machineRegistry.js';
import { getActiveProject } from '../registries/projectRegistry.js';
import { SUPERMARKET_ZONES, SUPERMARKET_JOURNEYS, SUPERMARKET_STATICS } from '../projects/supermarket/index.js';
import { PARADE_SLOTS, GARAGE_SLOTS, computeSafeDrive, getParadeSlot, getGarageSlot, isParadeAligned } from './avoidance.js';

const AI_PHASES = ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'].map((id, i) => ({
  id,
  get name() { return window.EM?.core?.state?.data?.phases?.[i]?.nameZh || id; },
  get label() { return window.EM?.core?.state?.data?.phases?.[i]?.nameZh || id; }
}));

const AI_ROLE_ZH = { lead: '主力', support: '协同', standby: '后勤' };
const AI_GRID_HALF_X = 37;
const AI_GRID_HALF_Z = 35;
const AI_GRID_STRIDE_Z = AI_GRID_HALF_Z * 2 + 1;

const aiSt = {
  time: 0,
  phaseIdx: 0,
  relays: 0,
  recoveries: 0,
  mounted: false,
  lastExcDump: 0,
  lastLoaDump: 0,
  lastCrnBeam: 0,
  spots: new Map(),
  orders: {},
  reloc: {},
  intents: {},
  journey: null,
  track: {},
  lod: { micro: 6, macro: 0, detail: {} },
  TH: null
};

function getMachineIds() {
  const ids = listMachines().map((m) => m.id);
  return ids.length ? ids : ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
}

function getZones() {
  return getActiveProject()?.zones || SUPERMARKET_ZONES;
}

function getJourneys() {
  return getActiveProject()?.journeys || SUPERMARKET_JOURNEYS;
}

function getClampBounds() {
  const ss = getActiveProject()?.siteSize;
  return {
    bx: ss?.boundX ?? ss?.bound ?? 35.5,
    bz: ss?.boundZ ?? ss?.bound ?? 33.5
  };
}

function getPitZone() {
  const pit = getActiveProject()?.pitSpec;
  if (pit?.center) {
    return {
      x: pit.center[0],
      z: pit.center[1],
      hx: pit.hx || (pit.size ? pit.size[0] * 0.5 : 0),
      hz: pit.hz || (pit.size ? pit.size[1] * 0.5 : 0),
      r: pit.r || 5.5
    };
  }
  return { x: 3.0, z: -17.0, hx: 17.0, hz: 9.0, r: 12.0 };
}

function getStatics(opts) {
  const proj = getActiveProject();
  const propsStats = window.EM?.props?.getStats?.();
  if (typeof proj?.getMachineStatics === 'function') {
    const mid = opts?.allowWestGate ? 'gar' : (opts?.allowEastGate ? (opts?.machineId || 'dmp') : (opts?.machineId || 'exc'));
    return proj.getMachineStatics(mid, propsStats, aiSt.phaseIdx);
  }
  if (typeof proj?.getInteriorStatics === 'function') {
    return proj.getInteriorStatics(propsStats);
  }
  const all = proj?.statics || SUPERMARKET_STATICS;
  const { bx, bz } = getClampBounds();
  return all.filter(([cx, cz, hx, hz]) => {
    const isFence = (Math.abs(cz) >= bz && hx > 20) || (Math.abs(cx) >= bx && hz > 10);
    return !isFence;
  });
}

function aiClamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

export function aiIsCellBlocked(gx, gz, opts) {
  const allowWest = !!opts?.allowWestGate;
  if (allowWest && gx < -35 && gx >= -60) {
    if (gx >= -40) {
      if (gz < 5 || gz > 9) return true;
    } else if (gz < -4 || gz > 12) {
      return true;
    }
    return false;
  }
  const allowEast = !!opts?.allowEastGate;
  if (allowEast && gx > 35 && gx <= 60) {
    if (gx <= 40) {
      if (gz < 2 || gz > 7) return true;
    } else if (gz < -4 || gz > 12) {
      return true;
    }
    return false;
  }
  if (Math.abs(gx) > AI_GRID_HALF_X || Math.abs(gz) > AI_GRID_HALF_Z) return true;
  const pit = getPitZone();
  if (pit.hx > 0 && pit.hz > 0) {
    if (Math.abs(gx - pit.x) <= pit.hx + 1.2 && Math.abs(gz - pit.z) <= pit.hz + 1.2) return true;
  } else if (Math.hypot(gx - pit.x, gz - pit.z) < pit.r) {
    return true;
  }
  for (const [cx, cz, hx, hz] of getStatics(opts)) {
    if (Math.abs(gx - cx) <= hx + 0.9 && Math.abs(gz - cz) <= hz + 0.9) return true;
  }
  return false;
}

function aiBuildWaypoints(parent, goalKey, startKey, x0, z0, x1, z1, minX = -AI_GRID_HALF_X, opts = null) {
  const rev = [];
  let cur = goalKey;
  while (cur !== undefined && cur !== startKey) {
    const gx = Math.floor(cur / AI_GRID_STRIDE_Z) + minX;
    const gz = (cur % AI_GRID_STRIDE_Z) - AI_GRID_HALF_Z;
    rev.push({ x: gx, z: gz });
    cur = parent.get(cur);
  }
  rev.reverse();
  const out = [{ x: +x0.toFixed(2), z: +z0.toFixed(2) }];
  let prevDx = null;
  let prevDz = null;
  for (let i = 0; i < rev.length; i++) {
    const p = rev[i];
    const prev = out[out.length - 1];
    const dx = Math.sign(p.x - prev.x);
    const dz = Math.sign(p.z - prev.z);
    if (i > 0 && dx === prevDx && dz === prevDz) out[out.length - 1] = p;
    else out.push(p);
    prevDx = dx;
    prevDz = dz;
  }
  if (out.length > 1 && !aiIsCellBlocked(x1, z1, opts)) {
    out[out.length - 1] = { x: +x1.toFixed(2), z: +z1.toFixed(2) };
  }
  return out;
}

export function aiFindPath(x0, z0, x1, z1, opts = null) {
  const allowWest = !!(opts?.allowWestGate || x0 < -36 || x1 < -36);
  const allowEast = !!(opts?.allowEastGate || x0 > 36 || x1 > 36);
  const pathOpts = (allowWest || allowEast)
    ? { ...(opts || {}), allowWestGate: allowWest, allowEastGate: allowEast }
    : opts;
  const minX = allowWest ? -61 : -AI_GRID_HALF_X;
  const maxX = allowEast ? 61 : AI_GRID_HALF_X;
  const sx = aiClamp(Math.round(x0), minX, maxX);
  const sz = aiClamp(Math.round(z0), -AI_GRID_HALF_Z, AI_GRID_HALF_Z);
  const gx = aiClamp(Math.round(x1), minX, maxX);
  const gz = aiClamp(Math.round(z1), -AI_GRID_HALF_Z, AI_GRID_HALF_Z);
  const key = (x, z) => (x - minX) * AI_GRID_STRIDE_Z + (z + AI_GRID_HALF_Z);
  const startK = key(sx, sz);
  const goalK = key(gx, gz);
  const goalBlocked = aiIsCellBlocked(gx, gz, pathOpts);
  const gScore = new Map([[startK, 0]]);
  const parent = new Map();
  const closed = new Set();
  const h0 = Math.hypot(gx - sx, gz - sz);
  const open = [{ k: startK, x: sx, z: sz, f: h0 }];
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
  let bestK = aiIsCellBlocked(sx, sz, pathOpts) ? null : startK;
  let bestX = sx;
  let bestZ = sz;
  let bestH = bestK !== null ? h0 : Infinity;
  let steps = 0;
  while (open.length && steps++ < 4800) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (!goalBlocked && cur.k === goalK) return aiBuildWaypoints(parent, goalK, startK, x0, z0, x1, z1, minX, pathOpts);
    if (closed.has(cur.k)) continue;
    closed.add(cur.k);
    if (cur.k !== startK || !aiIsCellBlocked(cur.x, cur.z, pathOpts)) {
      const ch = Math.hypot(gx - cur.x, gz - cur.z);
      if (ch < bestH) {
        bestH = ch;
        bestK = cur.k;
        bestX = cur.x;
        bestZ = cur.z;
      }
    }
    const cg = gScore.get(cur.k);
    for (const [dx, dz, w] of dirs) {
      const nx = cur.x + dx;
      const nz = cur.z + dz;
      if (nx < minX || nx > maxX || Math.abs(nz) > AI_GRID_HALF_Z) continue;
      const nk = key(nx, nz);
      if (closed.has(nk) || aiIsCellBlocked(nx, nz, pathOpts)) continue;
      if (dx !== 0 && dz !== 0 && (aiIsCellBlocked(cur.x + dx, cur.z, pathOpts) || aiIsCellBlocked(cur.x, cur.z + dz, pathOpts))) continue;
      const ng = cg + w;
      if (ng < (gScore.get(nk) ?? 1e9)) {
        gScore.set(nk, ng);
        parent.set(nk, cur.k);
        open.push({ k: nk, x: nx, z: nz, f: ng + Math.hypot(gx - nx, gz - nz) });
      }
    }
  }
  if (bestK !== null && bestK !== startK) {
    return aiBuildWaypoints(parent, bestK, startK, x0, z0, bestX, bestZ, minX, pathOpts);
  }
  return [{ x: +x0.toFixed(2), z: +z0.toFixed(2) }];
}

function aiSnapshotMetrics() {
  const ms = window.EM?.machines || {};
  const excM = ms.exc?.getMetrics?.() || {};
  const loaM = ms.loa?.getMetrics?.() || {};
  const drlS = ms.drl?.getState?.() || {};
  const garS = ms.gar?.getState?.() || {};
  const rolS = ms.rol?.getState?.() || {};
  const crnS = ms.crn?.getState?.() || {};
  const mixS = ms.mix?.getState?.() || {};
  const dmpS = ms.dmp?.getState?.() || {};
  return {
    excDump: Number(excM.m3Dumped || 0),
    loaLoads: Number(loaM.loads ?? loaM.loadsDone ?? 0),
    drlPiles: Number(drlS.pilesDone ?? drlS.holesDone ?? 0),
    garStops: Number(garS.stopsDone ?? garS.packsDone ?? 0),
    rolPasses: Number(rolS.passes ?? 0),
    rolComp: Number(rolS.avgComp ?? 0),
    crnBeams: Number(crnS.beamsPlaced ?? 0),
    mixPoured: Number(mixS.pouredTotal ?? 0),
    dmpDumped: Number(dmpS.dumpedTotal ?? 0)
  };
}

function aiInitPhaseJourney(idx, relocate) {
  const journeys = getJourneys();
  const zones = getZones();
  const ids = getMachineIds();
  const pi = aiClamp(Math.round(Number(idx) || 0), 0, journeys.length - 1);
  const specMap = journeys[pi] || journeys[0];
  const snap = aiSnapshotMetrics();
  const items = {};
  aiSt.reloc = {};
  aiSt.intents = {};
  for (const id of ids) {
    const z = zones[id] || { hx: 0, hz: 0 };
    const sp = specMap[id] || { role: 'support', taskZh: '现场协同施工', quota: 3, wp: [z.hx, z.hz] };
    items[id] = { id, role: sp.role, taskZh: sp.taskZh, quota: sp.quota, wp: sp.wp.slice(), done: 0, cycleAcc: 0, arrived: false };
    const m = window.EM?.machines?.[id];
    const p = m?.getRig?.()?.root?.position;
    const st = m?.getState?.();
    if (p) {
      const bay = getGarageSlot(id);
      const isStandby = pi < 7 && sp.role === 'standby' && !!bay;
      const gx = isStandby ? bay.x : sp.wp[0];
      const gz = isStandby ? bay.z : sp.wp[1];
      const dist = Math.hypot(gx - p.x, gz - p.z);
      if (dist <= 3.2) items[id].arrived = !isStandby;
      else if (relocate && st?.ctrlMode !== 'PLAYER') {
        const path = aiFindPath(p.x, p.z, gx, gz, { machineId: id });
        aiSt.reloc[id] = { path, idx: path.length > 1 ? 1 : 0, tx: gx, tz: gz };
      }
    }
  }
  aiSt.journey = { idx: pi, items, last: snap };
  return aiSt.journey;
}

function aiEnsureJourney() {
  if (!aiSt.journey || aiSt.journey.idx !== aiSt.phaseIdx) aiInitPhaseJourney(aiSt.phaseIdx, false);
  return aiSt.journey;
}

export function aiCreditJourney(id, units, source) {
  if (window.EM?.score?.isDone?.()) return 0;
  const j = aiEnsureJourney();
  const it = j.items[id];
  if (!it || !(units > 0)) return 0;
  const prev = it.done;
  const delta = Math.max(0, Math.min(units, it.quota - prev));
  if (delta <= 0) return 0;
  it.done = Math.min(it.quota, +(prev + delta).toFixed(2));
  const ids = getMachineIds();
  const activeIds = ids.filter((k) => j.items[k] && j.items[k].role !== 'standby');
  const pool = activeIds.length ? activeIds : ids;
  const totQuota = pool.reduce((s, k) => s + (j.items[k]?.quota || 1), 0) || 20;
  const tw = window.EM?.score?.phaseCfg?.()?.targetWork || window.EM?.core?.state?.data?.phases?.[aiSt.phaseIdx]?.targetWork || 162;
  if (source !== 'player') {
    const workChunk = +((delta * tw) / totQuota).toFixed(2);
    if (workChunk > 0) window.EM?.core?.emit?.('ai:work', { work: workChunk, machine: id, phaseIdx: aiSt.phaseIdx, taskZh: it.taskZh });
  }
  const allDone = pool.every((k) => (j.items[k]?.done || 0) >= (j.items[k]?.quota || 1));
  if (allDone && !window.EM?.score?.isDone?.()) {
    const sc = window.EM?.score?.score?.();
    if (sc && sc.phaseId === AI_PHASES[aiSt.phaseIdx]?.id && sc.work < sc.targetWork) {
      window.EM?.core?.emit?.('ai:work', { work: +(sc.targetWork - sc.work + 0.5).toFixed(2), machine: id, phaseIdx: aiSt.phaseIdx, taskZh: it.taskZh });
    }
  }
  return delta;
}

function aiStepJourney(dt) {
  if (window.EM?.score?.isDone?.()) return;
  const j = aiEnsureJourney();
  const cur = aiSnapshotMetrics();
  const last = j.last;
  const checkMetric = (id, diff, unitStep, field) => {
    if (diff >= unitStep && j.items[id]) {
      const units = Math.floor(diff / unitStep);
      last[field] += units * unitStep;
      j.items[id].cycleAcc = 0;
      const isPl = window.EM?.machines?.[id]?.getState?.()?.ctrlMode === 'PLAYER';
      if (!isPl) aiCreditJourney(id, units, 'ai-metric');
    }
  };
  checkMetric('exc', cur.excDump - last.excDump, 0.75, 'excDump');
  checkMetric('loa', cur.loaLoads - last.loaLoads, 1, 'loaLoads');
  checkMetric('drl', cur.drlPiles - last.drlPiles, 1, 'drlPiles');
  checkMetric('gar', cur.garStops - last.garStops, 1, 'garStops');
  if (cur.rolPasses - last.rolPasses >= 1) checkMetric('rol', cur.rolPasses - last.rolPasses, 1, 'rolPasses');
  else if (cur.rolComp - last.rolComp >= 8) checkMetric('rol', cur.rolComp - last.rolComp, 8, 'rolComp');
  checkMetric('crn', cur.crnBeams - last.crnBeams, 1, 'crnBeams');
  checkMetric('mix', cur.mixPoured - last.mixPoured, 2.5, 'mixPoured');
  checkMetric('dmp', cur.dmpDumped - last.dmpDumped, 6.0, 'dmpDumped');

  for (const id of getMachineIds()) {
    const it = j.items[id];
    const m = window.EM?.machines?.[id];
    const st = m?.getState?.();
    const p = m?.getRig?.()?.root?.position;
    if (!it || it.role === 'standby' || it.done >= it.quota || !p || st?.ctrlMode === 'PLAYER' || st?.coolT > 0 || st?.stage === 'GARAGE_STANDBY') continue;
    const dist = Math.hypot(it.wp[0] - p.x, it.wp[1] - p.z);
    if (dist <= 5.5) it.arrived = true;
    if (it.arrived || dist <= 6.5) {
      const rate = it.role === 'lead' ? 0.082 : 0.072;
      it.cycleAcc += dt * rate;
      if (it.cycleAcc >= 1.0) {
        it.cycleAcc -= 1.0;
        aiCreditJourney(id, 1, 'ai-cycle');
        for (let k = 0; k < 3; k++) window.EM?.phys?.spawnFX?.(p.x, p.y + 0.25, p.z, (Math.random() - 0.5) * 1.1, 0.55, (Math.random() - 0.5) * 1.1, 0.9, 1.1, 0.16, 'DIRT_DRY');
      }
    }
  }
}

export function aiGetPhaseJourney(idx) {
  const journeys = getJourneys();
  const curIdx = aiSt.phaseIdx;
  const gameDone = !!window.EM?.score?.isDone?.();
  const pi = idx !== undefined && idx !== null ? aiClamp(Math.round(Number(idx) || 0), 0, journeys.length - 1) : curIdx;
  const specMap = journeys[pi] || journeys[0];
  const live = pi === curIdx ? aiEnsureJourney() : null;
  const past = pi < curIdx || gameDone;
  let totalDone = 0;
  let totalQuota = 0;
  const ids = getMachineIds();
  const machines = ids.map((id) => {
    const sp = specMap[id];
    const lv = live?.items?.[id];
    const quota = sp?.quota || 3;
    const done = past ? quota : (lv ? Math.min(quota, +lv.done.toFixed(1)) : 0);
    const pct = Math.min(100, Math.round((100 * done) / Math.max(1, quota)));
    const status = done >= quota ? 'done' : (pi === curIdx ? 'active' : 'pending');
    totalDone += done;
    totalQuota += quota;
    const meta = getMachineMeta(id);
    return {
      id,
      nameZh: meta?.zh || id,
      role: sp?.role || 'support',
      roleZh: AI_ROLE_ZH[sp?.role] || '协同',
      taskZh: sp?.taskZh || '协同作业',
      done,
      quota,
      pct,
      status,
      wp: sp?.wp || [0, 0],
      arrived: past ? true : !!lv?.arrived
    };
  });
  const ph = AI_PHASES[pi] || AI_PHASES[0];
  return { phaseIdx: pi, phaseId: ph.id, phaseName: ph.name, totalDone: +totalDone.toFixed(1), totalQuota, pct: Math.min(100, Math.round((100 * totalDone) / Math.max(1, totalQuota))), machines };
}

export function aiGetMachineTask(id, idx) {
  return aiGetPhaseJourney(idx).machines.find((m) => m.id === id) || null;
}

/**
 * 清零 #15：序列化 / 还原各机 journey 配额
 */
export function exportJourneys() {
  const j = aiEnsureJourney();
  const items = {};
  for (const [k, it] of Object.entries(j.items || {})) {
    items[k] = { done: it.done, cycleAcc: +Number(it.cycleAcc || 0).toFixed(3), arrived: !!it.arrived };
  }
  return { idx: j.idx, items, last: { ...j.last } };
}

export function importJourneys(saved) {
  if (!saved || typeof saved !== 'object') return;
  const j = aiInitPhaseJourney(saved.idx ?? aiSt.phaseIdx, false);
  for (const [k, val] of Object.entries(saved.items || {})) {
    if (j.items[k] && val) {
      j.items[k].done = Math.min(j.items[k].quota, Number(val.done) || 0);
      j.items[k].cycleAcc = Number(val.cycleAcc) || 0;
      j.items[k].arrived = !!val.arrived;
    }
  }
  if (saved.last) j.last = { ...j.last, ...saved.last };
}

function aiPruneSpots() {
  for (const [k, s] of aiSt.spots) if (s.expiresAt <= aiSt.time) aiSt.spots.delete(k);
}

export function aiAssignIntent(kind, x, z, owner) {
  aiPruneSpots();
  const { bx, bz } = getClampBounds();
  const cx = aiClamp(Number(x) || 0, -bx, bx);
  const cz = aiClamp(Number(z) || 0, -bz, bz);
  const rx = Math.round(cx);
  const rz = Math.round(cz);
  const id = `${kind}:${rx},${rz}`;
  const prev = aiSt.spots.get(id);
  const nextOwner = owner || 'ai';
  if (!prev || prev.owner !== nextOwner) aiSt.relays++;
  aiSt.spots.set(id, { id, kind, x: +cx.toFixed(2), z: +cz.toFixed(2), owner: nextOwner, expiresAt: aiSt.time + 25 });
  if (getMachineIds().includes(nextOwner) && (kind === 'dig' || kind === 'haul' || kind === 'compact' || kind === 'clean')) {
    aiSt.orders[nextOwner] = { kind, x: +cx.toFixed(2), z: +cz.toFixed(2), expiresAt: aiSt.time + 18 };
    window.EM?.phys?.setTargetRing?.(cx, cz, true, 4.0);
    window.EM?.audio?.playSfx?.('dispatch');
  }
  return aiSt.spots.get(id);
}

export function aiGetJobs() {
  aiPruneSpots();
  return [...aiSt.spots.values()].map((s) => ({
    id: s.id, kind: s.kind, x: s.x, z: s.z, owner: s.owner, remS: +Math.max(0, s.expiresAt - aiSt.time).toFixed(1)
  }));
}

function aiRelayMachineTasks() {
  const ms = window.EM?.machines || {};
  const excM = ms.exc?.getMetrics?.();
  const loaM = ms.loa?.getMetrics?.();
  const crnS = ms.crn?.getState?.();
  const loaLoads = loaM ? (loaM.loads ?? loaM.loadsDone ?? 0) : 0;
  if (excM && (excM.m3Dumped || 0) > aiSt.lastExcDump) {
    aiSt.lastExcDump = excM.m3Dumped;
    const sp = window.EM?.workflow?.getState?.()?.spoilPoint || [-13.0, 2.5];
    aiAssignIntent('haul', sp[0], sp[1], 'loa');
  }
  if (loaLoads > aiSt.lastLoaDump) {
    aiSt.lastLoaDump = loaLoads;
    const rolZ = aiSt.phaseIdx >= 3 ? [3.0, 4.2] : [2.5, 8.5];
    aiAssignIntent('compact', rolZ[0], rolZ[1], 'rol');
  }
  if (crnS && (crnS.beamsPlaced || 0) > aiSt.lastCrnBeam) {
    aiSt.lastCrnBeam = crnS.beamsPlaced;
    aiAssignIntent('clean', 18.5, 3.5, 'gar');
  }
  for (const id of getMachineIds()) {
    const p = ms[id]?.getRig?.()?.root?.position;
    if (p && !aiSt.spots.has(`work:${id}`)) {
      aiSt.spots.set(`work:${id}`, { id: `work:${id}`, kind: id, x: +p.x.toFixed(2), z: +p.z.toFixed(2), owner: id, expiresAt: aiSt.time + 25 });
    }
  }
}

function aiUpdateWatchdogAndLod(dt) {
  const cam = window.EM?.camera?.position || { x: 18, z: 18 };
  let micro = 0;
  let macro = 0;
  for (const id of getMachineIds()) {
    const m = window.EM?.machines?.[id];
    const p = m?.getRig?.()?.root?.position;
    const st = m?.getState?.();
    if (!p) continue;
    const t = aiSt.track[id] || (aiSt.track[id] = { x: p.x, z: p.z, stuckT: 0, lastDraw: -1, sp: null, tex: null, ctx: null, lastSt: '' });
    const moved = Math.hypot(p.x - t.x, p.z - t.z);
    t.x = p.x;
    t.z = p.z;
    const activeMove = st?.ctrlMode === 'AI' && /TRAVEL|HAUL|RETURN|MOVE|PASS|SWING|EXIT/i.test(st?.stage || '');
    if (activeMove && moved < 0.03) {
      t.stuckT += dt;
      if (t.stuckT >= 6) {
        t.stuckT = 0;
        aiSt.recoveries++;
        const z = getZones()[id];
        const jWp = aiSt.journey?.items?.[id]?.wp;
        const tx = jWp ? jWp[0] : (z?.hx ?? p.x);
        const tz = jWp ? jWp[1] : (z?.hz ?? p.z);
        const path = aiFindPath(p.x, p.z, tx, tz, {
          machineId: id,
          allowWestGate: p.x < -35 || id === 'gar',
          allowEastGate: p.x > 35 || id === 'dmp' || id === 'mix'
        });
        if (path.length > 1) {
          aiSt.reloc[id] = { path, idx: 1, tx, tz };
        } else {
          aiAssignIntent('recover', tx, tz, id);
        }
      }
    } else t.stuckT = 0;
    const tier = Math.hypot(p.x - cam.x, p.z - cam.z) <= 32 ? 'micro' : 'macro';
    aiSt.lod.detail[id] = tier;
    if (tier === 'micro') micro++;
    else macro++;
  }
  aiSt.lod.micro = micro;
  aiSt.lod.macro = macro;
}

function aiDrawIntentCanvas(t, id, st) {
  const ctx = t.ctx;
  if (!ctx) return;
  ctx.clearRect(0, 0, 64, 64);
  ctx.beginPath();
  ctx.arc(32, 32, 26, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = st?.locked ? PALETTE.UI_WARN : (st?.ctrlMode === 'PLAYER' ? PALETTE.YELLOW : PALETTE.GREEN);
  ctx.stroke();
  ctx.fillStyle = PALETTE.UI_TEXT;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(getMachineMeta(id)?.verb || '工', 32, 33);
  if (t.tex) t.tex.needsUpdate = true;
}

function aiSyncSprites() {
  if (!aiSt.mounted || !aiSt.TH || typeof document === 'undefined') return;
  const vis = window.EM?.core?.state?.mode === 'Sandbox' && !window.EM?.inspect?.isOpen?.();
  for (const id of getMachineIds()) {
    const m = window.EM?.machines?.[id];
    const p = m?.getRig?.()?.root?.position;
    const st = m?.getState?.();
    const t = aiSt.track[id];
    if (!t || !t.sp || !p) continue;
    t.sp.visible = vis;
    t.sp.position.set(p.x, id === 'drl' || id === 'crn' ? 4.3 : 3.2, p.z);
    const sig = `${st?.ctrlMode || ''}:${st?.stage || ''}:${st?.locked ? 1 : 0}`;
    if (aiSt.time - t.lastDraw >= 0.5 || t.lastSt !== sig) {
      t.lastDraw = aiSt.time;
      t.lastSt = sig;
      aiDrawIntentCanvas(t, id, st);
    }
  }
}

export function aiMountSprites(THREE, scene) {
  if (aiSt.mounted || !scene || !THREE || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bucket') === '1')) return;
  aiSt.mounted = true;
  aiSt.TH = THREE;
  for (const id of getMachineIds()) {
    const t = aiSt.track[id] || (aiSt.track[id] = { x: 0, z: 0, stuckT: 0, lastDraw: -1, sp: null, tex: null, ctx: null, lastSt: '' });
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 64;
      t.ctx = cv.getContext('2d');
      t.tex = new THREE.CanvasTexture(cv);
      if (THREE.LinearFilter) t.tex.minFilter = THREE.LinearFilter;
      t.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t.tex, transparent: true }));
      t.sp.name = `AI_INTENT_${id.toUpperCase()}`;
      t.sp.scale.set(1.5, 1.5, 1);
      aiDrawIntentCanvas(t, id, window.EM?.machines?.[id]?.getState?.());
      scene.add(t.sp);
    }
  }
  aiSyncSprites();
}

export function aiGetPhase() {
  const p = AI_PHASES[aiSt.phaseIdx] || AI_PHASES[0];
  return { idx: aiSt.phaseIdx, id: p.id, name: p.name, label: p.label };
}

export function aiSetPhase(i) {
  const next = aiClamp(Math.round(Number(i) || 0), 0, AI_PHASES.length - 1);
  const changed = next !== aiSt.phaseIdx || !aiSt.journey;
  aiSt.phaseIdx = next;
  if (changed) aiInitPhaseJourney(next, true);
  return aiGetPhase();
}

export function aiGetStats() {
  aiPruneSpots();
  const j = aiGetPhaseJourney(aiSt.phaseIdx);
  const ids = getMachineIds();
  const activeMachines = ids.filter((id) => window.EM?.machines?.[id]?.getRig?.()).length;
  return {
    phase: aiGetPhase().id, phaseLabel: aiGetPhase().label, activeMachines,
    journeyDone: j.totalDone, journeyQuota: j.totalQuota, journeyPct: j.pct,
    jobs: aiSt.spots.size, relays: aiSt.relays, recoveries: aiSt.recoveries,
    micro: aiSt.lod.micro, macro: aiSt.lod.macro, sprites: aiSt.mounted ? ids.length : 0
  };
}

export function aiGetIntent(id) {
  return aiSt.intents[id] || null;
}

export function aiNotifyArrived(id) {
  const intent = aiSt.intents[id];
  if (!intent) return false;
  const j = aiEnsureJourney();
  const it = j.items[id];
  if (intent.mode === 'order') {
    const p = window.EM?.machines?.[id]?.getRig?.()?.root?.position;
    if (p) {
      for (let i = 0; i < 4; i++) {
        window.EM?.phys?.spawnFX?.(p.x, p.y + 0.25, p.z, (Math.random() - 0.5) * 1.4, 0.7, (Math.random() - 0.5) * 1.4, 1.0, 1.3, 0.2, 'DIRT_DRY');
      }
    }
    delete aiSt.orders[id];
    aiSt.intents[id] = null;
    return true;
  }
  if (intent.mode === 'garage') {
    const rel = aiSt.reloc[id];
    if (rel && rel.path && rel.idx < rel.path.length - 1) {
      rel.idx++;
      const wp = rel.path[rel.idx];
      const bay = getGarageSlot(id);
      aiSt.intents[id] = { tx: wp.x, tz: wp.z, mode: 'garage', arrivalR: 1.35, yaw: bay?.yaw, requiresRetract: true };
      return true;
    }
    delete aiSt.reloc[id];
    return true;
  }
  if (intent.mode === 'parade') {
    const rel = aiSt.reloc[id];
    if (rel && rel.path && rel.idx < rel.path.length - 1) {
      rel.idx++;
      const wp = rel.path[rel.idx];
      const slot = getParadeSlot(id);
      aiSt.intents[id] = { tx: wp.x, tz: wp.z, mode: 'parade', arrivalR: 1.25, yaw: slot?.yaw, requiresRetract: true };
      return true;
    }
    if (it) it.arrived = true;
    delete aiSt.reloc[id];
    return true;
  }
  if (intent.mode === 'reloc') {
    const rel = aiSt.reloc[id];
    if (rel && rel.path && rel.idx < rel.path.length - 1) {
      rel.idx++;
      const wp = rel.path[rel.idx];
      const m = window.EM?.machines?.[id];
      const immobile = !!(m?.isImmobileDuringWork?.() ?? m?.getState?.()?.immobileDuringWork);
      aiSt.intents[id] = { tx: wp.x, tz: wp.z, mode: 'reloc', arrivalR: 1.25, requiresRetract: immobile };
      return true;
    }
    if (it) it.arrived = true;
    delete aiSt.reloc[id];
    aiSt.intents[id] = null;
    return true;
  }
  aiSt.intents[id] = null;
  return true;
}

function aiUpdateIntents() {
  const j = aiEnsureJourney();
  const { bx, bz } = getClampBounds();
  const zones = getZones();
  const isParade = aiSt.phaseIdx >= 7 || !!window.EM?.score?.isDone?.();
  for (const id of getMachineIds()) {
    const m = window.EM?.machines?.[id];
    const st = m?.getState?.();
    const rig = m?.getRig?.();
    const p = rig?.root?.position;
    if (!p || st?.ctrlMode !== 'AI' || window.EM?.phys?.getHealthState?.(id)?.stopped) {
      aiSt.intents[id] = null;
      continue;
    }
    const immobile = !!(m?.isImmobileDuringWork?.() ?? st?.immobileDuringWork);
    if (isParade) {
      const slot = getParadeSlot(id);
      if (slot) {
        const dist = Math.hypot(slot.x - p.x, slot.z - p.z);
        if (dist > 1.25) {
          if (!aiSt.reloc[id] || aiSt.reloc[id].tx !== slot.x || aiSt.reloc[id].tz !== slot.z) {
            const path = aiFindPath(p.x, p.z, slot.x, slot.z);
            aiSt.reloc[id] = { path, idx: path.length > 1 ? 1 : 0, tx: slot.x, tz: slot.z };
          }
          const rel = aiSt.reloc[id];
          const wp = rel.path[Math.min(rel.idx, rel.path.length - 1)] || { x: slot.x, z: slot.z };
          if (Math.hypot(wp.x - p.x, wp.z - p.z) <= 1.25 && rel.idx < rel.path.length - 1) {
            rel.idx++;
          }
          const curWp = rel.path[Math.min(rel.idx, rel.path.length - 1)] || { x: slot.x, z: slot.z };
          aiSt.intents[id] = { tx: curWp.x, tz: curWp.z, mode: 'parade', arrivalR: 1.1, yaw: slot.yaw, requiresRetract: immobile };
        } else {
          aiSt.intents[id] = { tx: slot.x, tz: slot.z, mode: 'parade', arrivalR: 1.35, yaw: slot.yaw, requiresRetract: immobile };
        }
        continue;
      }
    }
    const ord = aiSt.orders[id];
    if (ord) {
      if (ord.expiresAt <= aiSt.time) {
        delete aiSt.orders[id];
      } else {
        const d = Math.hypot(ord.x - p.x, ord.z - p.z);
        if (d <= 1.2) {
          for (let i = 0; i < 4; i++) {
            window.EM?.phys?.spawnFX?.(p.x, p.y + 0.25, p.z, (Math.random() - 0.5) * 1.4, 0.7, (Math.random() - 0.5) * 1.4, 1.0, 1.3, 0.2, 'DIRT_DRY');
          }
          delete aiSt.orders[id];
          aiSt.intents[id] = null;
        } else {
          aiSt.intents[id] = { tx: ord.x, tz: ord.z, mode: 'order', arrivalR: 1.2, requiresRetract: immobile };
        }
        continue;
      }
    }
    const it = j.items[id];
    const needGarage = !!(it && (it.role === 'standby' || it.done >= it.quota));
    if (needGarage) {
      const bay = getGarageSlot(id);
      if (bay) {
        const dist = Math.hypot(bay.x - p.x, bay.z - p.z);
        if (dist > 1.6) {
          if (!aiSt.reloc[id] || aiSt.reloc[id].tx !== bay.x || aiSt.reloc[id].tz !== bay.z) {
            const path = aiFindPath(p.x, p.z, bay.x, bay.z, { machineId: id });
            aiSt.reloc[id] = { path, idx: path.length > 1 ? 1 : 0, tx: bay.x, tz: bay.z };
          }
          const relG = aiSt.reloc[id];
          const wp = relG.path[Math.min(relG.idx, relG.path.length - 1)] || { x: bay.x, z: bay.z };
          if (Math.hypot(wp.x - p.x, wp.z - p.z) <= 1.35 && relG.idx < relG.path.length - 1) {
            relG.idx++;
          }
          const curWp = relG.path[Math.min(relG.idx, relG.path.length - 1)] || { x: bay.x, z: bay.z };
          aiSt.intents[id] = { tx: curWp.x, tz: curWp.z, mode: 'garage', arrivalR: 1.25, yaw: bay.yaw, requiresRetract: immobile };
        } else {
          aiSt.intents[id] = { tx: bay.x, tz: bay.z, mode: 'garage', arrivalR: 1.45, yaw: bay.yaw, requiresRetract: immobile };
        }
        continue;
      }
    }
    const rel = aiSt.reloc[id];
    if (rel && rel.path && rel.path.length) {
      const wp = rel.path[Math.min(rel.idx, rel.path.length - 1)];
      const d = Math.hypot(wp.x - p.x, wp.z - p.z);
      if (d <= 1.25) {
        if (rel.idx < rel.path.length - 1) {
          rel.idx++;
          const nwp = rel.path[rel.idx];
          aiSt.intents[id] = { tx: nwp.x, tz: nwp.z, mode: 'reloc', arrivalR: 1.25, requiresRetract: immobile };
        } else {
          if (it) it.arrived = true;
          delete aiSt.reloc[id];
          aiSt.intents[id] = null;
        }
      } else {
        aiSt.intents[id] = { tx: wp.x, tz: wp.z, mode: 'reloc', arrivalR: 1.25, requiresRetract: immobile };
      }
      continue;
    }
    if (immobile || m?.isOnShuttle?.()) {
      aiSt.intents[id] = null;
      continue;
    }
    const wx = it?.wp?.[0] ?? zones[id]?.hx ?? 0;
    const wz = it?.wp?.[1] ?? zones[id]?.hz ?? 0;
    const tx = aiClamp(p.x, Math.max(-bx, wx - 5.2), Math.min(bx, wx + 5.2));
    const tz = aiClamp(p.z, Math.max(-bz, wz - 5.2), Math.min(bz, wz + 5.2));
    if (Math.hypot(p.x - tx, p.z - tz) > 1.4) {
      if (Math.hypot(p.x - tx, p.z - tz) > 8.0 || aiIsCellBlocked(Math.round(tx), Math.round(tz), { machineId: id })) {
        const path = aiFindPath(p.x, p.z, wx, wz, { machineId: id });
        aiSt.reloc[id] = { path, idx: path.length > 1 ? 1 : 0, tx: wx, tz: wz };
        const nwp = path[Math.min(1, path.length - 1)] || { x: wx, z: wz };
        aiSt.intents[id] = { tx: nwp.x, tz: nwp.z, mode: 'reloc', arrivalR: 1.25, requiresRetract: immobile };
      } else {
        aiSt.intents[id] = { tx: +tx.toFixed(2), tz: +tz.toFixed(2), mode: 'zone', arrivalR: 1.3, requiresRetract: false };
      }
    } else {
      aiSt.intents[id] = null;
    }
  }
}

export function aiStep(dt) {
  const d = Math.min(0.1, Math.max(0, dt || 0));
  aiSt.time += d;
  window.EM?.workflow?.step?.(d);
  aiStepJourney(d);
  aiUpdateIntents(d);
  aiRelayMachineTasks();
  aiUpdateWatchdogAndLod(d);
  aiSyncSprites();
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.aiState = JSON.stringify(aiGetStats());
}

export function initAiEvents() {
  aiInitPhaseJourney(0, false);
  window.EM?.core?.on?.('phase:done', (ev) => aiSetPhase(ev?.to ?? (aiSt.phaseIdx + 1)));
  window.EM?.core?.on?.('player:process', (ev) => {
    if (ev?.machine && getMachineIds().includes(ev.machine)) aiCreditJourney(ev.machine, 1.5, 'player');
  });
}

export function snapToParadeFormation() {
  const bodies = window.EM?.phys?.getBody?.() || {};
  for (const id of getMachineIds()) {
    const m = window.EM?.machines?.[id];
    const rig = m?.getRig?.();
    const slot = getParadeSlot(id);
    if (!rig?.root || !slot) continue;
    m?.setSpeed?.(0);
    if (bodies[id]) {
      bodies[id].vx = 0;
      bodies[id].vz = 0;
      bodies[id].vyaw = 0;
    }
    rig.root.position.x = slot.x;
    rig.root.position.z = slot.z;
    rig.root.rotation.y = slot.yaw;
    rig.root.position.y = window.EM?.world?.sampleHeight ? window.EM.world.sampleHeight(slot.x, slot.z) : rig.root.position.y;
    if (aiSt.journey?.items?.[id]) aiSt.journey.items[id].arrived = true;
    delete aiSt.reloc[id];
    aiSt.intents[id] = { tx: slot.x, tz: slot.z, mode: 'parade', arrivalR: 1.5, yaw: slot.yaw, requiresRetract: false };
  }
  return true;
}

export function snapStandbyToGarage() {
  const j = aiEnsureJourney();
  const bodies = window.EM?.phys?.getBody?.() || {};
  for (const id of getMachineIds()) {
    const it = j.items?.[id];
    if (!it || it.role !== 'standby') continue;
    const m = window.EM?.machines?.[id];
    const rig = m?.getRig?.();
    const bay = getGarageSlot(id);
    if (!rig?.root || !bay || m?.getState?.()?.ctrlMode === 'PLAYER') continue;
    m?.setSpeed?.(0);
    if (bodies[id]) {
      bodies[id].vx = 0;
      bodies[id].vz = 0;
      bodies[id].vyaw = 0;
    }
    rig.root.position.x = bay.x;
    rig.root.position.z = bay.z;
    rig.root.rotation.y = bay.yaw;
    rig.root.position.y = window.EM?.world?.sampleHeight ? window.EM.world.sampleHeight(bay.x, bay.z) : rig.root.position.y;
    delete aiSt.reloc[id];
    aiSt.intents[id] = { tx: bay.x, tz: bay.z, mode: 'garage', arrivalR: 1.45, yaw: bay.yaw, requiresRetract: false };
    m?.update?.(0.016, {});
  }
  return true;
}

export function getNextWorkMachine(excludeId) {
  const j = aiGetPhaseJourney(aiSt.phaseIdx);
  const rank = { lead: 0, support: 1, standby: 2 };
  const pending = (j?.machines || [])
    .filter((m) => m.id !== excludeId && m.done < m.quota)
    .sort((a, b) => (rank[a.role] ?? 9) - (rank[b.role] ?? 9));
  if (pending.length) return pending[0].id;
  const lead = window.EM?.score?.phaseCfg?.()?.lead || 'exc';
  return lead !== excludeId ? lead : 'loa';
}

export const aiApi = {
  step: aiStep,
  getJobs: aiGetJobs,
  assignIntent: aiAssignIntent,
  getIntent: aiGetIntent,
  notifyArrived: aiNotifyArrived,
  steerSafe: computeSafeDrive,
  getParadeSlots: () => PARADE_SLOTS,
  getGarageSlots: () => GARAGE_SLOTS,
  isParadeAligned,
  snapToParadeFormation,
  snapStandbyToGarage,
  getNextWorkMachine,
  isCellBlocked: aiIsCellBlocked,
  findPath: aiFindPath,
  getPhase: aiGetPhase,
  setPhase: aiSetPhase,
  getZones: () => getZones(),
  getStats: aiGetStats,
  getPhaseJourney: aiGetPhaseJourney,
  getMachineTask: aiGetMachineTask,
  getAllJourneys: () => getJourneys(),
  exportJourneys,
  importJourneys,
  creditJourney: aiCreditJourney,
  mountSprites: aiMountSprites
};
