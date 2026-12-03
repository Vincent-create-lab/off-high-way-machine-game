# ROUND 04 — 工地外细部 + 远景可见性

先读 `1.5/CONTRACT.md`。行号会漂移，用 `grep -n` 定位。颜色只用 `PALETTE`，箱体一律 `ctBoxGeo`。

## 现状
- 围挡内西南角（`x -22…-15`、`z 13…22`）是空地；东北角（`x 13…21`、`z 14…22`）也空。
- 围挡 `span` 在 `prBuildFenceAndZones`：四边 `±23.5`，大门在西侧 `z 1.8…8.2`。
- 围挡外没有电力线、没有广告牌；`env` 河道在 `x = EN_CFG.WATER_X = 172`、远山 240–330m，默认相机 `pitch 0.28` 下限下看不到。

## 任务

### 1) `REGION: props` — 材料堆场（≤ 35 行）
- `PR_CFG` 新增 `YARD: [-18.4, 17.6]`；在 `prBuildFacilities` 里建 `SITE_YARD` 组：
  - 钢管堆：3 层 × 4 根 `CylinderGeometry(0.16, 0.16, 5.2, 8)`，`RUST`，横向错位 0.35m；
  - 模板垛：6 张 `ctBoxGeo(3.2, 0.12, 1.4)` 叠放，`YELLOW_DK`，每层转 3°；
  - 砖垛：4 摞 `ctBoxGeo(1.2, 0.9, 0.9)`，`RUST_DK`，两两留 0.6m 通道；
  - 水泥袋：5 个 `IcosahedronGeometry(0.45, 0)` 压扁 0.6，`CONCRETE`。
- 全部静态，不参与 `phys` 与点选；`name` 前缀 `SITE_YARD_` 便于验收。
- 目标：新增 draw call ≤ 4（同类合并到 1 个 `Group` 不等于合并 draw，允许用 `InstancedMesh`）。

### 2) `REGION: props` — 围挡广告牌（≤ 22 行）
- 南侧围挡内侧 `z 23.2`，三块 `4.2 × 1.4m`，位置 `x = -8 / 0 / 8`，`y = 1.1`。
- 画面用 canvas 现场画（复用 `prMakeBannerMat(THREE, 512, 128, 主标题, 副标题)`）：`安全生产 人人有责`、`工程进度 60%`(数字随 `EM.score` 全局进度取整)、`招商热线 400-888-0000`。
- 面向场内（`rotation.y = Math.PI`），双面材质不需要。

### 3) `REGION: props` — 电力线（≤ 25 行）
- 西侧围挡外 `x = -27.5`，5 根电杆 `z = -20,-10,0,10,20`：`CylinderGeometry(0.12,0.18,7.2,6)`、`RUST_DK`，顶部横担 `ctBoxGeo(0.12, 0.12, 1.8)`、`IRON`。
- 两串 `THREE.Line`（`LineBasicMaterial`，`IRON`）用悬链近似：每跨取 6 段，中垂 0.6m。**这是唯一允许的 `Line`**，只挂在 `SITE_POWER` 组，不参与点选。
- 不建变压器、不做电弧特效。

### 4) `REGION: props` — 临时停车场（≤ 18 行）
- 东北角 `x 14…21`、`z 15…22`：`ctBoxGeo` 铺 0.03m 沥青板一块，画 5 条白色车位线（`UI_TEXT`，`0.08 × 4.6`）。
- 停 2 辆车：车身 `ctBoxGeo(1.8, 0.75, 4.2)` + 车顶 `ctBoxGeo(1.6, 0.55, 2.2)`，色 `STEEL` / `RUST`，车轮 4 个 `CylinderGeometry(0.32,0.32,0.22,8)`、`IRON`。
- 车位朝北，车头统一方向。

### 5) `REGION: boot` + `REGION: env` — 远景可见性 A/B（≤ 8 行）
- **A 案**：`btOrbitCam` 里 `camCtrl.pitch` 下限 `0.28 → 0.20`。
- **B 案**：`EN_CFG.WATER_X` `172 → 120`，河道、堤岸、桥、货船随之西移（这些位置都从 `WATER_X` 推导，若写死需同步）。
- 不做 C 案（不加雾外贴片）。选一个能同时看到远山轮廓与水面反光的方案，另一个方案保留为注释说明为什么不选——**不留注释就写进 PROGRESS 的"未选"栏**。
- 允许微调 `SANDBOX_CFG.fogFar` 一次，上限 +40m；改了就记录。

## 验收（必须自己跑）
```bash
wc -l game/index.html
grep -c 'BoxGeometry' game/index.html     # 0
grep -c '^```' game/index.html            # 0
grep -c "// \.\.\." game/index.html       # 0
```
- `EM.props.getStats()` 新增 `yard:1`、`boards:3`、`poles:5`、`parked:2`。
- 场景里 `SITE_YARD`、`SITE_BILLBOARD`、`SITE_POWER`、`SITE_PARK` 四个组存在（探针遍历 `scene.getObjectByName`）。
- draw call 增量 ≤ +8（对比本轮前后 `renderer.info.render.calls`）。
- 截图：`shots/v15-r04-yard.png`（相机拉到 `dist 60` 看西南角）、`shots/v15-r04-vis-a.png`、`shots/v15-r04-vis-b.png`；A/B 对比后保留选中方案的一张为 `v15-r04-vis-final.png`。
- `#err-banner` 为空。

## 禁止
- 不改围挡/大门/板房/超市的现有位置与尺寸；不与 `PR_ZONES` 六个作业区重叠（放置前先打印区域包围盒）。
- 不引入贴图文件；广告牌画面只能 canvas 现场画。
- 行数 ≤ 7,000。

## 交付
按 `CONTRACT.md` 格式回复，并把本轮一行追加到 `1.5/PROGRESS_v1.5.md`。
