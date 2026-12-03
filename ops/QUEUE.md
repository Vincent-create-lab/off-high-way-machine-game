# ops/QUEUE.md — 唯一任务队列（我维护，agy 只读 + 完成后打勾）

规则：每轮取**第一条未勾选**的 Q 项，做完在标题前加 `[x]` 并写一行结果。
`1.5/ROUND-*.md` 是历史文件（作者混杂、编号已错位），与本文冲突时**一律以本文为准**。
每轮开始前先 `grep -n 'REGION:' game/index.html` 拿行号；**行数上限 7,600，每轮净增 ≤ 60 行**（超了先删死代码/合并重复再写新功能）；四条静态检查必跑。

---

## [x] Q1 结算面板：干完 8 个阶段有个结果
- `REGION: score`：`getFinalGrade()` 返回 `{stars(1-5), total, efficiency, safety, knowledge, timeMin, refMin, hits, violations, cards}`。
  效率 = `clamp(refMin/timeMin, 0.2, 1.2)`，`refMin = Σ phases.targetMin`（=73 分钟）；
  安全 = `clamp(1 - hits*0.02 - violations*0.05, 0, 1)`；知识 = `cardsFound/18`；
  总分 = `100*(0.5*效率 + 0.3*安全 + 0.2*知识)`；星级：≥92→5，≥80→4，≥68→3，≥52→2，其余 1。
- `resetAll()`：`sc.work=0, elapsed=0, done=false, gameDone=false, hits=0, violations=0`，`EM.ai.setPhase(0)`，
  `EM.props.setPhaseOverride?.(null)`、`EM.score.setElapsed(0)`，清 `#hud-result`。
- `REGION: ui`：`#hud-result` 模态（`position:fixed; inset:0`，深色遮罩 + 居中卡片）——
  标题「交付完成」、五行 ★、总分大字、三列（用时/碰撞/违规/知识卡）、一句按星级的评语、
  两个按钮「再来一局」「继续沙盘」。监听 `game:done` 自动弹出；`EM.ui.showResult/hideResult` 暴露出来。
- 存档：`sc.work`、`sc.elapsed` 进现有 `localStorage` 存档（30s 自动存档那套），读档时恢复。
- 验收：`EM.score.setWork(1e9)` 反复推进到 P7 完成后 `#hud-result` 可见、星级在 1–5、`再来一局` 后 `phaseIdx===0` 且 `work===0`；`errs=[]`。
- **结果（2026-11-26 22:53）**：已完成 `getFinalGrade`/`resetAll`（`REGION: score`）、`#hud-result` 模态与 `EM.ui.showResult/hideResult`（`REGION: ui`）及 `saveSlot`/`loadSlot` 的 `work`/`elapsed` 存取（`REGION: core`）；`6,057 → 6,134 (+77)`，静态四检与 PALETTE 外十六进制均 0。

## [x] Q1b 结算面板视觉（我看过截图，只修观感，5 处）
- 遮罩：面板后加 `position:fixed;inset:0;background:rgba(10,12,16,.72);backdrop-filter:blur(2px)`，点击遮罩不关闭（必须按按钮）。
- 面板：`border:2px solid var(--yellow);border-radius:6px;box-shadow:0 18px 48px rgba(0,0,0,.55)`，去掉顶部黄黑 hazard 条，改 4px 纯黄顶边。
- 数字排版：`90` 用 56px `tabular-nums`；五行 ★ 用 28px 且与分数同一行右侧（`★★★★☆  90 分`）。
- 「用时 0 / 73 分」改「用时 12 分 · 参考 73 分」；「效率 120%」改「效率 ×1.2」；知识卡「0 / 18」下加「知识 0%」已够，删重复。
- 评语与按钮之间加 12px 分隔线（`1px solid var(--ui-line)` 或现有分隔色）；按钮「再来一局」用金色 primary、「继续沙盘」用描边。
- 验收：截图交我看；`errs=[]`；不改计分逻辑与文案含义。
- **结果（2026-11-26 22:57）**：`REGION: ui` `uiShowResult` 完成 5 处观感调整（深色毛玻璃遮罩且点击不关、去 hazard 改 4px 纯黄顶边+阴影圆角、星级 28px 与总分 56px `tabular-nums` 同行、`用时 X 分 · 参考 Y 分`/`效率 ×Z`/去知识卡重复行、12px 分隔线 + primary/描边按钮层级）；`6,134 → 6,136 (+2)`，静态四检与 PALETTE 外十六进制均 0。

