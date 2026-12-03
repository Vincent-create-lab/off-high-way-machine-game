# 工程机械·超市建造 v2.0 升级设计方案与迭代计划

> **基线版本**：`v1.7.0`（[game/index.html](../game/index.html) `7,315 / 7,600` 行 + `game/machines/{exc,loa,drl,gar,rol,crn}.html`）  
> **适用范围**：下一阶段（v2.0.0）架构升级、视觉精修、低龄科普重塑与移动端打包发布

---

## 1. 版本定调与已确认决策（Locked Decisions）

在正式动工 v2.0 前，以下 4 项核心设计决策已拍板确认：

1. **架构与发布路线**：源码拆分为模块化 `src/` 目录，引入 **Vite 6** 工程化构建并本地打包 `three@0.170.0`（彻底脱离对外部 `cdn.jsdelivr.net` 的强依赖）。主发布通道为 **Cloudflare Pages / GitHub Pages 免费托管 + PWA 离线缓存**（发链接或二维码即可手机直开，支持添加到主屏幕全屏运行），同时提供 `npm run build:single` 产出单文件自包含离线包 `dist-single/index.html`。
2. **大型商超视觉风格**：采用 **现代玻璃幕墙 + 暖木格栅悬挑雨棚大卖场**（参考山姆 / 现代旗舰商超外立面），通过双层挑高玻璃幕墙中庭透视可见室内货架、生鲜冷柜与收银通道。
3. **机械范围**：v2.0 **先把现有 6 台机械彻底打磨到极致**，新建的扩展插件接口通过自动化 Mock 机械测试来验证；第 7 台新机械（如混凝土搅拌车或推土机）留到 v2.1 实装。
4. **图鉴交互与双龄科普**：图鉴与 3D 爆炸解剖由 `window.open` 跳转新标签升级为 **应用内全屏 3D 棚拍抽屉**（避免微信内置浏览器 / iOS Safari 弹窗拦截与状态同步割裂）；知识卡实行双龄模式，默认进入 **👶 萌娃启蒙版（4–7岁）**，可一键切换至 **🎓 进阶原理版**。

---

## 2. v1.7.0 代码库摸底根因表

