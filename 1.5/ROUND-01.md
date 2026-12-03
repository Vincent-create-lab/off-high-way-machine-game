# ROUND 01 — 让 P0–P7 真正推进（进度由工作量驱动，不再由时间驱动）

你是本项目的执行 Agent。工作目录：`/Users/wanglikun/off high way machine game project`。
先读 `1.5/CONTRACT.md`（不变契约），再执行本轮任务。**只改下面点名的位置。**

## 现状（已核实，勿重复调查）
- `game/index.html` = **5,922 行**。R-A（压缩）与 R-B（设施点选）已完成，运行零报错。
- 致命缺陷：`REGION: score` 的 `phaseCfg()` 恒取 `data.phases[0]`，`pct = 100*elapsed/(targetMin*60) + bonus`，
  即**进度只随真实时间涨**，与工量、与其余 5 台机器无关；`sc.done` 置真后永不复位，
  所以全程只会过一次 P0，AI 永远停在 P1，楼体停在 2/8 级。本轮修掉这条链。

## 本轮目标（单一目标：目标链）
把「阶段进度」改成**工作量驱动、可连续过 8 个阶段**，并且玩家操作显著快于挂机。

### 1) `script#data` 的 `phases`（允许改这一段）
每项追加 `targetWork` 与 `lead`（主力机型），`nameZh` 保持不动：

| id | targetWork | lead |
|---|---|---|
| P0 | 162 | exc |
| P1 | 486 | exc |
| P2 | 378 | drl |
| P3 | 216 | rol |
| P4 | 324 | crn |
| P5 | 162 | crn |
| P6 | 162 | rol |
| P7 | 81 | exc |

### 2) `REGION: score`（主改，整块重写，目标 ≤ 95 行）
- 状态：`sc = { work:0, elapsed:0, done:false, gameDone:false, cards:Set, hits, violations, quality:88 }`。
- `phaseCfg()`：阶段序号取 **`window.EM.ai.getPhase().idx`**（真源），返回 `data.phases[idx]`。
- `score()` 返回 `{ phaseId, pct, work, targetWork, m3Dug, m3Dumped, cardsFound, elapsedMin }`，
  其中 `pct = min(100, 100*work/targetWork)`，`m3*` 仍取 `EM.machines.exc.getMetrics()`。
- `progAdd(n)`：`sc.work += n`，然后 `checkPhaseDone()`。**不再用 elapsed 算 pct**；elapsed 只保留给评分。
- `checkPhaseDone()`：`pct>=100` 时——若当前不是 P7：`sc.work=0; sc.done=false;`
  `emit('phase:done', { from: idx, to: idx+1, grade: getGrade() })`（AI 侧已有监听会把 `phaseIdx+1`）；
  若是 P7：`sc.gameDone=true; emit('game:done', { grade: getGrade() })`，并停止累计。
- 订阅：`core.on('player:process', ev => progAdd(Number(ev?.work ?? ev?.bonus) || 0))`；
  `core.on('ai:work', ev => progAdd(Number(ev?.work) || 0))`；`phase:done` 时 `syncUi` 由 ui 侧处理。
- **新增调试接口**（我会用它做无头验收，必须有）：
  `EM.score.setWork(n)`（把 work 直接设为 n 并检查完成）、`EM.score.forceComplete()`（= setWork(targetWork)）、
  `EM.score.levelFrac()`（返回 `(idx + work/targetWork) / 8`，0→1 的全局进度，供楼体分级）。
- 保留 `getGrade()` 原公式与 `recordCollision/recordViolation/setQuality/markCard/tickScore` 的对外语义。

### 3) `REGION: ai`（只允许 ≤ 20 行接线）
在 `aiStep(dt)` 里加一个累加器：每积满 1.0 工作单位就 `emit('ai:work', { work:1 })`，
速率 **0.45 单位/秒**（`aiSt.workAcc`，随 `dt` 累加）。不要改 AI 路径/任务逻辑。

### 4) `REGION: props`（只允许 ≤ 15 行）
`prSyncMarket(dt)` 改为按 `EM.score.levelFrac()*8` 连续分级：整体等级 = `frac*8`；
`bldVisible = 已完成的整级数`；当前那一级用 `scale.y` 从 0.15 平滑长到 1（保留现有 lerp 手感）。
`phaseOverride` 仍然优先（调试用）。

### 5) `REGION: ui`（只允许 ≤ 25 行）
- `#hud-phase` 文案改为：`P{idx} {nameZh} · {pct}% · 还差 {ceil(targetWork-work)} 工量`
  （空格统一用 `·`）；`gameDone` 时显示 `P7 交付完成 · 超市已开业`。
- 监听 `phase:done`：`showToast('P{from+1} 完成 · 进入 P{to+1} {nameZh}')`；
  监听 `game:done`：`showToast('全部阶段完成 · 超市交付')`。
- 顺手修一处双写：`syncUi` 里给 `#hud-mach` 写 `IDLE` 文本的那一支删掉（`REGION: mach-exc` 已有正确写入）。

## 验收（我会跑，你也要自己跑一遍静态四项）
```bash
wc -l game/index.html
grep -c 'BoxGeometry' game/index.html            # 0
grep -c '^```' game/index.html                   # 0
grep -c "// \.\.\." game/index.html              # 0
```
运行时无头探针（把页面拷到 /tmp，注入脚本后 `--dump-dom` 读 `document.body.dataset.*`；
`Runtime.evaluate` 在这个页面会超时，别用 CDP）：
- `EM.score.phaseCfg().id === EM.ai.getPhase().id`
- `EM.score.setWork(1e9)` → 阶段前进一级且 `pct` 归 0
- 连续 `forceComplete()` 8 次 → `EM.ai.getPhase().idx === 7` 且 `EM.score.isDone?.() === true`（gameDone）
- `EM.props.getStats().bldPhase` 随 work 增长而变大
- `#err-banner` 为空

## 禁止
- 不改任何 CSS / 配色 / 几何 / 音频；不动 `env`/`city`/`mach-*`/`labs`/`inspect`/`polish` 的逻辑（`mach-exc` 只允许删 ui 侧那支双写，不动机器本身）。
- 不新增依赖、不引入时间驱动的新进度、不做「跳过阶段」的隐藏逻辑。
- 行数不得超过 7,000。

## 交付
按 `1.5/CONTRACT.md` 的交付格式回复，并更新（或创建）`1.5/PROGRESS_v1.5.md` 记一行本轮。