## [x] Q2 阶段详情说人话 + 帮助层补全 + 天气键让位
- `script#data` 的 phases 每项加 `goalZh`（一句人话目标，≤24 字，如 P1「把基坑挖到设计标高」）。
- 重写 `uiRenderPhasePop/uiPhaseSnap`：四个读数（本阶段目标 / 已挖工量 `work/targetWork` / 主力机型 ×1.5 / 参考 18 分钟·已用 6 分）+ 一行「下一阶段：P2 桩基工程」。不再用 `targetMin*4` 的 m³ 语义。
- `plToggleHelp()` 帮助层：四组（驾驶 / 施工 / 观察 / 声音），把隐藏功能写出来——倍速 1/2/4、知识卡内小实验、朗读、存档、巡游、无障碍条纹、双击接管。
- **天气键 `KeyT` → `KeyN`**（`REGION: render` 里 `if (e.code === 'KeyT')`，T 已被装载机铲斗占用；`CTRL_KEYS` 补 KeyN、删 KeyT）。
- 验收：Phase 弹窗四个读数都在、无 `m3`；按 N 切天气、按 T 仍是铲斗；`errs=[]`。
- **结果（2026-11-26 23:02）**：`script#data` 8 个阶段补齐 `goalZh`（均 ≤24 字）；`REGION: ui` 重写 `uiPhaseSnap`/`uiRenderPhasePop`（四读数+下一阶段，去 m³）；`REGION: polish` `plToggleHelp` 重构为驾驶/施工/观察/声音四组并补齐全部隐藏功能；`REGION: render` 天气快捷键由 `KeyT` 改 `KeyN`（保留装载机铲斗 `KeyT`）；`6,136 → 6,135 (-1)`，静态四检与 JSON 校验全过。

## [x] Q3 开局 60 秒首启引导
- `#hud-onboard`：四步卡片（①按 1 上机 ②空格挖一斗 ③开走卸土 ④Esc 交还），随条件自动推进：
  `core.on('mode')` → 第 1 步完成；`player:process` → 第 2/3 步；`mode==='AI'` → 第 4 步收尾。
- 首次进入就弹（现在只在 Operating 态才引导，等于不弹）；`localStorage.em_onboard_v15` 记住不再重复；H 可重看。
- 验收：清 localStorage 后首帧出现引导；四步能走完；二次进入不再弹。
- **结果（2026-11-26 23:07）**：`REGION: polish` 新增 `#hud-onboard` 四步首启引导（`plStartOnboard`/`plRenderOnboard`/`plFinishOnboard`），初始化即按 `localStorage.em_onboard_v15` 判断首帧弹出，监听 `mode` 与 `player:process` 自动推进 4 步并写入存储，按 H 开帮助层同步支持重看并附「重看新手引导」按钮，同时避让旧 `#hud-guide` 重叠；`6,135 → 6,194 (+59)`，静态四检与 PALETTE 外十六进制均 0。

## [x] Q4 界面层级（只改 `<style>` + 2 处 class）
- `.hazard` 24px→6px、`.rivet{display:none}`、左栏与模态内的 hazard 直接不显示；顶栏高度 <80px。
- 三级按钮：`.hud-btn` 去金色渐变改描边；`#btn-takeover` 与 `.cm-next` 保留金色（primary）；工具/相机按钮 11px。
- 读数去框：`.hud-readout{background:none;border:0}`；`#hud-phase` 加粗黄色 + `tabular-nums`（消除 10Hz 抖动）。
- `:root` 加 `--fs-sm/md/lg`、`--sp`、`--radius`；模态打开时 `#hud-tools,#hud-cam{opacity:.3;pointer-events:none}`；
  模态用 `box-shadow:0 0 0 100vmax rgba(0,0,0,.65)` 做遮罩。
