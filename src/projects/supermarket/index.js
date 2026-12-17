import { registerProject } from '../../registries/projectRegistry.js';
import { GAME_DATA } from '../../ui/data.js';

export const SUPERMARKET_OBSTACLES = [
  { id: 'hall', cx: 3.0, cz: -17.0, hx: 19.2, hz: 11.2, kind: 'building' },
  { id: 'canopy', cx: 3.0, cz: -3.6, hx: 10.2, hz: 2.5, kind: 'building' },
  { id: 'dock', cx: 26.0, cz: -17.0, hx: 4.3, hz: 7.3, kind: 'building' },
  { id: 'office', cx: -27.15, cz: -24.15, hx: 4.45, hz: 2.35, kind: 'facility' },
  { id: 'rebar', cx: -27.5, cz: -15.5, hx: 3.0, hz: 2.1, kind: 'facility' },
  { id: 'plant', cx: 28.0, cz: -31.8, hx: 4.3, hz: 3.0, kind: 'facility' },
  { id: 'crane', cx: 34.0, cz: -24.0, hx: 2.1, hz: 2.1, kind: 'facility' },
  { id: 'tower', cx: -27.0, cz: -7.5, hx: 1.0, hz: 1.0, kind: 'facility' },
  { id: 'wash', cx: -30.5, cz: 7.0, hx: 2.1, hz: 1.7, kind: 'facility' },
  { id: 'flagpole', cx: -35.0, cz: 0.8, hx: 0.8, hz: 0.8, kind: 'facility' },
  { id: 'gate_post_n', cx: -37.8, cz: 3.8, hx: 0.5, hz: 0.5, kind: 'facility' },
  { id: 'gate_post_s', cx: -37.8, cz: 10.2, hx: 0.5, hz: 0.5, kind: 'facility' },
  { id: 'gate_east_post_n', cx: 37.8, cz: 1.3, hx: 0.5, hz: 0.5, kind: 'facility' },
  { id: 'gate_east_post_s', cx: 37.8, cz: 7.7, hx: 0.5, hz: 0.5, kind: 'facility' },
  { id: 'yard', cx: -24.0, cz: 26.0, hx: 4.2, hz: 3.2, kind: 'facility' },
  { id: 'sand_yard', cx: -10.5, cz: 28.5, hx: 4.6, hz: 2.6, kind: 'facility' },
  { id: 'park', cx: 29.0, cz: 26.5, hx: 3.8, hz: 3.7, kind: 'facility' },
  { id: 'fence_n', cx: 0, cz: -36.6, hx: 39.5, hz: 0.9, kind: 'fence' },
  { id: 'fence_s', cx: 0, cz: 36.6, hx: 39.5, hz: 0.9, kind: 'fence' },
  { id: 'fence_e_n', cx: 38.6, cz: -17.3, hx: 0.9, hz: 18.7, kind: 'fence' },
  { id: 'fence_e_s', cx: 38.6, cz: 21.8, hx: 0.9, hz: 14.2, kind: 'fence' },
  { id: 'fence_w_n', cx: -38.6, cz: -16.1, hx: 0.9, hz: 19.9, kind: 'fence' },
  { id: 'fence_w_s', cx: -38.6, cz: 23.1, hx: 0.9, hz: 12.9, kind: 'fence' }
];

export const SUPERMARKET_STATICS = SUPERMARKET_OBSTACLES.map((o) => [o.cx, o.cz, o.hx, o.hz]);

export const ROAD_LEGAL_MACHINES = new Set(['gar', 'dmp', 'mix', 'crn']);

export function getDynamicStatics(propsStats) {
  const fac = propsStats?.facilities;
  const out = [];
  if (!fac?.gate) out.push([-37.1, 7.0, 0.55, 2.0]);
  if (!fac || ('gateEast' in fac && !fac.gateEast)) out.push([37.1, 4.5, 0.55, 2.0]);
  return out;
}

