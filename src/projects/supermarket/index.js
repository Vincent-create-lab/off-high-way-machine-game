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
  { id: 'yard', cx: -24.0, cz: 26.0, hx: 4.2, hz: 3.2, kind: 'facility' },
  { id: 'sand_yard', cx: -10.5, cz: 28.5, hx: 4.6, hz: 2.6, kind: 'facility' },
  { id: 'park', cx: 29.0, cz: 26.5, hx: 3.8, hz: 3.7, kind: 'facility' },
  { id: 'fence_n', cx: 0, cz: -36.6, hx: 39.5, hz: 0.9, kind: 'fence' },
  { id: 'fence_s', cx: 0, cz: 36.6, hx: 39.5, hz: 0.9, kind: 'fence' },
  { id: 'fence_e', cx: 38.6, cz: 0, hx: 0.9, hz: 37.5, kind: 'fence' },
  { id: 'fence_w_n', cx: -38.6, cz: -16.1, hx: 0.9, hz: 19.9, kind: 'fence' },
  { id: 'fence_w_s', cx: -38.6, cz: 23.1, hx: 0.9, hz: 12.9, kind: 'fence' }
];

export const SUPERMARKET_STATICS = SUPERMARKET_OBSTACLES.map((o) => [o.cx, o.cz, o.hx, o.hz]);

export function getDynamicStatics(propsStats) {
  return !propsStats?.facilities?.gate ? [[-37.1, 7.0, 0.55, 2.0]] : [];
}

export function getInteriorStatics(propsStats) {
  const base = SUPERMARKET_OBSTACLES.filter((o) => o.kind !== 'fence').map((o) => [o.cx, o.cz, o.hx, o.hz]);
  return base.concat(getDynamicStatics(propsStats));
}

export const SUPERMARKET_ZONES = {
  exc: { label: 'A 基坑开挖', x0: -1.5, x1: 7.5, z0: 10.3, z1: 16.7, hx: 3.0, hz: 13.5 },
  loa: { label: 'B 土方装运', x0: -18.0, x1: -6.0, z0: 11.5, z1: 18.5, hx: -12.0, hz: 15.0 },
  drl: { label: 'C 桩基成孔', x0: 22.5, x1: 30.5, z0: 7.8, z1: 15.2, hx: 26.5, hz: 11.5 },
  gar: { label: 'D 清运通道', x0: -27.0, x1: -20.0, z0: -2.0, z1: 14.0, hx: -23.5, hz: 6.0 },
  rol: { label: 'E 地坪压实', x0: -1.0, x1: 13.0, z0: 20.5, z1: 26.5, hx: 6.0, hz: 23.5 },
  crn: { label: 'F 钢构吊装', x0: 26.5, x1: 34.5, z0: -3.5, z1: 6.5, hx: 30.5, hz: 1.5 },
  mix: { label: 'G 商砼浇筑', x0: 14.0, x1: 23.0, z0: 19.5, z1: 26.5, hx: 18.5, hz: 23.5 },
  dmp: { label: 'H 砂石料场', x0: -17.0, x1: -9.5, z0: 19.0, z1: 24.8, hx: -13.5, hz: 22.0 }
};

