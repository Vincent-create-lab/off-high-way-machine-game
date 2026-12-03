# 项目：工程机械·超市建造（交互式科普）v2.0

## 事实来源
- 需求规范（v1.x）：`1.1/工程机械超市_REQUIREMENTS_v1.1.3.md`（需求用 ID 指代，如 `R-VIS-11`、`R-MACH-EXC-03`）。
- v2.0 升级规划：`docs/PLAN_v2.0.md`（含第 6 节 17 项缺陷清零清单、6 条防线与省 Token 纪律）。
- 进度：`PROGRESS.md`，每轮结束由 Agent 追加更新。
- 产物：
  - v2.0 模块化源码：`index.html` + `src/`（Vite 6 + 本地 `three@0.170.0`），构建双产物 `dist/`（PWA 静态站点）与 `dist-single/index.html`（单文件自包含离线包，`file://` 双击可跑）。
  - v1.7.0 只读归档基线：`game/index.html` 与 `game/machines/*.html`（保留对照，不再修改）。

## 硬约束（违反即返工，由 `npm run lint:rules` 自动校验）
1. 零外部运行时依赖与零外部资产：`three@0.170.0` 本地打包；几何程序化、无贴图文件、无音频文件；音效用 WebAudio 合成，图标与仪表用 `canvas` 现场画。
2. 颜色只从 `src/geo/palette.js` 的 `PALETTE` 取；除 `palette.js` 外禁止在 JS/CSS/HTML 中出现任何十六进制颜色字面量。
3. 主游戏场景光源只 **2 盏**（1 平行光 + 1 半球光），沙盘描边走后期单趟，禁止倒壳几何；应用内 3D 棚拍抽屉允许三点棚拍光（2 平行光 + 1 半球光）。
4. 全域 `BoxGeometry` 计数必须为 **0**（箱形件统一走 `extrudeBevel` / `CylinderGeometry` / `LatheGeometry` / `TubeGeometry`）。
5. 未实现处写 `throw new Error('TODO: <需求ID>')`；禁止空函数、禁止 `// ...` 省略、禁止 `^``` ` 代码围栏。
6. 模块化瘦身：`src/` 下每个模块控制在 `150–400` 行左右，统一走 `MachineRegistry` / `ProjectRegistry` / `EduRegistry` 与 `EngineScheduler`，禁止 `startLoop` 猴子补丁。
7. 科普底线：进阶参数标注 `src: 教学简化` 或经验值，严禁编造国标/行标号或真实商业型号。

## 视觉与按需模块规则
- 机械造型与几何精度（编辑 `src/machines/*/model.js` 或 `src/geo/` 时读）：[10-mach-geometry.md](file:///Users/wanglikun/off%20high%20way%20machine%20game%20project/.agents/rules/10-mach-geometry.md)
- 科普卡片与交互实验（编辑 `src/ui/labs.js` / `src/ui/data.js` / `src/registries/eduRegistry.js` 时读）：[20-edu-labs.md](file:///Users/wanglikun/off%20high%20way%20machine%20game%20project/.agents/rules/20-edu-labs.md)