export function getInteriorStatics(propsStats) {
  const base = SUPERMARKET_OBSTACLES.filter((o) => o.kind !== 'fence').map((o) => [o.cx, o.cz, o.hx, o.hz]);
  return base.concat(getDynamicStatics(propsStats));
}

export function getMachineStatics(id, propsStats, phaseIdx) {
  const pi = Number.isFinite(phaseIdx)
    ? phaseIdx
    : (typeof window !== 'undefined' ? (window.EM?.ai?.getPhase?.()?.idx ?? 0) : 0);
  const out = [];
  for (const o of SUPERMARKET_OBSTACLES) {
    if (o.kind === 'fence') continue;
    if (o.id === 'wash') continue;
    if (o.id === 'canopy') {
      if (pi < 4) continue;
      out.push([3.0, -2.45, 9.2, 0.75]);
      continue;
    }
    if (o.id === 'dock') {
      if (pi < 3) continue;
      out.push([26.0, -17.0, 4.1, 6.8]);
      continue;
    }
    if (o.id === 'hall') {
      out.push(pi <= 2 ? [3.0, -17.0, 18.4, 10.4] : [3.0, -17.0, 19.0, 11.0]);
      continue;
    }
    if (o.id === 'tower' || o.id === 'flagpole' || o.id === 'park') continue;
    if (o.id === 'sand_yard') {
      out.push([-10.5, 29.4, 4.3, 1.5]);
      continue;
    }
    if (o.id === 'rebar') {
      out.push([-27.5, -15.5, 2.5, 1.6]);
      continue;
    }
    if (o.id === 'yard') {
      out.push([-24.0, 26.2, 3.6, 2.5]);
      continue;
    }
    out.push([o.cx, o.cz, o.hx, o.hz]);
  }
  return out.concat(getDynamicStatics(propsStats));
}

export function isInWestGateCorridor(x, z) {
  if (x <= -32.5 && x >= -40.5 && z >= 4.4 && z <= 9.6) return true;
  if (x < -36.0 && x >= -60.5 && z >= -5.5 && z <= 13.5) return true;
  return false;
}

const OFFSITE_RECTS = [
  [-35.5, 35.5, -33.5, 33.5],
  [-40.5, -34.5, 4.4, 9.6],
  [34.5, 40.5, 1.9, 7.1],
  [-47.6, 47.6, -47.6, -39.2],
  [-47.6, 47.6, 39.2, 47.6],
  [-47.6, -39.2, -47.6, 47.6],
  [39.2, 47.6, -47.6, 47.6],
  [-59.5, -45.5, -4.8, 11.8],
  [45.5, 59.5, -4.8, 11.8]
];

export function isInOffSiteRoadNetwork(x, z) {
  if (Math.abs(x) <= 35.5 && Math.abs(z) <= 33.5) return true;
  if (x >= -40.5 && x <= -32.5 && z >= 4.4 && z <= 9.6) return true;
  if (x >= 32.5 && x <= 40.5 && z >= 1.9 && z <= 7.1) return true;
  if (Math.abs(x) <= 47.6 && Math.abs(z) <= 47.6 && (Math.abs(x) >= 39.2 || Math.abs(z) >= 39.2)) return true;
  if (x >= -59.5 && x <= -45.5 && z >= -4.8 && z <= 11.8) return true;
  if (x >= 45.5 && x <= 59.5 && z >= -4.8 && z <= 11.8) return true;
  return false;
}

export function clampToOffSiteCorridor(pos) {
  if (!pos) return pos;
  const x = pos.x;
  const z = pos.z;
  for (const [x0, x1, z0, z1] of OFFSITE_RECTS) {
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return pos;
  }
  let bestX = x;
  let bestZ = z;
  let bestD2 = Infinity;
  for (const [x0, x1, z0, z1] of OFFSITE_RECTS) {
    const cx = x < x0 ? x0 : (x > x1 ? x1 : x);
    const cz = z < z0 ? z0 : (z > z1 ? z1 : z);
    const dx = x - cx;
    const dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestX = cx;
      bestZ = cz;
    }
  }
  pos.x = bestX;
  pos.z = bestZ;
  return pos;
}

