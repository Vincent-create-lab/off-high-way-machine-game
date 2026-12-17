export const SITE_HUBS = {
  PIT_SPOIL_WEST: { x: -13.0, z: 2.5, label: '主体基坑土方堆放点' },
  PIT_SPOIL_EAST: { x: 16.0, z: 2.5, label: '东侧基坑土方点' },
  SPOIL_LOAD_BAY: { x: -14.5, z: 13.5, label: '土方装车泊位' },
  SAND_INTAKE: { x: -10.5, z: 23.0, label: '原材料·砂石料场' },
  CONCRETE_BAY: { x: 20.5, z: -31.0, label: '原材料·商砼搅拌站' },
  STEEL_BAY: { x: -20.5, z: -15.5, label: '原材料·钢构钢筋区' },
  BLD_SAND_PAD: { x: 3.0, z: 4.2, label: '超市主体垫层料区' },
  BLD_DEBRIS_WEST: { x: -20.0, z: -3.5, label: '主体西侧建渣点' },
  BLD_DEBRIS_EAST: { x: 18.5, z: 3.5, label: '主体东侧废料点' },
  WASTE_TRANSFER: { x: -25.5, z: 15.5, label: '场内废料中转区' },
  WASH_BAY: { x: -30.5, z: 7.0, label: '出场洗车槽' },
  WEST_GATE: { x: -37.5, z: 7.0, label: '西大门道闸' },
  CITY_ROAD_TURN: { x: -43.5, z: 5.5, label: '城西环路' },
  CITY_WASTE_STATION: { x: -53.5, z: 1.5, label: '城市边缘垃圾转运站' },
  EAST_GATE: { x: 37.5, z: 4.5, label: '东材料道闸' },
  CITY_SUPPLY_DEPOT: { x: 53.5, z: 1.5, label: '城市建材与商砼补给站' }
};

const CHAIN_SUMMARIES = [
  '挖机开挖主体基坑 → 装载机装运沙车 → 运沙车倾倒废料区 → 垃圾车洗车出城送垃圾站 · 压路机平整便道',
  '挖机深挖主体基坑 → 装载机装运沙车 → 运沙车倾倒废料区 → 垃圾车洗车出城送垃圾站 · 压路机维护便道',
  '钻机绕主体移位成孔 → 搅拌站商砼车浇筑桩基 → 挖机/装载机/运沙车/垃圾车接力清运泥渣出城',
  '砂石料场运沙至主体垫层 → 压路机分层压实 → 搅拌站商砼车往返浇筑基础筏板 · 垃圾车清运余料',
  '钢构原材料区 → 起重机绕主体多工位吊装钢柱屋架 → 垃圾车清运包装废料出城 · 压路机垫道压实',
  '钢构原材料区 → 起重机多点吊装屋面幕墙 → 搅拌车浇筑东月台 → 垃圾车压缩废料送城外垃圾站',
  '砂石料场供料 → 压路机终压门前广场 → 搅拌车路缘硬化 → 垃圾车全场地清扫出城送垃圾站',
  '超市落成开业 · 全机队协同列队检阅'
];

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function createInitialState() {
  return {
    pitSpoil: 6.0,
    spoilPoint: [SITE_HUBS.PIT_SPOIL_WEST.x, SITE_HUBS.PIT_SPOIL_WEST.z],
    dmpPendingLoad: 0,
    dmpAtBay: false,
    dmpPos: [SITE_HUBS.SPOIL_LOAD_BAY.x, SITE_HUBS.SPOIL_LOAD_BAY.z],
    wastePile: 5.0,
    bldDebris: 3.0,
    cityDisposed: 0,
    citySupplied: 0,
    sandDelivered: 0,
    sandPad: 2.0,
    roadWear: 0,
    pilesDrilled: 0,
    lastPilePos: [18.5, -4.6],
    drilledPiles: [],
    concretePoured: 0,
    concretePours: [],
    beamsInstalled: 0,
    installedBeams: [],
    pitDigProgress: 0,
    relayLog: [],
    relayCount: 0,
    time: 0
  };
}

let wfSt = createInitialState();