export const SUPERMARKET_JOURNEYS = [
  {
    exc: { role: 'lead', taskZh: '清表整平场地', quota: 5, wp: [3.0, 13.5] },
    gar: { role: 'lead', taskZh: '建渣清运出场', quota: 4, wp: [-23.5, 4.0] },
    loa: { role: 'support', taskZh: '表土归堆装车', quota: 4, wp: [-12.0, 15.0] },
    rol: { role: 'support', taskZh: '便道预压平整', quota: 3, wp: [5.0, 23.5] },
    drl: { role: 'standby', taskZh: '桩位放线试机', quota: 2, wp: [26.5, 11.5] },
    crn: { role: 'standby', taskZh: '临建板房卸料', quota: 2, wp: [30.5, 1.5] },
    mix: { role: 'standby', taskZh: '临建垫层浇筑', quota: 2, wp: [18.5, 23.5] },
    dmp: { role: 'support', taskZh: '砂石备料进场', quota: 3, wp: [-13.5, 22.0] }
  },
  {
    exc: { role: 'lead', taskZh: '分层开挖基坑', quota: 6, wp: [3.5, 13.0] },
    loa: { role: 'lead', taskZh: '基坑土方外运', quota: 5, wp: [-10.5, 14.5] },
    gar: { role: 'support', taskZh: '边坡清渣外运', quota: 4, wp: [-23.5, 2.0] },
    drl: { role: 'support', taskZh: '护壁钻进准备', quota: 3, wp: [26.0, 10.5] },
    rol: { role: 'standby', taskZh: '运土便道维护', quota: 2, wp: [3.5, 24.0] },
    crn: { role: 'standby', taskZh: '支护钢材吊运', quota: 2, wp: [30.0, 0.5] },
    mix: { role: 'standby', taskZh: '边坡喷护备料', quota: 2, wp: [17.5, 22.0] },
    dmp: { role: 'lead', taskZh: '基坑余土外运', quota: 5, wp: [-12.0, 21.5] }
  },
  {
    drl: { role: 'lead', taskZh: '旋挖灌注桩成孔', quota: 6, wp: [26.5, 11.0] },
    loa: { role: 'support', taskZh: '钻孔桩渣清运', quota: 4, wp: [-11.5, 15.5] },
    exc: { role: 'support', taskZh: '桩头修整清槽', quota: 4, wp: [5.5, 13.5] },
    gar: { role: 'support', taskZh: '泥渣杂物外运', quota: 3, wp: [-23.5, 7.5] },
    rol: { role: 'standby', taskZh: '钻机场内压实', quota: 2, wp: [8.0, 22.5] },
    crn: { role: 'support', taskZh: '钢筋笼吊装入孔', quota: 4, wp: [30.5, 3.0] },
    mix: { role: 'lead', taskZh: '灌注桩水下浇筑', quota: 5, wp: [16.5, 14.5] },
    dmp: { role: 'support', taskZh: '护筒回填供沙', quota: 3, wp: [-13.5, 22.0] }
  },
  {
    rol: { role: 'lead', taskZh: '垫层分层碾压', quota: 6, wp: [6.0, 23.5] },
    loa: { role: 'lead', taskZh: '级配砂石摊铺', quota: 5, wp: [-9.5, 16.0] },
    exc: { role: 'support', taskZh: '基础承台槽修边', quota: 4, wp: [2.5, 14.0] },
    gar: { role: 'support', taskZh: '垫层余料清运', quota: 3, wp: [-23.5, 10.5] },
    drl: { role: 'standby', taskZh: '桩基终孔检验', quota: 2, wp: [27.0, 12.5] },
    crn: { role: 'support', taskZh: '基础模板吊运', quota: 3, wp: [31.0, 0.0] },
    mix: { role: 'lead', taskZh: '基础筏板浇筑', quota: 6, wp: [18.0, 16.0] },
    dmp: { role: 'lead', taskZh: '级配粗砂补料', quota: 5, wp: [-11.5, 21.5] }
  },
  {
    crn: { role: 'lead', taskZh: '主钢柱屋架吊装', quota: 6, wp: [30.5, 0.5] },
    loa: { role: 'support', taskZh: '钢构件场内驳运', quota: 4, wp: [-12.5, 14.0] },
    gar: { role: 'support', taskZh: '包装废料清理', quota: 3, wp: [-23.5, 5.0] },
    rol: { role: 'support', taskZh: '吊装垫道压实', quota: 3, wp: [10.0, 23.5] },
    exc: { role: 'standby', taskZh: '给排水管沟开挖', quota: 3, wp: [1.0, 13.0] },
    drl: { role: 'standby', taskZh: '附房锚桩成孔', quota: 2, wp: [26.5, 9.5] },
    mix: { role: 'support', taskZh: '柱脚杯口灌浆', quota: 3, wp: [19.5, 22.0] },
    dmp: { role: 'standby', taskZh: '管沟回填细沙', quota: 3, wp: [-13.5, 22.0] }
  },
  {
    crn: { role: 'lead', taskZh: '屋面板与幕墙吊装', quota: 6, wp: [29.5, 1.0] },
    loa: { role: 'support', taskZh: '保温辅材转运', quota: 4, wp: [-13.5, 14.5] },
    gar: { role: 'support', taskZh: '施工废料压实', quota: 3, wp: [-23.5, 8.5] },
    rol: { role: 'support', taskZh: '周边道路预压', quota: 3, wp: [4.5, 24.0] },
    exc: { role: 'support', taskZh: '室外管网回填', quota: 3, wp: [4.0, 12.5] },
    drl: { role: 'standby', taskZh: '雨棚基座锚固', quota: 2, wp: [25.5, 12.0] },
    mix: { role: 'support', taskZh: '月台地坪浇筑', quota: 4, wp: [21.0, 19.5] },
    dmp: { role: 'support', taskZh: '广场找平运沙', quota: 3, wp: [-10.0, 21.0] }
  },
  {
    rol: { role: 'lead', taskZh: '停车场与通道终压', quota: 6, wp: [6.5, 22.5] },
    loa: { role: 'support', taskZh: '路基石料摊铺', quota: 4, wp: [-11.0, 15.0] },
    gar: { role: 'lead', taskZh: '全场地清扫清运', quota: 5, wp: [-23.5, 6.0] },
    exc: { role: 'support', taskZh: '绿化带微地形修坡', quota: 3, wp: [1.5, 14.5] },
    crn: { role: 'support', taskZh: '招牌雨棚吊装', quota: 3, wp: [30.0, 2.0] },
    drl: { role: 'standby', taskZh: '路灯基座成孔', quota: 2, wp: [26.5, 13.0] },
    mix: { role: 'support', taskZh: '路缘硬化浇筑', quota: 4, wp: [17.5, 23.0] },
    dmp: { role: 'lead', taskZh: '人行道垫层运沙', quota: 5, wp: [-13.0, 21.5] }
  },
  {
    exc: { role: 'lead', taskZh: '收尾验收与巡礼', quota: 3, wp: [3.0, 13.5] },
    loa: { role: 'support', taskZh: '货场清障归位', quota: 2, wp: [-12.0, 15.0] },
    drl: { role: 'standby', taskZh: '设备撤场检阅', quota: 2, wp: [26.5, 11.5] },
    gar: { role: 'support', taskZh: '开业保洁收尾', quota: 3, wp: [-23.5, 4.5] },
    rol: { role: 'support', taskZh: '路面复检收光', quota: 2, wp: [6.0, 23.5] },
    crn: { role: 'support', taskZh: '彩门装饰收尾', quota: 2, wp: [30.5, 1.5] },
    mix: { role: 'standby', taskZh: '冲洗水罐归位', quota: 2, wp: [18.5, 23.5] },
    dmp: { role: 'standby', taskZh: '料场余沙归堆', quota: 2, wp: [-13.5, 22.0] }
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
  getDynamicStatics,
  getInteriorStatics,
  zones: SUPERMARKET_ZONES,
  journeys: SUPERMARKET_JOURNEYS,
  facilities: ['tower', 'gate', 'wash'],
  buildStructure(THREE, scene, propsApi) {
    return propsApi?.init?.(THREE, scene) || null;
  }
};

export function registerSupermarketProject() {
  return registerProject(supermarketProject);
}
