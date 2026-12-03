# ROUND 05 — 声音质感（瞬态层 / 节奏音开关 / 配乐变体 / 音量面板）

先读 `1.5/CONTRACT.md`。音频只有 `REGION: core` 一个真源，其他区只调用 `EM.audio.*`。

## 现状
- 六机引擎：`auEng(id)` = 锯齿 + 方波副音 → lowpass → gain；噪声 → bandpass → 液压 gain；另有一条 `aux` 振荡器（钻 165 / 吊 96 / 压 31 / 其它 70）。
- 只有持续音，没有金属敲击、履带吱呀这类一次性瞬态；挖掘/卸料靠 `auSfx('dig'/'dump')`。
- 配乐：`auMusicSched()` 用固定 `AU_CHORDS` 四和弦，沙盘 66 BPM、操作 96 BPM，操作态加噪打点，无法单独关闭施工节奏音。
- 音量只有总静音，`volM/volS/volV` 写死（.5/.8/.95）。

## 任务

### 1) `REGION: core` — 机械瞬态层（≤ 40 行）
- 新增 `auHit(id)`：金属敲击 = 2 个 `auBurst`（900–1400Hz bandpass，0.05s）+ 1 个短 `auPlayTone(1500,0.04,0.02,'square')`，走 `sfx` 总线。
- 新增 `auSqueal(id)`：履带/支腿吱呀 = `sawtooth` 从 `180 + 40*load` 滑到 `120`，0.35s，过一个 `bandpass(260, 1.2)`，音量随 `act`。
- 在 `auStepEngines` 里加触发：`act > 0.55` 时每机 1.2s 冷却发 `auHit`；`id` 为 `drl/gar/rol` 且 `act > 0.3` 时每 2.4s 发 `auSqueal`。
- 冷却表放 `auSt.tran = {}`；`getStats().transients` 返回本轮触发计数，便于验收。

### 2) `REGION: core` — 施工节奏音开关（≤ 12 行）
- `auSt.rhythmOn = true`，`auMusicSched` 里那段"操作态噪打点"必须包在 `if (auSt.rhythmOn)` 内。
- `EM.audio.setRhythm(on)` / `isRhythm()`；`KeyR` 切换并 toast「施工节奏音：开/关」；键盘守卫与 `KeyB/KeyY` 一致（`ui.isBusy()` 时 return）。

### 3) `REGION: core` — 配乐变体（≤ 20 行）
- 新增 `AU_CHORDS_B = [[196,246.94,293.66],[174.61,220,261.63],[146.83,196,246.94],[164.81,207.65,246.94]]`（A 小调下行）。
- `auMusicSched` 每 4 小节在 A/B 之间切换一次；操作态优先 A，沙盘优先 B。
- 不改 BPM、不改和弦数、不新增乐器。

### 4) `REGION: polish` — 音量面板（≤ 35 行，允许 ≤ 20 行 CSS）
- 工具条加一个「音量」按钮，切换 `#hud-vol` 面板（`position:fixed;right:12px;top:250px;width:220px`，复用 `.hud-panel`）：
  三行滑杆：音乐 / 音效 / 语音，`input[type=range]`，值 0–1，`oninput` 调用 `EM.audio.setVol(kind, v)`。
- 面板关闭时保留上次值（`localStorage em_audio_v1` 已有，`auSaveSettings` 会写）。
- `plGetStats()` 增加 `vol:{m,s,v}`。

## 验收（必须自己跑）
```bash
wc -l game/index.html
grep -c 'BoxGeometry' game/index.html     # 0
grep -c '^```' game/index.html            # 0
grep -c "// \.\.\." game/index.html       # 0
```
无头探针：
- `EM.audio.getStats().rhythm === true`；`EM.audio.setRhythm(false)` 后为 `false`，`KeyR` 能切回 true。
- `EM.audio.setVol('music', 0.2)` → `getStats().bus.music` 约 0.2（或等价的 gain 值），`plGetStats().vol.m === 0.2`。
- 接管挖掘机并挖 3 斗后，`getStats().transients >= 1`。
- `#hud-vol` 打开后三个滑杆存在，拖动第一个不报错、`#err-banner` 为空。

## 禁止
- 不引入音频文件、不新增 `AudioContext`、不做空间音频升级（现有 `StereoPanner` 足够）。
- 不改机器状态机、不改 `dig/dump` 触发点。
- 行数 ≤ 7,000。

## 交付
按 `CONTRACT.md` 格式回复，并把本轮一行追加到 `1.5/PROGRESS_v1.5.md`。
