# ROUND 08 — 声音：六台机器听得出区别 + 动作音接上

先读 `1.5/CONTRACT.md`。全部改动在 `REGION: audio`（音色/音效）+ 六台机器的动作点各 1 行。

## 诊断（已核实）
- 6 台机器共用同一套拓扑（`saw` + `sub` 方波 + 共享 1250Hz 带通噪声 + 辅助振荡器 + 声像），只有基频不同（`AU_BASE` 44/52/60/46/38/50），换机器像换音高。
- `auSfx` 里的 `dig/dump/clank/pack/horn/thud` 六个音效**全站没有任何调用**，实际挖土只是 `auSt` 里一段 92/74Hz、90ms 锯齿。
- 语音 duck 只压音乐（`music×0.35`），不压 sfx/amb。

## 任务

### 1) `REGION: audio` — 引擎音色分层（≤ 40 行）
每台机器在 `auEng(id)` 里额外加：
- 第二锯齿振荡器，`detune` 按机器固定（exc +7、loa −5、drl +12、gar −9、rol +3、crn −7 cents），增益 `0.35 ×` 原锯齿，与主锯齿同接 `lp`。
- 二次谐波振荡器（`saw.frequency*2`），增益 `0.18`，接同一 `lp`。
- 基频公式改为：`f = base*(0.75 + 0.5*act) - 0.12*load*base`；滤波 `lp.frequency = 300 + 1600*act + 500*load`（现在只有 `300+1600*act` 一档）。
- 排气"突突"（仅 exc/loa/gar）：按 `(0.5 + 3*act)` Hz 触发，`auBurst(t, 0.05, 0.02*load, 300)`，只在 `act > 0.05` 时触发。
- 语音期间（`auSt.speaking` 或现有的 duck 标志）`sfx` 与 `amb` 也乘 `0.5`（现在只 `music×0.35`）。

### 2) 动作音接线（六处，各 1 行 `window.EM.audio?.playSfx?.('x')`）
| 机器 | 触发点（与 ROUND-02 同一处，`ctrlMode === 'PLAYER'` 守卫内） | 音效 |
|---|---|---|
| mach-exc | 挖满一斗 | `dig` |
| mach-exc | 卸土 | `dump` |
| mach-loa | 铲装完成 | `dig` |
| mach-loar | 卸料落地 | `thud` |
| mach-drl | `drlSt.pilesDone++` 后 | `pack` |
| mach-rol | `rolSt.passes++` 后 | `thud` |
| mach-gar | `garSt.stopsDone++` 后 | `pack` |
| mach-crn | `crnSt.beamsPlaced++` 后 | `clank` |

（表里 loa 第二行写的是 `mach-loa` 的卸料；不要发明新 REGION。共 8 处，但 exc 若已有类似调用则不重复加。）

### 3) 空转降噪（≤ 5 行）
AI 机器在远处（与相机距离 > 45m）时 `s.eng.gain` 再乘 0.35，避免六台一起嗡嗡；距离用 `EM.camera.position` 与机器 `root.position` 的距离即可（没有就直接跳过并在报告说明）。

## 验收
- `grep -c "playSfx" game/index.html` ≥ 8（含原有）
- `grep -c "detune" game/index.html` ≥ 6（六台各一）
- 无头环境下音频不会自动初始化（`ready:false` 正常），要求：`errs=[]`、`#err-banner` 空、`EM.audio.getStats()` 不抛错
- 静态四项 + 行数 ≤ 7,000
- 报告里给一张「机器 → 基频 / detune / 辅音增益 / 突突频率」的对照表

## 禁止
- 不引入音频文件；全部现场合成。
- 不改配乐（`auMusic`）——那是下一轮。
- 不改画面与数值。