function pushRelay(msg, kind = 'relay', data = {}) {
  wfSt.relayCount++;
  if (msg) {
    wfSt.relayLog.unshift({ t: +wfSt.time.toFixed(1), msg, kind });
    if (wfSt.relayLog.length > 6) wfSt.relayLog.length = 6;
  }
  window.EM?.core?.emit?.('workflow:relay', { msg, kind, ...data, relayCount: wfSt.relayCount });
}

export function produceSpoil(vol, x, z) {
  const v = Math.max(0, Number(vol) || 0);
  if (v <= 0) return wfSt.pitSpoil;
  const prev = wfSt.pitSpoil;
  wfSt.pitSpoil = clamp(+(wfSt.pitSpoil + v).toFixed(2), 0, 36);
  if (Number.isFinite(x) && Number.isFinite(z)) {
    const sx = clamp(x, -15.5, 18.0);
    const sz = clamp(z, 0.5, 5.0);
    wfSt.spoilPoint = [+sx.toFixed(2), +sz.toFixed(2)];
  }
  const nextProg = clamp(wfSt.pitDigProgress + v * 0.018, 0, 1);
  if (nextProg > wfSt.pitDigProgress) {
    wfSt.pitDigProgress = +nextProg.toFixed(4);
    const phaseIdx = window.EM?.ai?.getPhase?.()?.idx ?? 0;
    if (phaseIdx <= 1) {
      window.EM?.world?.carvePitProgress?.(Math.max(0.18, wfSt.pitDigProgress));
    }
  }
  if (Math.floor(prev / 2) < Math.floor(wfSt.pitSpoil / 2)) {
    pushRelay('挖机挖出基坑土 → 装载机准备装车', 'spoil', { vol: v });
  } else {
    wfSt.relayCount++;
  }
  return wfSt.pitSpoil;
}

export function consumeSpoil(vol) {
  const req = Math.max(0, Number(vol) || 0);
  if (req <= 0) return 0;
  wfSt.pitSpoil = clamp(+(wfSt.pitSpoil - req).toFixed(2), 0, 36);
  return req;
}

export function registerDumpTruckAtBay(atBay, x, z) {
  wfSt.dmpAtBay = !!atBay;
  if (Number.isFinite(x) && Number.isFinite(z)) {
    wfSt.dmpPos = [+x.toFixed(2), +z.toFixed(2)];
  }
  return wfSt.dmpAtBay;
}

export function loadDumpTruck(vol) {
  const v = Math.max(0, Number(vol) || 0);
  if (v <= 0) return 0;
  const dmp = window.EM?.machines?.dmp;
  const dmpRoot = dmp?.getRig?.()?.root?.position;
  const bay = SITE_HUBS.SPOIL_LOAD_BAY;
  const nearBay = dmpRoot && Math.hypot(dmpRoot.x - bay.x, dmpRoot.z - bay.z) <= 8.5;
  let loadedDirect = 0;
  if (nearBay && typeof dmp?.receiveLoad === 'function') {
    loadedDirect = dmp.receiveLoad(v);
  }
  const rem = Math.max(0, v - loadedDirect);
  if (rem > 0) {
    wfSt.dmpPendingLoad = clamp(+(wfSt.dmpPendingLoad + rem).toFixed(2), 0, 24);
  }
  wfSt.roadWear = clamp(+(wfSt.roadWear + 3).toFixed(1), 0, 100);
  pushRelay('装载机把基坑土装入运沙车', 'load', { vol: v, direct: loadedDirect });
  return v;
}

export function claimDumpBuffer(maxVol) {
  const cap = Math.max(0, Number(maxVol) || 0);
  if (cap <= 0 || wfSt.dmpPendingLoad <= 0) return 0;
  const take = Math.min(cap, wfSt.dmpPendingLoad);
  wfSt.dmpPendingLoad = +(wfSt.dmpPendingLoad - take).toFixed(2);
  return take;
}

export function addWaste(vol, source = 'dmp', x, z) {
  const v = Math.max(0, Number(vol) || 0);
  if (v <= 0) return wfSt.wastePile;
  if (source === 'dmp') {
    wfSt.wastePile = clamp(+(wfSt.wastePile + v).toFixed(2), 0, 40);
    wfSt.roadWear = clamp(+(wfSt.roadWear + 4).toFixed(1), 0, 100);
    pushRelay('运沙车将土渣卸至废料区 → 等待垃圾车清运', 'waste', { source, vol: v });
  } else {
    wfSt.bldDebris = clamp(+(wfSt.bldDebris + v).toFixed(2), 0, 24);
    wfSt.wastePile = clamp(+(wfSt.wastePile + v * 0.75).toFixed(2), 0, 40);
    pushRelay('主体施工产生建筑废料 → 垃圾车前往清运', 'debris', { source, vol: v, x, z });
  }
  return wfSt.wastePile;
}

