import { registerEduCards } from '../registries/eduRegistry.js';
import { KID_CARDS } from './kidCardsData.js';

export const GAME_DATA = {
  machines: [{
    id: 'exc', cls: 'excavator', nameZh: '挖掘机', nameEn: 'Excavator',
    massT: 21, powerKw: 110,
    control: {
      drive: { keys: ['KeyW', 'KeyS'] }, swing: { keys: ['KeyA', 'KeyD'] },
      armIK: { mouse: 'x', keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] },
      dig: { mouse: 'left', keys: ['Enter'] }, precision: 'ShiftLeft'
    },
    ai: { cycleS: 45, payloadM3: 1.0, progressPerCycle: 0.004 },
    parts: [
      { id: 'tracks', nameZh: '履带底盘', nameEn: 'Tracks', role: '支撑与行走', spec: '4.4m', explodeDir: [0, -1, 0] },
      { id: 'house', nameZh: '回转平台', nameEn: 'House', role: '360度回转', spec: '21t', explodeDir: [0, 1, 0] },
      { id: 'boom', nameZh: '动臂', nameEn: 'Boom', role: '举升斗杆', spec: '5.7m', explodeDir: [0, 1, -1], anim: 'boomCyl' },
      { id: 'stick', nameZh: '斗杆', nameEn: 'Stick', role: '控制作业半径', spec: '2.9m', explodeDir: [0, 0, -1] },
      { id: 'bucket', nameZh: '铲斗', nameEn: 'Bucket', role: '切削装土', spec: '1.0m³', explodeDir: [0, -1, -1] }
    ]
  }],
  cards: [
    { machine: 'exc', kind: 'principle', title: '动臂斗杆杠杆力', body: '液压缸推力经动臂与斗杆铰点形成杠杆，决定斗齿最大切削力。', lab: 'excLever', fact: '挖土主要靠收斗杆杠杆推力，不是靠斗齿硬撕。', src: '数值为教学简化' },
    { machine: 'exc', kind: 'structure', title: '履带接地比压', body: '两条宽履带把21吨机身重量分散到大面积地面，避免松软土陷车。', lab: 'excLever', fact: '履带虽重，单位面积压强常比小汽车轮胎还低。', src: '数值为教学简化' },
    { machine: 'exc', kind: 'process', title: '分层开挖防塌方', body: '基坑分三层各2米下挖并保留坡角，防止边坡土体失稳滑塌。', lab: 'excLever', fact: '超挖0.15米不仅多耗土方，还会削弱支护稳定性。', src: '数值为教学简化' },
    { machine: 'loa', kind: 'principle', title: '铰接转向省半径', body: '车架中部液压铰接折腰转向，前轮扫掠内径与后轮紧密跟进。', lab: 'loaSteer', fact: '铰接转向让前后轮迹不重合度极低，比同长卡车更灵活。', src: '数值为教学简化' },
    { machine: 'loa', kind: 'structure', title: '前装大臂抗偏载', body: '高举重斗会抬高整车重心，过弯或倾斜地面需降斗慢行防倾。', lab: 'loaSteer', fact: '装载机满载时必须贴地约半米行驶，举太高急转极易侧翻。', src: '数值为教学简化' },
    { machine: 'loa', kind: 'process', title: 'V型铲装高频转运', body: '贴堆铲入后退同步转向对准卸点，缩短空驶与回转总耗时。', lab: 'loaSteer', fact: '倒车同时转向比原地调头可节省约三成单循环时间。', src: '数值为教学简化' },
    { machine: 'drl', kind: 'principle', title: '砂层防塌孔规律', body: '旋挖成孔遇到松散砂层需控制钻压并保持转速，防止孔壁失稳。', lab: 'drlCollapse', fact: '砂层里钻得快等于塌得快，必须高转速低钻压稳进尺。', src: '数值为教学简化' },
    { machine: 'drl', kind: 'structure', title: '护筒与伸缩钻杆', body: '孔口钢护筒隔离表层杂填土，伸缩式方杆将动力头扭矩传至孔底。', lab: 'drlCollapse', fact: '钢护筒若未压稳，钻杆晃动会把松软孔口直接震塌。', src: '数值为教学简化' },
    { machine: 'drl', kind: 'process', title: '分段提钻清孔渣', body: '钻斗装满土渣后提起清空再下放，避免渣土挤压糊住钻头。', lab: 'drlCollapse', fact: '盲目硬压不下反而不出渣，还会急剧抬升卡钻风险。', src: '数值为教学简化' },
    { machine: 'gar', kind: 'principle', title: '双向推板高压缩', body: '后装料斗吃料后由内部液压推板向厢前挤密，腾出更多装填空间。', lab: 'garCompact', fact: '判断满载看内部压实密度，而不是看料斗口是否堆满。', src: '数值为教学简化' },
    { machine: 'gar', kind: 'structure', title: '密封厢体加强肋', body: '带竖肋高强钢厢抵抗高压膨胀反力，密封胶条锁住污水防滴漏。', lab: 'garCompact', fact: '垃圾经2比1压缩后内壁胀力倍增，全靠竖向加强肋抗鼓包。', src: '数值为教学简化' },
    { machine: 'gar', kind: 'process', title: '载重与制动衰减', body: '满载总重数倍于空车，转运途中刹车距离显著变长需提前减速。', lab: 'garCompact', fact: '装得越密实惯性越大，坡道起步与制动余裕都会明显下降。', src: '数值为教学简化' },
    { machine: 'rol', kind: 'principle', title: '偏心激振重排土', body: '钢轮内置偏心轴高速旋转产生周期激振力，使土石颗粒密实嵌挤。', lab: 'rolCompact', fact: '慢行高振压实更透彻，车速过快会让单点受振不足。', src: '数值为教学简化' },
    { machine: 'rol', kind: 'structure', title: '钢轮与橡胶减振', body: '高频激振隔离在前机架钢轮内，减振块保护后部驾驶室与操作员。', lab: 'rolCompact', fact: '若无减振块隔断，高频激振会直接损伤车架焊缝与人员。', src: '数值为教学简化' },
    { machine: 'rol', kind: 'process', title: '过压开裂边界区', body: '压实度并非遍数越多越高，超过安全遍数会让已成型表面剪裂。', lab: 'rolCompact', fact: '压太多遍会压裂地基——越多次越好是常见施工误区。', src: '数值为教学简化' },
    { machine: 'crn', kind: 'principle', title: '力矩限制倾覆线', body: '起重量与作业幅度的乘积受抗倾覆力矩限制，伸越远能吊越轻。', lab: 'crnMoment', fact: '同一台吊车，幅度30米额定载荷可跌到10米时的约四分之一。', src: '数值为教学简化' },
    { machine: 'crn', kind: 'structure', title: '支腿与箱形伸缩臂', body: '作业前四条支腿跨距全伸支撑整车，多节箱形主臂分级顶升伸出。', lab: 'crnMoment', fact: '吊装受力全靠四条支腿稳固撑地，轮胎绝不可带载受压。', src: '数值为教学简化' },
    { machine: 'crn', kind: 'process', title: '双轴阻尼防摆吊装', body: '回转起停产生吊绳摆动，需要柔和变速控制并等待单摆收敛。', lab: 'crnMoment', fact: '猛停回转会让钢结构产生侧摆冲击，严重削弱有效起升稳度。', src: '数值为教学简化' },
    { machine: 'mix', kind: 'principle', title: '防初凝连续搅拌', body: '水泥水化反应随时间放热凝结，罐体保持低速正转防止离析结块。', lab: 'mixDrum', fact: '罐体停转越久混凝土越易坍落度损失，必须匀速拌和运输。', src: '数值为教学简化' },
    { machine: 'mix', kind: 'structure', title: '双螺旋叶片正反转', body: '搅拌罐内壁焊有双螺旋钢叶片，正转将物料推向罐底，反转推向出口。', lab: 'mixDrum', fact: '无需额外推板，仅靠反转滚筒就能把整罐混凝土顺螺旋送出。', src: '数值为教学简化' },
    { machine: 'mix', kind: 'process', title: '旋转溜槽精准浇筑', body: '尾部折臂溜槽可左右摆动并调坡度，把混凝土直接导入桩孔或模板。', lab: 'mixDrum', fact: '浇筑完毕须用随车水箱冲洗滚筒与溜槽，以免残余水泥硬化。', src: '数值为教学简化' },
    { machine: 'dmp', kind: 'principle', title: '多级伸缩顶升举斗', body: '前置多级液压油缸依次伸出，以大倾角举起货厢靠重力自卸砂石。', lab: 'dmpTip', fact: '货厢升至约45度时金黄沙石摩擦力小于重力下滑力，自动泻出。', src: '数值为教学简化' },
    { machine: 'dmp', kind: 'structure', title: '四轴双胎与护顶檐', body: '后双桥并装双胎分散满载轴荷，货厢前探护顶檐保护驾驶室不被落石砸伤。', lab: 'dmpTip', fact: '装沙前有护顶檐挡住驾驶室顶棚，防止装载机撒料误砸司机。', src: '数值为教学简化' },
    { machine: 'dmp', kind: 'process', title: '举斗重心上移防翻', body: '举升货厢时整车重心大幅上移，必须在平整地面停稳举斗禁止高速转弯。', lab: 'dmpTip', fact: '边举斗边快速行驶极易引发侧倾，卸完降稳车斗才能开走。', src: '数值为教学简化' }
  ],
  jobs: [
    { id: 'T-EXC-01', machine: 'exc', titleZh: '基坑开挖', refTimeS: 360 },
    { id: 'T-LOA-01', machine: 'loa', titleZh: '土方转运', refTimeS: 300 },
    { id: 'T-DRL-01', machine: 'drl', titleZh: '桩基成孔', refTimeS: 360 },
    { id: 'T-GAR-01', machine: 'gar', titleZh: '建渣清运', refTimeS: 240 },
    { id: 'T-ROL-01', machine: 'rol', titleZh: '垫层压实', refTimeS: 300 },
    { id: 'T-CRN-01', machine: 'crn', titleZh: '钢构吊装', refTimeS: 360 },
    { id: 'T-MIX-01', machine: 'mix', titleZh: '商砼浇筑', refTimeS: 300 },
    { id: 'T-DMP-01', machine: 'dmp', titleZh: '砂石运卸', refTimeS: 280 }
  ],
  phases: [
    { id: 'P0', nameZh: '场地清理', targetMin: 6, targetWork: 162, lead: 'exc', goalZh: '清表除杂，整平工地开工基准面' },
    { id: 'P1', nameZh: '基坑土方', targetMin: 18, targetWork: 486, lead: 'exc', goalZh: '把基坑挖到设计标高' },
    { id: 'P2', nameZh: '桩基工程', targetMin: 14, targetWork: 378, lead: 'drl', goalZh: '旋挖成孔下护筒，打牢超市承重桩' },
    { id: 'P3', nameZh: '基础地坪', targetMin: 8, targetWork: 216, lead: 'rol', goalZh: '分层碾压垫层，压实达标防开裂' },
    { id: 'P4', nameZh: '钢结构吊装', targetMin: 12, targetWork: 324, lead: 'crn', goalZh: '稳吊主钢梁柱，搭起超市骨架' },
    { id: 'P5', nameZh: '围护屋面', targetMin: 6, targetWork: 162, lead: 'crn', goalZh: '吊装屋面板与外墙，封顶围护' },
    { id: 'P6', nameZh: '场坪道路', targetMin: 6, targetWork: 162, lead: 'rol', goalZh: '压实门前停车场与货车进出通道' },
    { id: 'P7', nameZh: '开业验收', targetMin: 3, targetWork: 81, lead: 'exc', goalZh: '收尾清场验收，交付超级市场开业' }
  ],
  strings: {
    zh: {
      title: '工程机械：超市建造',
      modeSandbox: '沙盘态',
      takeover: '接管',
      cards: '知识卡',
      offline: '需要联网加载 three.js，请检查网络后刷新重试。'
    },
    en: {}
  }
};

export function registerDefaultEdu() {
  const proByMach = {};
  for (const c of GAME_DATA.cards) {
    if (!proByMach[c.machine]) proByMach[c.machine] = [];
    proByMach[c.machine].push(c);
  }
  const kidByMach = {};
  for (const c of KID_CARDS) {
    if (!kidByMach[c.machine]) kidByMach[c.machine] = [];
    kidByMach[c.machine].push(c);
  }
  const allIds = new Set([...Object.keys(proByMach), ...Object.keys(kidByMach)]);
  for (const id of allIds) {
    registerEduCards(id, {
      pro: proByMach[id] || [],
      kid: kidByMach[id] || []
    });
  }
  return GAME_DATA;
}
