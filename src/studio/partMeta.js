const PART_RULES = [
  [/CAB_GLASS|WIN_PANE|WIN_FRAME/, '驾驶室防爆玻璃'],
  [/CAB_ROOF/, '驾驶室防落物顶棚'],
  [/CAB_FRAME/, '驾驶室防护骨架'],
  [/CAB_BODY|CAB_PILLAR|DOOR/, '驾驶室主框体'],
  [/CAB_INTERIOR/, '操纵台与座椅内饰'],
  [/UCAB/, '上车吊装操控室'],
  [/\bCAB\b|_CAB$/, '封闭式驾驶室'],
  [/WIPER/, '雨刮器总成'],
  [/MIRROR/, '广角后视镜'],
  [/BEACON/, '安全警示灯'],
  [/HEADLIGHTS/, '前照作业大灯'],
  [/TAILLIGHTS/, '尾部制动警示灯'],
  [/WORK_LIGHTS|LIGHTS/, '高流明作业灯'],
  [/EXHAUST/, '尾气消音排气管'],
  [/COUNTERWEIGHT/, '尾部配重铁'],
  [/HOOD|ENGINE/, '动力机罩总成'],
  [/GRILLE/, '散热进气格栅'],
  [/DECALS/, '安全涂装标贴'],
  [/OUT_BEAMS/, '伸缩支腿横梁'],
  [/OUT_JACKS/, '支腿液压撑脚'],
  [/OUTRIGGER|OUT_/, '液压支撑支腿'],
  [/UNDER_IRON/, '下车履带底梁'],
  [/TRACK_HUBS/, '履带驱动链轮'],
  [/TRACK_SHOE|SHOES/, '高强履带板'],
  [/TRACK_FRAME|UNDERCARRIAGE|CHASSIS_IRON/, '行走底盘车架'],
  [/CARRIER_IRON/, '底盘重载大梁'],
  [/REAR_IRON/, '后车架钢梁'],
  [/FORK_IRON/, '前钢轮叉架'],
  [/FRONT_FRAME/, '前铰接车架'],
  [/FRAME_STEEL|CHASSIS_STEEL/, '高强副车架'],
  [/FRONT_RIMS/, '前轮钢制轮毂'],
  [/FRONT_TIRES/, '前轮耐磨轮胎'],
  [/REAR_RIMS/, '后桥双胎轮毂'],
  [/REAR_TIRES/, '后桥重载轮胎'],
  [/WHEELS_RIM|_RIM/, '轮毂总成'],
  [/WHEELS_TIRE|_TIRE/, '工程轮胎'],
  [/STEER_FL|STEER_FR/, '前桥转向节'],
  [/WH_FRONT|WH_REAR|WH_FL|WH_FR|WHEEL|\bW$/, '车轮组件'],
  [/DECK/, '上车平台甲板'],
  [/TURRET|HOUSE|UPPER_BODY|UPPER_IRON/, '回转上车平台'],
  [/CYL_STEER/, '铰接转向油缸'],
  [/CYL_LUFF/, '主臂变幅油缸'],
  [/CYL_TELE/, '伸缩臂油缸'],
  [/CYL_CROWD/, '加压进尺油缸'],
  [/CYL_HOIST|CYL_TWIN/, '多级举升油缸'],
  [/CYL_PACK/, '推板压缩油缸'],
  [/CYL_VIB/, '振动液压马达'],
  [/CYL_CHUTE/, '溜槽升降油缸'],
  [/CYL_DRIVE/, '滚筒驱动马达'],
  [/BOOM_CYL|CYL_BOOM|CYL_LIFT/, '主举升液压油缸'],
  [/STICK_CYL|CYL_TILT/, '斗杆/翻斗液压缸'],
  [/BUCKET_CYL|CYL_BUCKET/, '铲斗挖掘油缸'],
  [/CYL_MAST|CYL/, '液压作动油缸'],
  [/HOSES/, '高压液压胶管束'],
  [/BOOM_LUGS/, '动臂铰耳座'],
  [/BOOM_TELE/, '多节箱形伸缩臂'],
  [/BOOM_FRAME|BOOM/, '主工作动臂'],
  [/STICK/, '伸缩斗杆臂'],
  [/ZBAR/, 'Z 型连杆机构'],
  [/BUCKET_EARS/, '铲斗耳板'],
  [/BUCKET_BACK/, '铲斗背板'],
  [/BUCKET_SIDES/, '铲斗侧刃板'],
  [/BUCKET|TEETH|LIP/, '耐磨切削铲斗'],
  [/MAST/, '垂直导向桅杆'],
  [/ROTARY_HEAD/, '大扭矩动力头'],
  [/KELLY|AUGER/, '伸缩钻杆与螺旋钻头'],
  [/CASING/, '孔口护筒套管'],
  [/HOPPER_TRIM/, '料斗加强边梁'],
  [/HOPPER/, '后装进料斗'],
  [/LIFTER/, '后挂桶翻转架'],
  [/COMPACTOR|PACKER|BLADE/, '双向推板压缩器'],
  [/GAR_BODY|BODY/, '密封加强筋厢体'],
  [/DRUM_STRIPES/, '搅拌罐警示螺旋带'],
  [/DRUM_END/, '钢轮端盖'],
  [/DRUM_FRAME|DRUM/, '振动压实钢轮 / 滚筒'],
  [/SCRAPER/, '钢轮刮泥板'],
  [/ROPE/, '钢丝起升主绳'],
  [/HOOK/, '防脱钩滑轮吊钩'],
  [/CHUTE/, '旋转混凝土溜槽'],
  [/TANK/, '高压冲洗水箱'],
  [/TAILGATE/, '液压自卸尾门'],
  [/DUMP_BED|BED/, '高强自卸砂石货斗'],
  [/SAND_LOAD/, '金黄砂石料载'],
  [/LOAD_CONCRETE/, '商砼浆料'],
  [/LOAD/, '作业物料负载']
];

export function getPartLabelZh(partName) {
  const s = String(partName || '').toUpperCase();
  for (const [re, label] of PART_RULES) {
    if (re.test(s)) return label;
  }
  return s.replace(/^[A-Z]{3}_/, '').replace(/_/g, ' ');
}

export function getExplodeLayerScale(partName) {
  const s = String(partName || '').toUpperCase();
  if (/CHASSIS|UNDERCARRIAGE|TRACK_FRAME|UNDER_IRON|CARRIER_IRON|BASE/.test(s)) return 0.45;
  if (/TURRET|HOUSE|UPPER_BODY|GAR_BODY|DRUM|DECK/.test(s)) return 0.78;
  if (/WHEEL|WH_|TIRE|RIM|TRACK_SHOE|OUTRIGGER|OUT_|BEACON|MIRROR|WIPER/.test(s)) return 1.15;
  if (/BUCKET|HOOK|CHUTE|KELLY|AUGER|GLASS|ROOF|HOOD|COUNTERWEIGHT|TAILGATE/.test(s)) return 1.38;
  if (/BOOM|STICK|MAST|TELE|BED|HOPPER|CYL|HOSES/.test(s)) return 1.2;
  return 1.0;
}