| 优化诉求 | v1.7.0 代码库实测根因 | v2.0 核心解法 |
|---|---|---|
| **1. 工程机械细节欠缺**<br>（垃圾车无前挡玻璃；除挖机外偏方块拼凑） | ① `mach-gar`（[game/index.html](../game/index.html#L3883-L3885)）中 `GAR_CAB_GLASS`（宽 `2.02m`）被外层 `GAR_CAB_BODY`（宽 `2.12m`）完全吞没；`REGION: detail`（[game/index.html](../game/index.html#L4669)）的外贴玻璃补丁绕底边前倾旋转仍缩进车鼻内。<br>② `mach-crn`（[game/index.html](../game/index.html#L4400-L4426)）下车驾驶室玻璃同病，**上车操作室完全缺失玻璃对象**。<br>③ 其余 4 机几何偏简化，且主游戏与 `game/machines/*.html` 各自维护一套重复模型代码。 | 抽象统一建模库 `src/geo/builder.js` 与每机唯一 `model.js`（主场景与 3D 棚拍 100% 共用）；采用 `buildCabShell` 真实镂空窗框 + 可见驾驶室内饰，按挖掘机标杆全面重塑全 6 机。 |
| **2. 超市太小**<br>（应占工地约 1/2，参考大型商超外形） | 工地已扩至 `64×64m`（4,096 m²），但 `SITE_SUPERMARKET`（[game/index.html](../game/index.html#L1570-L1634)）仍停留在 `18×10m`（180 m²，仅占工地 **4.4%**），广角视野下像街边便利店。 | 工地微扩至 `76×72m`（5,472 m²）；新建 **38×22×8.5m 主楼 + 38×14m 门前广场/停车雨棚 + 8×14m 东侧卸货月台**（合计约 `1,480 m²`，含消防退界占有效工地 **~45%–50%**），并联动重校 P0–P7 大基坑与 AI 作业区。 |
| **3. 周边街区模糊、车辆像方块** | `REGION: city`（[game/index.html](../game/index.html#L2036-L2219)）24 栋建筑共用 1 张 `256×512` 均匀棋盘贴图与方柱；14 辆车为单截面侧面挤出块，且十字路口呈 **90° 瞬间跳变**。 | 升级 4 类街区建筑原型 + 3 套 `512×512` 立面图集 + 2 处社区口袋公园；车辆升级 6 类 **下宽上收立体车型** + 独立轮拱/旋转车轮 + 刹车尾灯 + **5.5m 半径圆弧平滑转弯**。 |
| **4. 知识卡对 5 岁儿童太高深** | `<script id="data">` 中 [18 张卡片](../game/index.html#L127-L146) 偏工程教材术语（如“接地比压 45kPa”“偏心激振重排土”“双轴阻尼防摆”），缺少生活比喻与互动反馈。 | 默认进入 **👶 萌娃启蒙版**（≤35 字短句 + 生活比喻 + 自动暖声朗读 + 绘本风 2D 动图 + 「猜猜看」问答与 18 枚贴纸册），右上角保留一键切换 **🎓 进阶原理版**。 |
| **5. 代码优化与扩展接口** | `game/index.html` 已达 `7,315 / 7,600` 行接近上限；6 机列表、P0–P7 历程、`DT_SPECS` 硬编码散落多处；几何辅助函数重复抄写 6 遍。 | 拆分为模块化 `src/` + **插件注册表架构**（`MachineRegistry` / `ProjectRegistry` / `EduRegistry`），未来新增新机械或新建造项目只需新增独立目录注册，零改动核心引擎。 |
| **6. 打包分享，手机直接打开** | 依赖外部 `cdn.jsdelivr.net`（国内移动网络/微信易超时白屏）、无触控摇杆与横竖屏自适应、图鉴靠 `window.open` 在 iOS/微信极易被拦截。 | **Vite 双产物构建**（本地内置 `three@0.170.0`）产出 **PWA 网页包** 与 **单文件离线 HTML**；内置虚拟摇杆/动态动作键、双方向响应式 HUD、应用内 3D 图鉴抽屉与 GPU 三档画质自适应。 |

---

## 3. 模块化架构与可扩展插件接口（优化点 5）

### 3.1 模块化目录与双产物流水线

```mermaid
flowchart LR
  subgraph SRC["源码 src/（ES Modules + 注册表插件架构）"]
    CORE["core/<br/>engine · events · audio · voice · save · quality"]
    REG["registries/<br/>MachineRegistry · ProjectRegistry · EduRegistry"]
    GEO["geo/<br/>builder · cabShell · wheel · decals · palette"]
    MACH["machines/<br/>exc · loa · drl · gar · rol · crn · (+未来新机)"]
    PROJ["projects/<br/>supermarket/ · (+未来大桥/游乐园)"]
    CITY["world/ & city/<br/>terrain · skyline · traffic · park"]
    UI["ui/ & studio/ & mobile/<br/>hud · studioDrawer · kidCards · touchControls"]
  end

  subgraph BUILD["Vite 6 构建双产物"]
    PWA["dist/<br/>PWA 静态站点（发链接/二维码直开·离线缓存）"]
    SINGLE["dist-single/index.html<br/>单文件自包含离线包（内置 three.js·双击可跑）"]
  end

  SRC --> BUILD
```

### 3.2 核心插件注册表接口

所有业务系统（AI 调度、OBB 碰撞、HUD 选机栏、移动端虚拟按键、应用内 3D 棚拍抽屉、双龄知识卡与成就）均从统一注册表读取，彻底消除硬编码：

#### `src/registries/machineRegistry.js`

```javascript
/**
 * 工程机械插件标准接口：新增任何新机械只需在 src/machines/<id>/index.js 实现并注册
 * @typedef {Object} MachinePlugin
 * @property {string} id                  // 唯一 ID，如 'exc' | 'loa' | 'pmp'
 * @property {{
 *   zh: string,
 *   kidZh: string,
 *   en: string,
 *   code: string,
 *   verb: string,
 *   massT: number,
 *   powerKw: number
 * }} meta
 * @property {{
 *   halfW: number,
 *   halfL: number,
 *   height: number,
 *   turnRadius: number
 * }} bounds                              // 供 OBB 碰撞与 A* 避障自动消费
 * @property {(THREE: any, ctx: GeoContext) => MachineRig} buildModel
 * @property {() => StudioManifest} getStudioManifest
 * @property {ControlAction[]} controlSchema // 声明式键位，同时自动生成移动端虚拟动作键
 * @property {(rig: MachineRig, env: SimEnv) => MachineController} createController
 * @property {{ kid: KidCard[], pro: ProCard[], lab: LabSpec }} edu
 * @property {{ idleHz: number, loadHz: number, sfxType: string }} audio
 */

const registry = new Map();

export function registerMachine(plugin) {
  if (!plugin?.id || typeof plugin.buildModel !== 'function') {
    throw new Error(`Invalid machine plugin: ${plugin?.id}`);
  }
  registry.set(plugin.id, plugin);
}

export function getMachine(id) { return registry.get(id); }
export function listMachines() { return Array.from(registry.values()); }
```

#### `src/registries/projectRegistry.js`

```javascript
/**
 * 建造项目蓝图插件接口：将“超市建造”解耦，为未来“跨河大桥 / 消防站 / 游乐园”预留空间
 * @typedef {Object} SiteProjectPlugin
 * @property {string} id                  // 'supermarket' | 'bridge' | ...
 * @property {string} nameZh
 * @property {{ width: number, depth: number, roadOffset: number }} siteSize
 * @property {{ center: [number, number], size: [number, number], maxDepth: number }} pitSpec
 * @property {(THREE: any, ctx: GeoContext) => BuildingGrowthRig} buildStructure
 * @property {PhaseSpec[]} phases         // P0..Pn 每阶段名称、目标方量/工量、各机角色/工位/配额
 * @property {StaticObstacle[]} statics   // 静态障碍包围盒（物理碰撞与 A* 寻路共用）
 * @property {FacilitySpec[]} facilities  // 可交互设施（塔吊、搅拌站、道闸、洗车槽等）
 */

const projects = new Map();

export function registerProject(project) {
  if (!project?.id || typeof project.buildStructure !== 'function') {
    throw new Error(`Invalid site project: ${project?.id}`);
  }
  projects.set(project.id, project);
}

export function getProject(id) { return projects.get(id); }
```

#### `src/registries/eduRegistry.js`

```javascript
/**
 * 双龄科普与交互实验注册表
 * @typedef {'kid' | 'pro'} EduAgeMode
 * @typedef {Object} KidCard
 * @property {string} id
 * @property {string} machine
 * @property {string} title               // ≤8 字
 * @property {string} body                // ≤35 字，禁止抽象专业术语
 * @property {string} voiceText           // 暖声朗读口语稿（含拟声词）
 * @property {string} illustrationId      // 绘本风 2D Canvas 动图 ID
 * @property {{ question: string, options: { label: string, ok: boolean, hint: string }[] }} quiz
 * @property {{ id: string, name: string }} sticker
 */
```

### 3.3 统一程序化建模库 `src/geo/builder.js`

取代目前在 6 个 `mach-*` 与 6 个单机专页里重复复制 12 遍的 `extrude/cyl/hose/merge/decal` 函数，并新增高精度原语：

- `extrudeBevel(THREE, pts, len, bevel, axis)` / `taperAlong(geo, axis, ratio)`：带圆角倒角的异形截面拉伸与锥度变形。
- `lathePart(THREE, profilePts, segments)`：用于回转体（弧面排气管消音器、轮胎胎肩倒角、深凹轮毂盘、搅拌站锥斗、警示灯罩）。
- `buildCabShell(THREE, spec, mats)`：**通用真实镂空驾驶室生成器**——废弃实心方块套玻璃块的错误做法，改为「下围裙板 + 独立 A/B/C/D 倾斜立柱 + 弧面车顶 + 独立外贴防眩玻璃窗片 + 内部座椅 / 方向盘 / 双先导操纵杆 / 仪表台」，彻底杜绝玻璃被车身吞没与方块感。
- `buildDetailedWheel(THREE, spec, mats)`：支持胎肩倒角、立体花纹凸块、凹陷轮辋、轮毂盖、8 颗螺栓头及 **重卡后桥并装双胎（Dual Tires）**。
- `bakeAndMerge(THREE, bucketParts)`：按材质分桶合并并烘焙顶点色，确保单机细节大幅提升的同时 draw calls 保持受控。

### 3.4 保留与自动化的硬约束（`npm run lint:rules`）

以下 v1.x 美术与科学底线全部继承，并在 v2.0 升级为自动化构建前校验闸门：
1. **调色板纪律**：全项目颜色统一从 `src/geo/palette.js`（24 键 `PALETTE`）取色；除调色板定义处外，禁止 JS 与 CSS 出现 `#RRGGBB` / `#RGB` 硬编码字面量。
2. **零方块基元**：全域 `BoxGeometry` 计数必须为 **0**（箱形件统一走 `extrudeBevel` / `CylinderGeometry` / `LatheGeometry` / `TubeGeometry`）。
3. **零外部资产**：零外部贴图、模型、音频文件或字体；所有材质贴标由 `CanvasTexture` 程序化生成，音效由 WebAudio 合成，语音由 `speechSynthesis` 驱动。
4. **光源约束**：主游戏场景严格 **2 光源**（1 平行光 + 1 半球光）；应用内 3D 棚拍抽屉允许 **3 点棚拍光**（主平行光 + 轮廓平行光 + 半球光）。
5. **科普底线**：所有进阶工程参数标注 `src: 教学简化` 或经验值，严禁编造国家/行业标准号（GB/JGJ/ISO）或真实商业厂商型号。

---

## 4. 六大核心模块详细改造规格

### Module A：六台工程机械高精度统一重塑（优化点 1）

> 主游戏场景与 3D 棚拍图鉴抽屉 100% 复用 `src/machines/<id>/model.js` 同一模型；单机 `BoxGeometry = 0`，主场景新增 draw calls `≤ 35`。

1. **压缩式垃圾车 `gar`（头号修复 + 全面重塑）**
   - **修复车头玻璃缺失**：改用 `buildCabShell` 搭建平头重卡驾驶室——大前倾外露全景前风挡（带黑色胶条窗框与双雨刮）、左右带下沉观察窗车门（透视可见内部座椅与方向盘）、多横条前脸进气格栅、内凹双圆/矩形大灯组、防滑登车踏步、双臂主镜+补盲镜。
   - **底盘与轮胎**：后双桥升级为 **并装双胎**（每侧 2 只轮胎留出轴间缝隙）+ 弧形挡泥板 + 侧面防钻护栏 + 柴油箱/储气罐/蓄电池箱。
   - **压缩厢体与后装器**：弧顶流线型绿色密封厢体 + 侧壁加强肋 + 顶部导流槽；尾部后装料斗配液压锁紧钩、双垃圾桶翻转挂架与翻桶机械臂、清晰可见的斜置滑板+刮板压缩机构、尾部作业扶手与踏脚板。
2. **轮式装载机 `loa`**
   - 6 柱透明全景驾驶室（内部可见方向盘与悬浮座椅）+ 车顶防滚护架与工作灯栏；
   - 阶梯溜背式后机罩（带侧向散热百叶、蘑菇头空气预滤器、斜置排气管、两侧登车斜梯）；
   - 中部双耳板铰接销轴与双转向油缸清晰外露 + 弧形宽翼挡泥板；
   - 铸造型弯曲动臂 + **真实 Z 型反转连杆摇臂（Bellcrank）** + 翻斗拉杆 + 带溢料护板的 7 齿弧背宽斗。
3. **旋挖钻机 `drl`**
   - **带导轨凹槽的箱形截面桅杆** + 顶部天车滑轮架 + 双股钢丝绳；
   - 动力头增加左右双立式液压马达、散热翅片箱体与滑靴导架；
   - 方截面伸缩摩阻钻杆（带锁销凸棱）+ 螺旋叶片钻斗与合金截齿 + 底部钢护筒与导向圈；
   - 独立推拉门全景驾驶室（带顶部 FOPS 防落物格栅）+ 后部外露双卷扬滚筒（缠绕钢丝绳）+ 履带护板。
4. **单钢轮振动压路机 `rol`（彻底消除与装载机的同质感）**
   - 专属**低矮大斜率溜背后机罩**（强化压路机视野特征）+ 后置弧形散热格栅与警示条；
   - 前钢轮总成新增可见 **偏心激振箱端盖、6 颗橡胶减振块、厚重叉形前车架横梁、前后刮泥板与洒水喷淋管**；中铰接采用十字万向摆动节；
   - 独立弧顶全景驾驶室 + 登车踏板全包围护栏 + 后轮深人字花纹工程轮胎。
5. **全地面汽车起重机 `crn`（修复上下双驾驶室玻璃 + 精密伸缩臂）**
   - **下车驾驶室**：`buildCabShell` 重建低矮宽体多轴越野底盘驾驶室（双片斜前风挡+雨刮+前格栅大灯+双后视镜+登车梯）。
   - **上车操作室**：补齐原先完全缺失的上车玻璃，打造起重机标志性的 **可仰视带天窗全景操作室**（内置座椅与双联动操纵杆）。
   - **底盘与支腿**：4 轴 8 轮独立轮拱 + 花纹甲板走道 + 工具箱；支腿改为 **真实两级 H 型伸缩箱 + 立式液压千斤顶 + 底部支撑垫板**。
   - **主臂与吊钩**：多节嵌套八边形/U 形渐变伸缩臂（带节间耐磨滑块与销孔）+ 臂头多滑轮组 + 4 股钢丝绳穿绕 + 黄黑警示条滑轮吊钩组与锻造 C 型钩。
6. **挖掘机 `exc`**
   - 迁移至统一建模库，保留全套高分几何与七件铲斗，补齐透视可见的驾驶室座椅与双先导手柄、顶部 FOPS 防护网与履带引导轮张紧器。

---

### Module B：占工地近半面积的现代大型商超与工地扩容（优化点 2）

#### 1. 工地扩容与总平面布局（`76 × 72 m`）

工地由 `64×64m` 扩至 **`76×72m`**（周边道路外推至 `±43.5m`），大型商超综合体占有效工地面积 **~45%–50%**：

| 区域坐标 (`x`, `z`) | 功能分区 | 占地尺寸 / 说明 |
|---|---|---|
| `(-16..+22, -28..-6)` | **大型商超主营业厅** | **`38 × 22 × 8.5m`**（`836 m²`），核心 P0–P7 生长地标 |
| `(+22..+30, -24..-10)` | **东侧冷链卸货月台** | **`8 × 14m`**（`112 m²`），抬高月台 + 3 扇卷帘门 + 橡胶防撞块 |
| `(-16..+22, -6..+8)` | **门前广场与停车区** | **`38 × 14m`**（`532 m²`），P0–P3 供作业，P6–P7 建 14 车位 + 光伏充电棚 + 购物车亭 |
| `(-34..-20, -28..-12)` | **西北临建区** | 双层项目部办公板房 + 钢筋加工棚 |
| `(+24..+35, -30..-18)` | **东北建材设备区** | 场内塔吊 + 双罐混凝土搅拌站 |
| `(-35..-20, -6..+24)` | **西侧清运主通道** | 主大门道闸 + 洗车槽 + 垃圾车清运线 |
| `(+20..+35, -4..+26)` | **东南施工与吊装区** | 旋挖钻机桩基区 + 汽车吊钢构堆场 |

#### 2. 现代商超建筑立面与室内透视细节
- **主立面（南向面对玩家默认视角）**：`16 × 6.8m` 双层挑高玻璃幕墙中庭 + `20 × 4.8m` 大跨度悬挑钢桁架入口雨棚（暖木色格栅吊顶 `RUST/YELLOW_DK` + V 型斜支撑柱）+ 集成式高位门头灯箱招牌（`鲜达超级大卖场 · FRESH MART`）。
- **透视室内场景**：透过通透幕墙可见 **6 排双面商品货架、后墙生鲜冷柜、5 条带扫描台的收银通道、顶部采光天窗与分区吊挂导视牌**。
- **侧立面与屋顶**：复合浅灰外墙板 + 竖向金属遮阳百叶破除大墙面单调感；屋顶女儿墙后隐藏大片蓝色太阳能光伏阵列与 4 台大型 HVAC 空调机组。
- **门前配套广场**：14 个标准划线停车位、中央抬高人行步道与斑马线、带光伏顶棚的新能源充电位、2 座玻璃顶购物车归还亭、绿化花坛与入口导视牌。

#### 3. P0–P7 同步生长与 AI 路线联动
- **P0**：`38×22m` 完整大轮廓放线灰线、角桩与围挡；
- **P1**：在完整大轮廓内开挖分层放坡大基坑（含集水井与临边护栏）；
- **P2**：基坑内打设 `4×7 = 28` 根承重灌注桩与钢筋笼；
- **P3**：浇筑大跨度基础筏板与东侧卸货月台混凝土基座；
- **P4**：吊装 7 跨门式钢柱网、22m 跨度钢屋架桁架与入口大悬挑骨架；
- **P5**：封闭外墙百叶、双层玻璃幕墙、室内货架收银台与 3 扇卸货卷帘门；
- **P6**：铺设门前 14 车位广场、人行道、充电雨棚与购物车亭；
- **P7**：点亮门头招牌与室内灯带，展开气球拱门、彩旗、停满访客车辆与顾客群；
- 同步更新 `AI_ZONES`、`AI_STATICS` 与 `AI_PHASE_JOURNEYS`，保障 6 机在扩容后的工地内顺畅会车、A* 绕避新大基坑零卡死。

---

### Module C：周边街区精细化与立体交通车辆（优化点 3）

1. **周边街区去“模糊方柱化”**
   - 替换单贴图方柱为 **4 类街区建筑原型**：
     1. 一层底商+公寓型（落地玻璃橱窗 + 彩色遮阳篷 + 门头灯箱 + 楼上窗框/空调外机位/阳台护栏）；
     2. 现代错层玻璃办公楼（竖向铝板线条 + 退台屋顶设备间）；
     3. 暖色调斜坡屋顶社区住宅（飘窗 + 屋顶瓦楞线）；
     4. 街角便利店/咖啡亭（弧形拐角玻璃 + 外摆遮阳伞）。
   - 配齐 **3 套 `512×512` 程序化建筑立面图集**；在东南/西北街角增设 **2 处社区口袋公园**（多层树冠乔木、弯曲步道、木长椅、凉亭）；优化带站牌公交亭与人行道缘石坡道。
2. **行驶车辆立体化与圆弧平滑转弯**
   - 升级 **6 类多部件立体车型**：`sedan`（三厢轿车）、`hatch`（两厢车）、`suv`（越野 SUV）、`taxi`（双色顶灯出租车）、`bus`（城市公交车）、`van`（厢式配送货车）。
   - **立体造型**：车厢上半部（Greenhouse）收窄至车身宽度的 `84%` 形成立体肩线，前后风挡真实双轴倾斜；配独立内凹轮拱、4 只带银色轮毂的 **旋转轮胎**、前后保险杠、进气格栅、后视镜、头灯及 **随减速/等红灯变亮的红色刹车尾灯**。
   - **丝滑过弯**：将 `ctCarPose` 直角路网升级为 **5.5m 半径圆角圆弧路径**，车辆在十字路口沿弧线自然旋转车身拐弯，彻底消除 90° 瞬间跳变。

---

### Module D：面向 5 岁儿童的知识卡与贴纸系统（优化点 4）

1. **双龄模式一键切换（默认 `👶 萌娃启蒙版`）**
   - 顶部与图鉴抽屉内提供醒目切换开关：`👶 萌娃启蒙 (4-7岁)` ↔ `🎓 工程原理 (进阶)`。
   - 进阶模式完整保留原 18 张原理卡的科学深度与 `src: 教学简化` 口径。
2. **萌娃版 18 张卡片编写规范**
   - 标题 **≤8 字**，正文 **≤35 字**，严禁出现 `kPa`、`MPa`、`偏心激振`、`力矩`、`阻尼` 等抽象术语；全部采用拟声词与生活比喻：
     - **挖机**：履带 = 「宽宽大铁鞋（踩软泥不陷脚）」；动臂斗杆 = 「弯胳膊大勺子」；分层开挖 = 「楼梯式挖坑才安全」。
     - **装载机**：铰接转向 = 「会弯腰的小能手（肚子中间拐弯）」；举斗行车 = 「抱重物要贴着肚子走」。
     - **旋挖钻机**：防塌孔 = 「给大柱子打深脚印，遇到沙子要轻点钻」。
     - **垃圾车**：推板压缩 = 「大胃王压压板，把垃圾压扁能多装一倍」。
     - **压路机**：振动与过压 = 「嗡嗡压平平，压太多次地面会裂开哦」。
     - **汽车吊**：力矩与支腿 = 「伸直胳膊拎大西瓜会累，先撑好 4 条大铁腿才不摔倒」。
3. **儿童友好交互体验**
   - **绘本风 2D Canvas 趣味动图**：大雪鞋 vs 细高跟踩泥对比动画、小人拎西瓜力臂动画、纸箱被压扁动画、4 条铁腿撑地动画（点击画面元素可触发音效与反馈）。
   - **自动暖声语音朗读**：打开卡片自动柔和朗读（附大号 `🔊 再听一遍` 按钮），不识字的孩子也能自主玩懂。
   - **「小工程师猜猜看」与贴纸册**：每张卡附带 1 道 2 选 1 图文趣味问答，答对触发星星飞落特效并点亮 **「小小建造师贴纸册」(0/18)**。
   - **2D 小实验萌娃护航**：保留底层科学模型，但在萌娃模式下替换为超大滑块手柄、大号表情状态灯（😊稳稳的 / 😰晃晃悠悠 / ⚠️快停下）和语音播报结论。

---

### Module E：移动端操控、GPU 分级与 PWA 分享（优化点 6）

1. **Vite 双产物打包与微信/手机分享**
   - **主产物 `dist/`（PWA 静态站点）**：接入 `vite-plugin-pwa`（Service Worker 缓存全量 JS/CSS/WebGL 核心资源，断网仍可重开）、`manifest.webmanifest`（全屏横竖屏体验）、OpenGraph 分享标题/简介/图标（微信发送链接自动生成卡片）。托管至 **Cloudflare Pages / GitHub Pages** 后生成固定短链与二维码，手机微信/Safari 扫码秒开。
   - **辅产物 `dist-single/index.html`**：接入 `vite-plugin-singlefile`，构建单一零外部依赖 HTML（内置 `three.js`），供离线存档或本地双击备份。
2. **手机端触控交互与双方向布局**
   - **沙盘态手势**：单指拖动旋转、双指捏合缩放 + 双指平移、轻点机械弹出大按钮操作栏（驾驶 / 看图鉴 / 看任务）、轻点地面下达施工指令。
   - **驾驶态虚拟操控台**：左侧浮动虚拟摇杆（前进/后退/转向+死区防误触）；右侧根据当前机械 `controlSchema` 动态生成 3–4 个 `≥48×48px` 大号圆形动作按钮（支持 `navigator.vibrate` 轻震动反馈）。
   - **横竖屏自适应与安全区**：全面适配 `env(safe-area-inset-*)`；横屏模式主打沉浸驾驶（3D 视口占比 >80%）；竖屏模式方便单手带娃观摩、听萌娃知识卡与逛 3D 图鉴抽屉。
   - **应用内全屏 3D 图鉴抽屉**：点击「图鉴与解剖」在当前页面内切换至 3D 棚拍视图（期间自动暂停主工地渲染释放显存，关闭毫秒恢复），彻底规避微信/iOS 弹窗拦截。
3. **移动端 GPU 三档自适应画质**

| 画质档位 | 默认适配设备 | DPR 上限 | 阴影贴图 | 后期描边 | 街区车辆 / 粒子上限 |
|---|---|---|---|---|---|
| **高配** | PC / Mac / iPad Pro | `2.0` | `2048²` | 开启（全分辨率） | 18 辆 / 220 槽 |
| **均衡（手机默认）** | 主流 iPhone / 中高端安卓 | `1.5` | `1024²` | 开启（半分辨率） | 12 辆 / 120 槽 |
| **流畅（省电/旧机）** | 入门安卓 / 微信低内存 WebView | `1.25` | `512²` | 关闭 | 8 辆 / 60 槽 |

---

## 5. 下月 6-Wave 分期执行路线与验收标准

| 阶段 | 核心交付 | 依赖 | 阶段验收门槛 |
|---|---|---|---|
| **Wave 0**<br>工程底座与注册表 | 初始化 `package.json` + Vite 6（PWA + singlefile 双构建）、`src/` 目录、三大 Registry、`src/geo/builder.js`；将 v1.7 功能无损迁移跑通。 | 无 | `npm run build` & `build:single` 均 0 报错；14/14 功能回归全绿；1 个 Mock 新机械零改核心引擎成功挂载 HUD 与物理。 |
| **Wave 1**<br>六机高精度统一重塑 | 修复 `gar`/`crn` 上下车透明玻璃；全面重塑 `gar`/`loa`/`drl`/`rol`/`crn` 并补强 `exc`；上线应用内 **3D 棚拍图鉴抽屉**（复用唯一模型）。 | Wave 0 | 6 机近景 3/4 实拍透明玻璃+内饰清晰；`BoxGeometry = 0`；单机 draw call ≤ 35；棚拍与主场景造型 100% 一致。 |
| **Wave 2**<br>大型商超与工地大扩容 | 工地扩至 `76×72m`；新建 `38×22×8.5m` 现代玻璃幕墙大卖场 + `38×14m` 广场停车 + `8×14m` 东侧月台；重校 P0–P7 生长与 `AI_ZONES`/`AI_STATICS`。 | Wave 0 | 全景下商超+配套占有效工地 ~45%–50%；P0→P7 生长零穿模；6 机 A* 绕避新大基坑零卡死。 |
| **Wave 3**<br>街区建筑与立体丝滑交通 | 上线 4 类街区建筑 + 3 套立面图集 + 2 处口袋公园；升级 6 类立体车型（下宽上收/真轮拱/旋转轮/刹车灯）与 5.5m 圆弧平滑转弯。 | Wave 2 | 近景车辆无方块感、过弯丝滑无 90° 跳变；总 draw calls 桌面 ≤ 340 / 手机均衡档 ≤ 260。 |
| **Wave 4**<br>5 岁儿童知识卡与贴纸册 | 实装 `👶 萌娃版` / `🎓 进阶版` 切换；重写 18 张低龄卡片 + 绘本风 2D 动图 + 自动暖声朗读 + 「猜猜看」与 18 枚贴纸册 + 2D 实验萌娃面板。 | Wave 1 | 萌娃版正文全 ≤35 字且无高深术语；朗读清晰；贴纸存档可靠；进阶模式保留全部科学曲线。 |
| **Wave 5**<br>手机操控、PWA 与全端终验 | 实装虚拟摇杆/动态动作键、横竖屏响应式布局、GPU 三档画质；配置 PWA 离线缓存 + 微信分享元信息 + 单文件打包；全端真机验收。 | Wave 1–4 | Chrome 模拟 `844×390` 横屏与 `390×844` 竖屏零重叠可驾驶全 6 机；断网 PWA 可重开；真机微信/Safari 实测通过。 |

### 自动化验收与真机清单
- **静态规则校验 (`npm run lint:rules`)**：检查全域 `BoxGeometry === 0`、调色板外十六进制 `=== 0`、主场景光源 `=== 2`、棚拍光源 `=== 3`、萌娃卡片正文 `≤ 35` 字、进阶卡片 `≤ 120` 字且含 `src: 教学简化`。
- **多视口渲染与零报错探针 (`./ops/verify-v2.sh`)**：Headless Chrome 抓取桌面 `1280×720`（P0/P4/P7/街区/6机棚拍）及移动端 `844×390` 横屏 / `390×844` 竖屏截图，断言 `console.error === 0`、`uncaught === 0` 且 draw calls 在预算内。
- **真机与亲子验收**：部署至 Cloudflare Pages / GitHub Pages 后，用微信扫码与 iOS Safari / Android Chrome 实测加载、手势、虚拟摇杆驾驶与断网离线重开，并请 5 岁左右儿童试玩萌娃知识卡与猜猜看交互。

---

## 6. v1.7.0 现存 17 项 Bug / 穿模 / 异常行为与冗余清零输入（强制门禁）

以下为对 `v1.7.0` 代码库（[game/index.html](../game/index.html) 及 `game/machines/*.html`）逐行审计得出的真实缺陷清单。**v2.0 各 Wave 验收必须将对应条目全部清零**，严禁靠外围补丁遮掩底层缺陷。

### 6.1 模型穿模与静态碰撞缺口（#1–#5）

| 编号 | 缺陷现象与代码位置 | 根因说明 |
|---|---|---|
| **#1** | **垃圾车/起重机车头玻璃缺失或穿模**<br>（`game/index.html` `L3883-3885`、`L4400-4426`、`L4669`；`machines/gar.html`、`machines/crn.html`） | `GAR_CAB_GLASS`（宽 `2.02`）与 `CRN_CAB_GLASS`（宽 `2.02`）完全被外层实心 `CAB_BODY`（宽 `2.12`）吞没；`REGION: detail` 外贴的 `extGlass` 因绕底边前倾旋转仍缩进车鼻内；`crn` 上车操作室更是完全没有玻璃对象。 |
| **#2** | **6 处构筑物缺碰撞箱 & 超市/办公楼轮廓超出碰撞体**<br>（`game/index.html` `L1292`、`L1570-1804`、`L2465-2469`） | `P_CFG.STATICS` / `AI_STATICS` 漏掉了 `SITE_YARD`（堆场）、`REBAR`（钢筋棚）、`SITE_PARK`（停车场）、旗杆、门柱/闭合道闸、基坑护栏；同时超市入口雨棚/购物车亭/脚手架/东侧月台以及项目经理部外挂楼梯均超出既有静态 AABB 之外，车辆可直接穿过。 |
| **#3** | **斜坡/坑边轮胎与履带插土穿模**<br>（`game/index.html` `L2672`、`L2689`） | `physResolveCollisions` 每帧强制把非挖机 5 机的 `rotation.x/z` 覆写为纯撞击抖动量 `b.jx/jz`（直接抹平四轮接地算出的坡度 `pitch/roll`），紧接着又用底盘中心单点 `groundY(x, z)` 覆盖 `groundLoader/groundGar/groundRol` 的多轮防穿地 `Math.max(...hy)` 高度。 |
| **#4** | **可互动小道具被撞后穿入建筑内部**<br>（`game/index.html` `L1806-1832`） | `prStepProps` 仅对锥桶/木箱/碎石做了 `±30.5m` 围挡钳制，完全未对超市、项目部、搅拌站等静态建筑做碰撞排斥，道具被撞飞后会直接嵌入墙体。 |
| **#5** | **起重机支腿油缸拉扁且无碰撞扩展**<br>（`game/index.html` `L4402-4408`、`L4526`） | `CRN_OUTRIGGERS` 通过整体 `scale.set(1 + crnSt.outriggers * 0.9, 1, 1)` 水平拉伸，把立式液压千斤顶也拉成椭扁柱，且支腿展开后不更新 `HULLS.crn`，其余车辆会直接穿过支腿。 |

### 6.2 异常轨迹与 AI / 物理打架（#6–#10）

| 编号 | 缺陷现象与代码位置 | 根因说明 |
|---|---|---|
| **#6** | **全局 AI 强制拖拽与机器自身运动学打架（横滑漂移）**<br>（`game/index.html` `L5315-5363`） | `aiEnforceZones` 在每帧直接修改 `rig.root.position.x/z` 把机器拉回区位中心或沿转场航点拖拽，与各机自带 `stepLoaAI` / `stepGarAI` / `stepRolAI` 拔河，导致轮胎不转横滑、甚至在 `drl` 下钻或 `crn` 撑支腿作业时强行拖走车身。 |
| **#7** | **航点落入基坑避让区 & A\* 超步直线穿坑穿楼**<br>（`game/index.html` `L4884`、`L4907`、`L5029`） | `P1 exc` 工位 `wp: [3.2, -5.8]` 距 `AI_PIT_ZONE (8.5, -6.0, r=5.5)` 仅 `5.30m`，直接落在禁止区内部；`aiFindPath` 搜索超过 `1400` 步时直接返回起点→终点两点直线，导致机械直线穿坑穿墙。 |
| **#8** | **街区车辆路口 90° 瞬间跳变且无交叉口冲突避让**<br>（`game/index.html` `L2215-2219`） | `ctCarPose` 采用分段正方形折线，车辆经过四角 `s=1,2,3,4` 时车头朝向从 `0` 瞬间跳变 `90°`；内/外环与交叉口缺少净空判定，极端相位下会出现擦碰穿插。 |
| **#9** | **0 血停机 `stopped` 与降级 `degraded` 死代码未生效**<br>（`game/index.html` `L2691-2697`） | `physStepHealth` 计算了 `hp <= 0` 停机 30 秒维修与 `<60` 降级状态，但 6 台机械的控制步进循环均未读取 `stopped / degraded`，0 血冒黑烟依然能全速运行与作业。 |
| **#10** | **撞墙泄速 `onWallHit` 仅 1 机实现，其余 5 机反复反弹**<br>（`game/index.html` `L2645`、`L4056`） | 仅 `mach-gar` 实现了 `onWallHit`，其余 5 台机械撞上静态障碍后自身驱动速度 `v` 未清零/衰减，每帧持续往墙内推进又被 SAT 推出，产生高频鬼畜抖动。 |

### 6.3 隐蔽逻辑、输入与渲染 Bug（#11–#15）

| 编号 | 缺陷现象与代码位置 | 根因说明 |
|---|---|---|
| **#11** | **弹窗期偷切接管 & 切机/失焦后卡键自走**<br>（`game/index.html` `L3459/3765/4042/4299/4550`、`L7086`、`L7244`） | `boot` 对 `Digit1–6` 在弹窗 `isBusy()` 时只 `return` 未拦冒泡，5 台机器各自挂在冒泡阶段的 `keydown` 仍会收到按键把机器偷偷切成 `PLAYER`；且各机私有 `keys` 在 `btTakeover`/`btRelease` 和窗口 `blur` 时未被清空，容易松不开方向键无限乱跑。 |
| **#12** | **驾驶室第一人称视角切机导致车壳遮挡黑屏**<br>（`game/index.html` `L5847-5859`、`L7093`） | 在 `KeyC` 驾驶舱模式下按 `Digit1–6` 切换机械时，`btTakeover` 未通知 `inspect` 刷新 `inSetCabMask`，导致旧机外壳残留隐藏、新机外壳未隐藏直接挡住第一人称镜头。 |
| **#13** | **高分屏后期模糊 & 开局第 1 帧必触发误降级**<br>（`game/index.html` `L5525`、`L5546-5549`） | `rnSt.rt` 未乘 `devicePixelRatio` 导致 Retina/手机高分屏渲染糊化；`rnCheckPerf` 的降级阈值停留在早期 `calls > 220`，而 v1.7.0 默认即达 `313` calls，导致开局第 1 帧就无条件触发降级把阴影砍成 `512²`。 |
| **#14** | **操作态 `InstancedMesh` 材质未配对导致明暗割裂**<br>（`game/index.html` `L5453`） | `rnScanPairs` 显式跳过了所有 `InstancedMesh`，切换到操作态（Standard 光照）时，履带板、斗齿、吊车轮胎、街区车辆与树木仍停留在 Toon 材质，与机身产生明显断层。 |
| **#15** | **读档未完整还原现场状态**<br>（`game/index.html` `L285-316`） | `loadSlot` 仅恢复阶段号、工量、卡数、血量与坐标，未保存/还原地形挖填高度场、`AI_PHASE_JOURNEYS` 单机配额及当前速度，读档后可能出现机器悬空/埋土或阶段进度不同步。 |

### 6.4 冗余与技术债清理（#16–#17）

| 编号 | 冗余 / 技术债描述 | 处理方式 |
|---|---|---|
| **#16** | **`EM.core.startLoop` 10+ 层猴子补丁隐式链**<br>（`core`/`world`/`phys`/6 机/`props`/`city`/`ai`/`render`/`inspect`/`score`） | 改为显式、确定性的统一固定步长调度管线（`EngineScheduler`），彻底消除加载顺序依赖与重复计时。 |
| **#17** | **12× 重复建模函数、8 处硬编码表与残留历史代码**<br>（`L1253`、`L3337/3671/3937/4213`、`L7137-7139`） | 清理 `±56/58/61` 与 `±29.5` 冲突的多重边界钳制；消除 `world.init()` 暴删所有 `PlaneGeometry` 的隐患及 `boot` 冗余 40×40 占位地面；由 `MachineRegistry`/`ProjectRegistry` 与 `src/geo/builder.js` 一体化替代。 |

### 6.5 v2.0 必须落地的 6 条架构防线 & 清零归属表

1. **统一固定帧物理管线**：废弃 10+ 层 `startLoop` 补丁，每帧严格按 `① 统一输入（含 blur 清零与弹窗门控）→ ② AI/手操算期望速度 → ③ 多轮接地与 OBB 碰撞解算 → ④ 物理限位与姿态合成（保留多轮坡度 `pitch/roll`）` 执行。
2. **单一静态障碍数据源（Single Source of Truth）**：所有建筑、堆场、门柱、围栏、基坑的视觉尺寸与碰撞体均从 `ProjectPlugin.statics` / `pitSpec` 自动生成，道具 `prStepProps` 与 A* 寻路共用同一张障碍图；A* 超步不得直连穿墙，改为折返至最近可达安全点。
3. **AI 只输出意图、禁止强制平移**：废除 `aiEnforceZones` 直接改坐标的做法；新增 `immobileDuringWork` 状态锁（旋挖下钻/吊车撑支腿时禁止外力/AI 拖拽），移动统一由各机自己的轮式/履带动力学驱动。
4. **真实镂空驾驶室 + 切机同步遮罩 + 动态支腿 OBB**：全 6 机由 `buildCabShell` 建模确保透明窗框与内部座椅可见；支腿采用机械级分段伸缩而非 `scale.x`，并同步扩展碰撞 OBB；切机即刷新 `inSetCabMask` 与清零输入键位。
5. **现代渲染与真实帧率驱动降级**：`WebGLRenderTarget` 同步 `DPR`；废弃 `calls > 220` 硬阈值，改为按过去 60 帧实测 FPS 触发三档画质平滑降级；将 `InstancedMesh` 纳入双材质配对体系。
6. **车辆圆弧平滑轨迹 + 全状态存档**：街区车流改为圆角路径（`R = 5.5m`）+ 十字路口净空避让；存档支持序列化增量地形变化与各机 `journey` 配额。

| 清零 Wave | 必须关闭的缺陷编号 |
|---|---|
| **Wave 0**（工程底座与注册表） | `#9`, `#10`, `#11`, `#12`, `#15`, `#16`, `#17` |
| **Wave 1**（六机重塑与 3D 抽屉） | `#1`, `#5`（及统一 `model.js` 去重） |
| **Wave 2**（大型商超与工地扩容） | `#2`, `#3`, `#4`, `#6`, `#7` |
| **Wave 3**（街区与立体交通） | `#8`, `#13`, `#14` |

### 6.6 流程效率与省 Token 执行纪律

结合 v1.0–v1.7.0 复盘教训，v2.0 迭代强制遵守以下 5 条提效规范：
1. **单文件瘦身**：`src/` 下每个模块控制在 `150–400` 行，主游戏与 3D 棚拍共享唯一模型，杜绝 7 文件重复改动。
2. **短会话闭环**：**1 个 Wave = 1 个独立新会话**（必要时使用 `/compact`），禁止单会话连续续跑 10+ 轮引发上下文遗忘或回滚覆盖。
3. **样板先行再铺开**：重大视觉/文案改造（如 `gar` 精修、`38×22m` 超市白模、2 张萌娃样板卡）先出 1 份样板确认方向，再批量铺开其余部分。
4. **验收分层省视觉 Token**：规则（`BoxGeometry`/色板/字数）与逻辑（OBB/A*/进度/存档）全部用毫秒级 Node 单测验证；Headless Chrome 截图仅在每个 Wave 收尾集中执行。
5. **克制使用多 Agent 并发**：默认单 Agent 按模块推进；仅在多个完全无冲突的独立目录并行时才拆子任务，避免多份上下文重复计费；日常只维护 1 份 `PROGRESS.md`。

---

## 7. 下月开工快捷启动提示词

下个月开启新会话准备实施 **Wave 0** 时，可直接发送以下指令：

> 请阅读 `docs/PLAN_v2.0.md`（含第 6 节的 17 项缺陷清零清单、6 条防线与省 Token 纪律）和 `.agents/rules/00-project.md`，我们正式启动 **v2.0 Wave 0（工程底座与注册表架构）**：初始化 Vite 6（PWA + singlefile 双构建）、`src/` 模块目录、`MachineRegistry / ProjectRegistry / EduRegistry`、统一固定帧管线（清零 `#9/#10/#11/#12/#15/#16/#17`）和统一建模库 `src/geo/builder.js`，并将当前 `game/index.html` 的 v1.7.0 逻辑无损迁移跑通。先列出实施步骤再动手。