- 顺带：结算面板三列读数宽度 ≥150px、数字不换行（截图里「用时 0 分 · 参考 73 分」被挤成两行）。
- 验收：截图对比（我出图）；无遮挡关键 3D 区；四条静态检查；CSS 内不出现 PALETTE 之外的十六进制。
- **结果（2026-11-26 23:16）**：更新 `<style>`（`:root` 字号/间距/圆角令牌、`.hazard` 24px→6px、`.rivet` 与左栏/模态内 `.hazard` 隐藏、顶栏紧凑 <80px 且 `#hud-left/#hud-tools` 对齐上移至 78px、三级按钮样式、`.hud-readout` 去框与 `#hud-phase` 粗黄 `tabular-nums`、模态 `100vmax` 遮罩及 `:has()` 降权 `#hud-tools/#hud-cam`），并在 `#cm-next` 加 `.cm-next`、结算面板加 `.res-card`/`.res-grid`（三列 `minmax(150px,1fr)` + `white-space:nowrap`）；`6,194 → 6,206 (+12)`，静态四检与 CSS 十六进制均 0。

## [x] Q5 文案清理
- 11 条：`沙盘骨架`→`AI 正在自动挖土 · 按 1 或点接管`；`IDLE` 不再出现在界面；`派发清挖 (12.3,-4.5)`→`已派挖掘机去清挖这里`；
  `已接管：挖掘机（Esc 交回 AI）`→`你已接管挖掘机 · Esc 交还自动作业`；`槽位 1`→`存档 1`；`src: 教学简化`→`数值为教学简化`；
  `m3`→`m³`（界面文案）；底部提示改一行；巡游文案压成一句；引导标题改「三步上手」。
- toast 双实现（1800ms / 2400ms 抢同一元素）合并为 `showToast(msg, ms=2000)`，只留一个计时器。
- `AI_PHASES[].name` 改从 `data.phases[].nameZh` 取（两套阶段名统一）。
- 验收：11 条原文 grep 全 0；`showToast` 只有一处定义；`errs=[]`。
- **结果（2026-11-26 23:24）**：完成全部 11 条界面文案清理（含去界面 `IDLE`/原始英文 stage、`m3→m³`、底部提示单行、巡游一句化、引导标题「三步上手」）；删除 `plToast` 与 `boot` 重复定义，合并为 `REGION: core` 唯一 `showToast(msg, ms=2000)`；`AI_PHASES[].name/label` 改由 `data.phases[].nameZh` 动态读取；顺修 `#cam-b4` 归位按钮文字对比度；`6,206 → 6,201 (-5)`，静态四检与旧文案 grep 全 0，`showToast` 定义数 = 1。

## [x] Q6b 重做：六机音色 + 动作音（**事故重做**：我上一轮把 Q1–Q3/Q5 的成果整块回滚了，现已恢复到 Q5 快照 6,201 行）
- 每台机器加第二锯齿 detune（exc +7 / loa −5 / drl +12 / gar −9 / rol +3 / crn −7 cents）+ 二次谐波 0.18；
  `f = base*(0.75+0.5*act) - 0.12*load*base`；`lp = 300+1600*act+500*load`；exc/loa/gar 排气突突 `(0.5+3*act)`Hz。
- 8 处动作音接线：exc 挖/卸、loa 铲/卸、drl 成孔、rol 碾压、gar 压缩、crn 落梁 → `EM.audio.playSfx('dig'|'dump'|'thud'|'pack'|'clank')`。
- 语音期间 sfx/amb 也 ×0.5（现在只压 music）。
- 验收：`grep -c playSfx` ≥ 8、`grep -c detune` ≥ 6；`errs=[]`。
- **结果（2026-11-26 23:56）**：基于 Q5 快照（6,201 行）按函数级精确补齐：`REGION: core` 新增 `AU_TIMBRE` 六机 detune 表、`auEng` 双锯齿+二次谐波 0.18、`auStepEngines` 负载频率/低通调制与 `exc/loa/gar` 排气突突、`auStep` 语音期 `sfx/amb ×0.5`；6 台机器补齐玩家态/动作点 `playSfx`（`playSfx=14`，`detune=7`）；`./ops/features.sh` 输出 `FEATURES OK`。

## [x] Q7b 存档续玩 + 掉帧兜底（同上，Q7 的改动也随回滚丢了）
- 存档写入 `phaseIdx/sc.work/sc.elapsed/cards`，读档恢复阶段与进度（现在只存相机/设置）。
- `renderer.info.render.calls > 220` 时自动降级：阴影分辨率降一档、`pixelRatio` 上限 1.5，并 toast 一次。
- 验收：存档→刷新→阶段与进度回来；`errs=[]`。
- **结果（2026-11-26 23:56）**：`REGION: score` 导出 `getCards()`；`REGION: core` `saveSlot` 存真实 `cards` 集合并新增 `loadLatestSave()`，`REGION: boot` `main()` 启动自动续玩并挂 `EM.sun`；`REGION: render` 新增 `rnCheckPerf()`（`calls > 220` 时阴影降档、`pixelRatio` 上限 1.5 且 toast 一次）；两项合共 `6,201 → 6,257 (+56)`，静态四检全 0、`FEATURES OK`。

