# ROUND 02 — 六台机器都能推进度 + 阶段主力机型加权

先读 `1.5/CONTRACT.md` 和 `1.5/ROUND-01.md`（了解上一轮已建立的 `EM.score` 接口），再执行本轮。
**只改下面点名的位置。** 行号已过时，全部用 `grep -n` 重新定位。

## 现状
ROUND-01 已把进度改成工作量驱动；但只有挖掘机发 `player:process`，其余 5 台玩家接管后照样零收益。
本轮让 6 台都能推进度，并让「本阶段主力机型」的产出更高，形成"每阶段换主力"的节奏。

## 任务

### 1) `REGION: score`（≤ 30 行）
- `progAdd(n, machine)` 增加第二参数：`machine === phaseCfg().lead ? 1.5 : (machine ? 0.8 : 1.0)`，
  乘在 `n` 上再累加。AI 来源（`ai:work`）不传 machine，保持 1.0。
- `player:process` 订阅改为 `progAdd(Number(ev?.work ?? ev?.bonus) || 0, ev?.machine)`。
- 新增 `EM.score.weightFor(machine)` → 返回上面那个倍率（0.8/1.5/1.0），供验收。

### 2) 五台机器各加一处发事件（每处 1–2 行，`ctrlMode === 'PLAYER'` 守卫）
玩家接管时才发；AI 期间不发（AI 的贡献已由 `ai:work` 以 0.45/s 计）。

| REGION | 触发点（grep 定位） | 事件 |
|---|---|---|
| mach-loa | 卸完一斗后 `loaSt.loads++` 那一行的下一行 | `core.emit('player:process',{kind:'loa-load',machine:'loa',work:24})` |
| mach-drl | `drlSt.pilesDone++` 之后 | `{kind:'drl-pile',machine:'drl',work:27}` |
| mach-gar | `garSt.stopsDone++` 之后 | `{kind:'gar-stop',machine:'gar',work:22}` |
| mach-rol | `rolSt.passes++` 之后 | `{kind:'rol-pass',machine:'rol',work:4}` |
| mach-crn | `crnSt.beamsPlaced++` 之后 | `{kind:'crn-beam',machine:'crn',work:20}` |

守卫写法：`if (loaSt.ctrlMode === 'PLAYER') window.EM.core.emit('player:process', {...});`
（`EM.core` 是事件总线，与 mach-exc 现有写法一致；不知就用 `core.emit`——同文件内 `core` 可直接引用。）

### 3) `REGION: ui`（≤ 12 行）
`#hud-phase` 文案加主力机型：`P{idx} {nameZh} · {pct}% · 主力{主力名} · 还差 {n} 工量`。
主力名映射（本 REGION 内新增一个小常量即可）：
`{exc:'挖掘机',loa:'装载机',drl:'旋挖钻',gar:'垃圾车',rol:'压路机',crn:'塔吊'}`。
若 `gameDone` 仍显示交付完成那句。

## 验收（你自己也要跑）
静态四项（见 CONTRACT）+ `#err-banner` 空，并且运行时：
- `EM.score.weightFor('exc')` 在 P0 应为 1.5，`EM.score.weightFor('crn')` 应为 0.8
- `EM.core.emit('player:process',{machine:'crn',work:20})` 后 `EM.score.score().work` 增加 16
  （P0 主力是 exc，crn 按 0.8 折）
- `EM.core.emit('player:process',{machine:'exc',work:20})` 后增加 30
- `grep -c "player:process" game/index.html` ≥ 7（exc 原有 3 + 本轮 5 处近似口径，报告实际数字）

## 禁止
- 不改 CSS/配色/几何/音频；不动 AI 寻路与各机器状态机逻辑（只插入 1 行发事件 + 1 行守卫）。
- 不改 `targetWork` 数值、不改 `ai:work` 速率。
- 行数 ≤ 7,000。

## 交付
按 CONTRACT 格式回复，并把本轮追加到 `1.5/PROGRESS_v1.5.md`。