export const SUPERMARKET_ZONES = {
  exc: { label: 'A 主体基坑开挖', x0: -16.0, x1: -8.0, z0: -4.5, z1: 1.5, hx: -12.0, hz: -2.5 },
  loa: { label: 'B 土方装车转运', x0: -17.5, x1: -9.5, z0: 3.5, z1: 10.5, hx: -13.5, hz: 6.5 },
  drl: { label: 'C 主体桩基成孔', x0: 14.5, x1: 23.0, z0: -4.5, z1: 1.0, hx: 18.5, hz: -1.65 },
  gar: { label: 'D 废料清运出城', x0: -28.0, x1: -20.5, z0: 1.0, z1: 18.0, hx: -23.5, hz: 6.0 },
  rol: { label: 'E 便道地坪压实', x0: -8.0, x1: 14.0, z0: 3.0, z1: 10.0, hx: 2.5, hz: 6.5 },
  crn: { label: 'F 主体钢构吊装', x0: 23.0, x1: 31.0, z0: -6.5, z1: 2.0, hx: 26.8, hz: -2.2 },
  mix: { label: 'G 商砼站↔主体', x0: 16.5, x1: 22.5, z0: -33.0, z1: -28.5, hx: 20.5, hz: -31.0 },
  dmp: { label: 'H 装车↔料场废料', x0: -18.0, x1: -10.5, z0: 11.0, z1: 24.5, hx: -14.5, hz: 13.5 }
};