export function consumeDebris(vol) {
  const req = Math.max(0, Number(vol) || 0);
  const taken = Math.min(req, wfSt.bldDebris);
  wfSt.bldDebris = clamp(+(wfSt.bldDebris - req).toFixed(2), 0, 24);
  return taken > 0 ? taken : req;
}

export function consumeWaste(vol) {
  const req = Math.max(0, Number(vol) || 0);
  const taken = Math.min(req, wfSt.wastePile);
  wfSt.wastePile = clamp(+(wfSt.wastePile - req).toFixed(2), 0, 40);
  return taken > 0 ? taken : req;
}

export function recordCityDisposal(massT) {
  const m = Math.max(0.5, Number(massT) || 4.0);
  wfSt.cityDisposed = +(wfSt.cityDisposed + m).toFixed(2);
  pushRelay('垃圾车洗车出城，已在城市边缘垃圾转运站完成倾倒', 'city', { massT: m });
  window.EM?.ai?.creditJourney?.('gar', 1.5, 'city-station');
  return wfSt.cityDisposed;
}

export function recordCitySupply(kind = 'sand', vol = 6.0) {
  const v = Math.max(0.5, Number(vol) || 6.0);
  wfSt.citySupplied = +(wfSt.citySupplied + v).toFixed(2);
  const isConcrete = kind === 'concrete' || kind === 'mix';
  const msg = isConcrete
    ? '商砼搅拌车经东材料门抵达城市补给站完成商砼补料'
    : '运沙车经东材料门抵达城市建材补给站装满砂石骨料';
  pushRelay(msg, 'supply', { kind, vol: v });
  window.EM?.ai?.creditJourney?.(isConcrete ? 'mix' : 'dmp', 1.5, 'city-supply');
  return wfSt.citySupplied;
}

export function deliverSand(vol, x, z) {
  const v = Math.max(0, Number(vol) || 0);
  if (v <= 0) return wfSt.sandDelivered;
  wfSt.sandDelivered = +(wfSt.sandDelivered + v).toFixed(2);
  wfSt.sandPad = clamp(+(wfSt.sandPad + v * 0.65).toFixed(2), 0, 30);
  wfSt.roadWear = clamp(+(wfSt.roadWear + 5).toFixed(1), 0, 100);
  pushRelay('砂石料场原材料已运抵超市主体垫层区 → 压路机待命碾压', 'sand', { vol: v, x, z });
  return wfSt.sandDelivered;
}

export function recordCompaction(x, z, avgComp = 0) {
  wfSt.roadWear = clamp(+(wfSt.roadWear - 6.5).toFixed(1), 0, 100);
  wfSt.sandPad = clamp(+(wfSt.sandPad - 0.35).toFixed(2), 0, 30);
  wfSt.relayCount++;
  if (wfSt.roadWear <= 10 && wfSt.relayCount % 4 === 0) {
    pushRelay('压路机已完成施工便道/垫层平整压实', 'compact', { x, z, avgComp });
  }
  return wfSt.roadWear;
}

export function recordPileDrilled(x, z) {
  const px = +(Number(x) || 19.5).toFixed(2);
  const pz = +(Number(z) || -2.5).toFixed(2);
  wfSt.pilesDrilled++;
  wfSt.lastPilePos = [px, pz];
  const exists = wfSt.drilledPiles.some((p) => Math.hypot(p.x - px, p.z - pz) < 1.5);
  if (!exists && wfSt.drilledPiles.length < 16) {
    wfSt.drilledPiles.push({ x: px, z: pz });
  }
  wfSt.pitSpoil = clamp(+(wfSt.pitSpoil + 1.2).toFixed(2), 0, 36);
  wfSt.bldDebris = clamp(+(wfSt.bldDebris + 0.8).toFixed(2), 0, 24);
  pushRelay(`钻机完成主体桩孔 (${px}, ${pz}) → 商砼搅拌车准备浇筑`, 'pile', { x: px, z: pz });
  return wfSt.pilesDrilled;
}