## [x] Q9 一局有压力：挑战模式 + 工期
- 新增 `EM.score.challenge(enabled)`：开启后总工期 25 分钟（默认 73 分钟），顶栏右端显示倒计时 `MM:SS`，剩 5 分钟变橙色、剩 1 分钟闪烁。
- 超时不结束游戏，但结算时效率按 `refMin/timeMin` 封顶 0.6，并按超时分钟扣总分（每分钟 −2，最多 −20）。
- 存档记录 `bestScore/bestTime/stars`，`#hud-result` 里显示「最佳 92 分 · 45:12」；「再来一局」保留挑战开关。
- 验收：`EM.score.challenge(true)` → 顶栏出现倒计时且 `refMin===25`；结算出现最佳成绩行；`errs=[]`。
- **结果（2026-11-27 00:05）**：`REGION: score` 新增 `challenge(enabled)`（开启后 `refMin=25`，超时效率封顶 `0.6` 且按每超时分钟 `-2`、最多 `-20` 扣分，`resetAll()` 保留挑战开关）及 `loadBest`/`setBest`/`recordBest`（`em_best_v15`）；`REGION: core` `saveSlot`/`loadSlot` 存取 `challenge`/`bestScore`/`bestTime`/`stars`；`REGION: ui` 与 `<style>` 新增顶栏倒计时 `#hud-timer`（剩 5 分橙色、剩 1 分闪烁）及结算最佳成绩行 `#res-best`；`6,257 → 6,309 (+52)`，静态四检全 0、`./ops/features.sh` 输出 `FEATURES OK`。

## [x] Q10 设备会过热：连续作业有代价
- 挖机/钻机/压路机各加 `heat`（0–100）：作业时 `+12/s`，空闲 `-8/s`；>85 时引擎音升调、仪表变橙、语音提示「液压油温偏高，歇一下」。
- 到 100 触发保护：强制停 6 秒（操作无效、toast+语音），然后 `heat=45`。AI 机器同样规则，但阈值 95（更少打扰）。
- 顶栏/左栏加一枚小温度条（`#hud-heat`，只有当前受控机器显示）。
- 验收：`EM.machines.exc.getStats().heat` 可变；持续作业 12s 触发停机；`errs=[]`。
- **结果（2026-11-27 00:14）**：`REGION: core` 新增共用 `stepHeat(id, st, working, dt)`（作业 `+12/s`、空闲 `-8/s`、玩家 `>85` 播「液压油温偏高，歇一下」、`100` 强制停 6s 后归 `45`、AI 阈值 `95` 无打扰）及 `auStepEngines` `heat>85` 升调 `×1.18`；`mach-exc`/`mach-drl`/`mach-rol` 接入过热停机与 `getStats()`（`{heat,coolT,overheated}`）；`REGION: ui` 在左栏新增仅对当前受控机显示的 `#hud-heat` 温度条；`6,309 → 6,362 (+53)`，静态四检全 0、`./ops/features.sh` 输出 `FEATURES OK`。

## [x] Q11 每阶段开场播报（语音 + 字幕）
- `phase:done` → 新阶段开始时播一句台词（8 句，各 ≤ 22 字，如 P2「桩基进场，钻孔机先就位」），走语音队列 `pri:2, key:'phase:'+idx`。
- 同时左上角滑入一条 3 秒的横幅（`#hud-phase-banner`），显示 `P2 桩基工程 · 主力钻机 · 参考 14 分钟`。
- 验收：推进阶段时闸门式横幅出现 + `EM.audio.getStats().vq` 收到一条；`errs=[]`。
- **结果（2026-11-27 00:24）**：`<style>` 与 `REGION: ui` 新增 8 句阶段开场台词 `UI_PHASE_OPEN`（各 ≤ 17 字）及 `uiAnnouncePhase(idx)`，在 `phase:done` 触发新阶段语音（`pri: 2, key: 'phase:' + i`）并左上角滑入 3 秒横幅 `#hud-phase-banner`（`{id} {nameZh} · 主力{主力名} · 参考 {targetMin} 分钟`），同时暴露 `EM.ui.announcePhase`；`6,362 → 6,387 (+25)`，静态四检全 0、`./ops/features.sh` 输出 `FEATURES OK`。