export const SUPERMARKET_JOURNEYS = [
  {
    exc: { role: 'lead', taskZh: '主体基坑清表初挖', quota: 5, wp: [-12.0, -2.5] },
    gar: { role: 'lead', taskZh: '废料压实出城送垃圾站', quota: 4, wp: [-25.5, 15.5] },
    loa: { role: 'support', taskZh: '清表土方铲装运沙车', quota: 4, wp: [-13.5, 6.5] },
    dmp: { role: 'support', taskZh: '余土运至废料中转区', quota: 4, wp: [-14.5, 13.5] },
    rol: { role: 'support', taskZh: '运土主便道预压平整', quota: 3, wp: [2.5, 8.5] },
    drl: { role: 'standby', taskZh: '主体东南角桩位试钻', quota: 2, wp: [18.5, -1.65] },
    crn: { role: 'standby', taskZh: '西侧钢筋区吊运临建料', quota: 2, wp: [-20.5, -11.0] },
    mix: { role: 'standby', taskZh: '搅拌站接料浇筑基坑护边', quota: 2, wp: [20.5, -31.0] }
  },
  {
    exc: { role: 'lead', taskZh: '沿主体边缘分层开挖基坑', quota: 6, wp: [-12.0, -2.5] },
    loa: { role: 'lead', taskZh: '基坑余土铲装上运沙车', quota: 5, wp: [-13.5, 6.5] },
    dmp: { role: 'lead', taskZh: '基坑余土拉往废料区', quota: 5, wp: [-14.5, 13.5] },
    gar: { role: 'support', taskZh: '废料区压实出城送垃圾站', quota: 4, wp: [-25.5, 15.5] },
    rol: { role: 'support', taskZh: '重载运土便道压实维护', quota: 3, wp: [2.5, 9.0] },
    drl: { role: 'support', taskZh: '基坑东侧护壁支护桩钻孔', quota: 3, wp: [18.5, -1.65] },
    crn: { role: 'standby', taskZh: '钢筋区吊装基坑支护钢梁', quota: 2, wp: [-20.5, -11.0] },
    mix: { role: 'standby', taskZh: '搅拌站供砼浇筑排水集水井', quota: 2, wp: [20.5, -31.0] }
  },
  {
    drl: { role: 'lead', taskZh: '绕主体移位旋挖承重灌注桩', quota: 6, wp: [18.5, -1.65] },
    mix: { role: 'lead', taskZh: '搅拌站往返主体浇筑桩基', quota: 5, wp: [20.5, -31.0] },
    crn: { role: 'support', taskZh: '从钢筋区吊装钢筋笼入主体桩', quota: 4, wp: [-20.5, -11.0] },
    exc: { role: 'support', taskZh: '主体桩头修整与清槽', quota: 4, wp: [16.5, -2.5] },
    loa: { role: 'support', taskZh: '钻孔桩渣铲装运沙车', quota: 4, wp: [-13.5, 6.5] },
    dmp: { role: 'support', taskZh: '桩渣运至废料中转区', quota: 3, wp: [-14.5, 13.5] },
    gar: { role: 'support', taskZh: '泥渣建渣压缩出城清运', quota: 4, wp: [-25.5, 15.5] },
    rol: { role: 'standby', taskZh: '钻机作业垫道压实加固', quota: 2, wp: [16.0, 5.5] }
  },
  {
    rol: { role: 'lead', taskZh: '主体基础砂石垫层分层碾压', quota: 6, wp: [3.0, 3.8] },
    dmp: { role: 'lead', taskZh: '砂石料场运沙至主体垫层区', quota: 5, wp: [-10.5, 22.8] },
    loa: { role: 'lead', taskZh: '砂石料场铲沙摊铺至主体前', quota: 5, wp: [-10.5, 18.0] },
    mix: { role: 'lead', taskZh: '搅拌站往返主体浇筑筏板月台', quota: 6, wp: [20.5, -31.0] },
    exc: { role: 'support', taskZh: '基础承台与边坡修整', quota: 3, wp: [-12.0, -2.5] },
    drl: { role: 'standby', taskZh: '主体装卸月台补桩检验', quota: 2, wp: [23.8, -1.65] },
    crn: { role: 'support', taskZh: '主体东侧吊装基础模板', quota: 3, wp: [26.8, -2.2] },
    gar: { role: 'support', taskZh: '垫层废料压缩送城外垃圾站', quota: 3, wp: [-25.5, 15.5] }
  },
  {
    crn: { role: 'lead', taskZh: '绕主体多工位吊装主钢柱桁架', quota: 6, wp: [26.8, -2.2] },
    loa: { role: 'support', taskZh: '钢筋区钢构件驳运至主体旁', quota: 4, wp: [-20.0, -6.5] },
    gar: { role: 'support', taskZh: '钢构包装废料清运出城', quota: 4, wp: [18.5, 3.5] },
    rol: { role: 'support', taskZh: '吊车支腿作业垫道压实', quota: 3, wp: [16.0, 5.5] },
    exc: { role: 'standby', taskZh: '主体西侧给排水管沟开挖', quota: 3, wp: [-19.8, -6.0] },
    drl: { role: 'standby', taskZh: '入口雨棚V柱基础锚桩成孔', quota: 2, wp: [15.5, 2.0] },
    mix: { role: 'support', taskZh: '搅拌站供砼灌注钢柱脚杯口', quota: 3, wp: [20.5, -31.0] },
    dmp: { role: 'standby', taskZh: '砂石料场运细沙回填管沟', quota: 3, wp: [-10.5, 22.8] }
  },
  {
    crn: { role: 'lead', taskZh: '多点位吊装主体屋面板与幕墙', quota: 6, wp: [16.8, 3.2] },
    loa: { role: 'support', taskZh: '幕墙保温料从料场运至主体', quota: 4, wp: [-16.5, 12.0] },
    gar: { role: 'support', taskZh: '幕墙屋面废料压实送垃圾站', quota: 4, wp: [18.5, 3.5] },
    rol: { role: 'support', taskZh: '超市周边消防通道预压', quota: 3, wp: [3.0, 5.5] },
    exc: { role: 'support', taskZh: '主体西侧室外管网回填', quota: 3, wp: [-19.8, -6.0] },
    drl: { role: 'standby', taskZh: '东侧月台雨棚锚固桩成孔', quota: 2, wp: [23.8, -1.65] },
    mix: { role: 'support', taskZh: '搅拌站往返浇筑东月台地坪', quota: 4, wp: [20.5, -31.0] },
    dmp: { role: 'support', taskZh: '砂石料场运沙至门前广场找平', quota: 3, wp: [-10.5, 22.8] }
  },
  {
    rol: { role: 'lead', taskZh: '超市门前停车场与主通道终压', quota: 6, wp: [3.0, 4.0] },
    gar: { role: 'lead', taskZh: '全场地建筑垃圾清扫送垃圾站', quota: 5, wp: [-25.5, 15.5] },
    dmp: { role: 'lead', taskZh: '砂石料场往返门前广场补料', quota: 5, wp: [-10.5, 22.8] },
    loa: { role: 'support', taskZh: '广场路基级配石料摊铺', quota: 4, wp: [-10.5, 17.5] },
    crn: { role: 'support', taskZh: '入口导视牌与招牌吊装就位', quota: 3, wp: [16.8, 3.2] },
    drl: { role: 'standby', taskZh: '门前广场充电桩与路灯基座成孔', quota: 2, wp: [-14.5, 4.5] },
    exc: { role: 'support', taskZh: '门前绿化带微地形修坡', quota: 3, wp: [-14.5, 2.0] },
    mix: { role: 'support', taskZh: '搅拌站供砼浇筑广场路缘硬化', quota: 4, wp: [20.5, -31.0] }
  },
  {
    exc: { role: 'lead', taskZh: '收尾验收与列队', quota: 3, wp: [-11.5, 4.5] },
    loa: { role: 'support', taskZh: '货场清障列队', quota: 2, wp: [-11.5, 10.0] },
    gar: { role: 'support', taskZh: '开业保洁列队', quota: 3, wp: [-11.5, 15.5] },
    dmp: { role: 'standby', taskZh: '砂石车队归列', quota: 2, wp: [-11.5, 21.0] },
    crn: { role: 'support', taskZh: '彩门收尾列队', quota: 2, wp: [17.5, 4.5] },
    drl: { role: 'standby', taskZh: '钻机检阅归列', quota: 2, wp: [17.5, 10.0] },
    rol: { role: 'support', taskZh: '路面复检列队', quota: 2, wp: [17.5, 15.5] },
    mix: { role: 'standby', taskZh: '商砼车队归列', quota: 2, wp: [17.5, 21.0] }
  }
];

export const supermarketProject = {
  id: 'supermarket',
  nameZh: '大型超市建造',
  siteSize: { width: 76, depth: 72, halfW: 38, halfD: 36, boundX: 35.5, boundZ: 33.5, bound: 33.5, roadOffset: 43.5 },
  pitSpec: { center: [3.0, -17.0], size: [34, 18], hx: 17.0, hz: 9.0, r: 12.0, maxDepth: 2.2 },
  phases: GAME_DATA.phases,
  obstacles: SUPERMARKET_OBSTACLES,
  statics: SUPERMARKET_STATICS,
  ROAD_LEGAL_MACHINES,
  getDynamicStatics,
  getInteriorStatics,
  getMachineStatics,
  isInWestGateCorridor,
  isInOffSiteRoadNetwork,
  clampToOffSiteCorridor,
  zones: SUPERMARKET_ZONES,
  journeys: SUPERMARKET_JOURNEYS,
  facilities: ['tower', 'gate', 'gateEast', 'wash'],
  buildStructure(THREE, scene, propsApi) {
    return propsApi?.init?.(THREE, scene) || null;
  }
};

export function registerSupermarketProject() {
  return registerProject(supermarketProject);
}