export function recordConcretePoured(vol, x, z) {
  const v = Math.max(0, Number(vol) || 0);
  const px = +(Number(x) || 19.5).toFixed(2);
  const pz = +(Number(z) || -2.5).toFixed(2);
  wfSt.concretePoured = +(wfSt.concretePoured + v).toFixed(2);
  const exists = wfSt.concretePours.some((p) => Math.hypot(p.x - px, p.z - pz) < 1.6);
  if (!exists && wfSt.concretePours.length < 16) {
    wfSt.concretePours.push({ x: px, z: pz });
  }
  wfSt.roadWear = clamp(+(wfSt.roadWear + 2).toFixed(1), 0, 100);
  pushRelay('商砼搅拌车从搅拌站运料抵达主体完成浇筑', 'concrete', { vol: v, x: px, z: pz });
  return wfSt.concretePoured;
}

export function recordBeamInstalled(padName, x, z) {
  const px = +(Number(x) || 26.8).toFixed(2);
  const pz = +(Number(z) || -2.2).toFixed(2);
  wfSt.beamsInstalled++;
  const exists = wfSt.installedBeams.some((p) => Math.hypot(p.x - px, p.z - pz) < 1.6);
  if (!exists && wfSt.installedBeams.length < 16) {
    wfSt.installedBeams.push({ x: px, z: pz });
  }
  wfSt.bldDebris = clamp(+(wfSt.bldDebris + 1.6).toFixed(2), 0, 24);
  wfSt.wastePile = clamp(+(wfSt.wastePile + 1.2).toFixed(2), 0, 40);
  pushRelay(`起重机完成${padName || '主体钢构'}吊装 → 产生包装废料待垃圾车清运`, 'beam', { padName, x: px, z: pz });
  return wfSt.beamsInstalled;
}

export function getPhaseChainSummary(phaseIdx = 0) {
  const idx = clamp(Math.round(Number(phaseIdx) || 0), 0, CHAIN_SUMMARIES.length - 1);
  return CHAIN_SUMMARIES[idx];
}

export function getState() {
  return {
    ...wfSt,
    spoilPoint: wfSt.spoilPoint.slice(),
    dmpPos: wfSt.dmpPos.slice(),
    lastPilePos: wfSt.lastPilePos.slice(),
    drilledPiles: wfSt.drilledPiles.map((p) => ({ ...p })),
    concretePours: wfSt.concretePours.map((p) => ({ ...p })),
    installedBeams: wfSt.installedBeams.map((p) => ({ ...p })),
    relayLog: wfSt.relayLog.map((r) => ({ ...r }))
  };
}

export function getStats() {
  return {
    pitSpoil: +wfSt.pitSpoil.toFixed(1),
    dmpPendingLoad: +wfSt.dmpPendingLoad.toFixed(1),
    wastePile: +wfSt.wastePile.toFixed(1),
    bldDebris: +wfSt.bldDebris.toFixed(1),
    cityDisposed: +wfSt.cityDisposed.toFixed(1),
    citySupplied: +wfSt.citySupplied.toFixed(1),
    sandDelivered: +wfSt.sandDelivered.toFixed(1),
    sandPad: +wfSt.sandPad.toFixed(1),
    roadWear: +wfSt.roadWear.toFixed(1),
    pilesDrilled: wfSt.pilesDrilled,
    concretePoured: +wfSt.concretePoured.toFixed(1),
    beamsInstalled: wfSt.beamsInstalled,
    pitDigProgress: +wfSt.pitDigProgress.toFixed(2),
    relayCount: wfSt.relayCount
  };
}

export function reset() {
  wfSt = createInitialState();
  return getStats();
}

export function step(dt) {
  wfSt.time += Math.min(0.1, Math.max(0, Number(dt) || 0));
}

export const workflowApi = {
  SITE_HUBS,
  produceSpoil,
  consumeSpoil,
  registerDumpTruckAtBay,
  loadDumpTruck,
  claimDumpBuffer,
  addWaste,
  consumeDebris,
  consumeWaste,
  recordCityDisposal,
  recordCitySupply,
  deliverSand,
  recordCompaction,
  recordPileDrilled,
  recordConcretePoured,
  recordBeamInstalled,
  getPhaseChainSummary,
  getState,
  getStats,
  reset,
  step
};