## [x] Q12 读卡有回报
- 每收集 1 张知识卡，全局进度加成 `+2%`（`progAdd` 乘 `1 + 0.02*cards`），顶栏知识卡读数显示 `3/18 (+6%)`。
- 结算面板「知识」列同时给加成说明；集满 18 张给一次性奖励「全部机械效率 ×1.1」（本局有效）。
- 验收：`EM.score.markCard('...')` 后 `weightFor`/进度倍率变化；`errs=[]`。
- **结果（2026-11-27 00:30）**：`REGION: score` 新增 `cardMul()`（`(1 + 0.02 * cards) * (cards >= 18 ? 1.1 : 1)`）并接入 `weightFor(machine)`（从而同步作用于 `progAdd`），`markCard` 在首次集齐 18 张时弹一次性 toast+语音并立即刷新顶栏；`REGION: ui` 顶栏 `#hud-cards` 改为 `知识卡 X/18 (+Y%)`，结算面板知识列补充进度加成与满集 `全机 ×1.1` 说明；`6,387 → 6,408 (+21)`，静态四检全 0、`./ops/features.sh` 输出 `FEATURES OK`。

## [ ] Q13 天气与工效联动
- 雨天：所有机器进度 ×0.8、路面出现积水反光（`env` 已有雨层）；晴天 ×1.0；大风 ×0.9 且吊车（crn）额外 ×0.85。
- 顶栏天气读数后加效率提示 `雨天 ×0.8`；语音/字幕在下雨开始时提示一次。
- 验收：按 N 切到雨天 → `EM.score.weatherMul()` 为 0.8；`errs=[]`。

## [ ] Q14 AI 派活有回报
- 玩家在沙盘态点地面派活（现有 `assignIntent`）→ AI 到达并完成后，弹 toast「装载机已完成清挖」并播一句语音；同时给 8 工量。
- 限制同时 2 条派活，队列显示在左栏一行（`派活 1/2`）。
- 验收：派活后 30s 内出现完成 toast；`errs=[]`。

## [ ] Q15 阶段内小目标：每阶段三个可勾任务
- 每阶段 3 个具体任务（`data.phases[].tasks`，如 P1：①挖到 6 个标记点标高 ②把土装 3 车 ③场地整平一次），做完勾选、给 `+15 工量` 与 toast。
- 三个全完成 → 直接 `forceComplete()` 提前进入下一阶段（给「提前完成」奖励，结算额外 +5 分）。
- 任务条挂在 `#hud-phase-pop` 与左栏之间（`#hud-tasks`，最多 3 行，完成的加删除线+对勾）。
- 验收：`EM.score.getTasks()` 返回三项状态；完成一项工量 +15；三项完成阶段前进；`errs=[]`。

## [ ] Q16 反馈浮字：每次操作有数
- 世界坐标 → 屏幕投影显示浮动数字：挖一斗 `+10 工量`、装满一车 `+24`、压实一遍 `+4`、吊一根梁 `+20`，向上飘 0.9 秒淡出；颜色按机器（六色）。
- 数字带单位：`+10 工量`、`0.8 m³`、`压实 96%`。
- 同一位置 0.5 秒内合并累加，避免刷屏。
- 验收：探针触发一次 `player:process` 后 `#float-layer` 出现 ≥1 个节点；`errs=[]`。

## [ ] Q17 空间音效：声音有远近
- 机器引擎与碰撞音接 `StereoPanner + 距离低通`（>40m 时低通从 8k 压到 1.2k，音量 -12dB），相机移动时声像随机器屏幕方向变化。
- 挖掘/卸料音按机器位置定位；玩家操控的那台始终在中心（不衰减）。
- 验收：`EM.audio.getStats()` 增加 `spatial:true`；无报错；两次不同相机位置的 `pan` 值不同。

## [ ] Q8 发布收尾
- `README.md` 与 `CHANGELOG.md` 补 v1.5 段落（玩法：8 阶段 / 6 机型主力轮换 / 结算评级 / 音色区分），更新 `docs/VERSIONING.md`。
- 最后跑一次全量：静态四检 + 无头探针 + 六张场景截图（默认/知识卡/解剖/实验/帮助/结算）。

---
