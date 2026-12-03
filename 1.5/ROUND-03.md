# ROUND 03 — 交互与反馈收尾（语音排队 / 异常播报 / 触屏缩放）

先读 `1.5/CONTRACT.md`。前置：ROUND-01 的 `score`+`ui` 必须已补齐并通过验收，否则不要开始本轮。
行号会漂移，全部用 `grep -n` 重新定位。

## 现状
- `auSpeak(text, opt)` 每次先 `SS.cancel()`，任何新语音都会打断旧语音；巡游每 8 秒换机、阶段完成、异常提示同时来时会互相覆盖。
- `uiShowWhy(code)` 只弹 `#hud-why` 角标（`为什么：${def.q}`），不出声；`UI_WHY_DEFS` 每项只有 `cardIdx/q/test`，没有讲解句。
- 触屏只能单击选机（`pointerdown` 射线），不能双指缩放；`#hud-hover` 文案写死「双击接管」。

## 任务

### 1) `REGION: core` — 语音队列（≤ 45 行）
- `auSt` 增加：`vq: []`（队列）、`vqMax: 3`、`vqLast: {}`（去重表）、`vqBusy: false`。
- `auSpeak(text, opt)` 保留现签名，新增可选字段 `pri`（0 闲聊 / 1 科普 / 2 阶段 / 3 安全，缺省 1）与 `key`（去重键，缺省取文本）。
  - 去重：同 `key` 在 8 秒内重复入队直接丢弃。
  - 入队：按 `pri` 降序稳定插入（同优先级 FIFO），超过 `vqMax` 丢队尾最低优先级项。
  - 出队：`vqBusy` 为假时取队首播报；`u.onend / u.onerror / 6 秒兜底 setTimeout` 里置 `vqBusy=false` 并调度下一条。
  - **高优先级可抢占**：新入队 `pri >= 3` 且队首 `pri < 3` 时，取消当前播报、清空低优先级项后立即播新的。
  - 无 `speechSynthesis` 时仍逐条写 `#hud-voice` 字幕，节奏按 2.2s/条，不排队太久。
- 新增 `auVoiceQueue()` 返回 `{ busy, len, items:[{key,pri,text}] }`，挂到 `EM.audio.getStats().vq`（不要新开顶层 API）。

### 2) `REGION: ui` — 异常播报（≤ 12 行）
- `UI_WHY_DEFS` 每项补 `why` 一句话（≤ 40 字，解释后果而不是重复问题），例如
  `drlCollapse: { …, why: '砂层塌孔会让护筒倾斜，先降速再提钻。' }`。
- `uiShowWhy(code)` 成功弹出时调用 `EM.audio.speak(def.why, { pri: 3, key: 'why:' + code })`。
- 点 `#why-msg` 打开知识卡时，追加 `EM.audio.speak(card.title, { pri: 1 })` 不要做——卡片已自带「朗读」按钮，避免双重播报。

### 3) `REGION: polish` — 帮助与悬停文案（≤ 10 行）
- `plToggleHelp` 的帮助行补两条：`双击机器直接接管`、`点塔吊灯/道闸/洗车槽 切换设施`。
- `#hud-hover` 机器标签文案改为 `${名} · 单击选中 / 双击接管`；设施标签保持 `${设施} · 点击切换`。

### 4) `REGION: boot` — 双指缩放（≤ 25 行，允许给 `#stage` 加一行 CSS `touch-action:none`）
- `bindEvents` 里加 `pointerdown/pointermove/pointerup` 的双指跟踪（`activePointers` Map），两指距离变化比例 → `camCtrl.dist = clamp(dist * startDist / curDist, 12, 240)`，随后 `render` 相机位置刷新沿用现有 `main()` 逻辑。
- 单指行为保持不变（拖拽旋转 / ≤5px 视为点击）。
- 不做惯性、不做陀螺仪。

## 验收（必须自己跑）
```bash
wc -l game/index.html
grep -c 'BoxGeometry' game/index.html     # 0
grep -c '^```' game/index.html            # 0
grep -c "// \.\.\." game/index.html       # 0
```
无头探针（`/tmp` 拷贝 + 注入 + `--dump-dom`）：
- `EM.audio.speak('甲',{pri:1}); EM.audio.speak('乙',{pri:1});` → `EM.audio.getStats().vq.len === 2`，且第一条播完才播第二条。
- 8 秒内两次 `speak('同一句',{key:'k1'})` → 队列只增加 1 条。
- `EM.audio.speak('安全',{pri:3})` 时若正在播 `pri:0`，`vq.items` 里低优先级项被清空。
- 触发 `rolOver`（连续压实）→ `#hud-why` 出现且 `#hud-voice` 文本含"压"。
- 双指缩放：注入两个 `PointerEvent` 序列后 `EM.cameraCtrl` 的 dist 改变且 `#err-banner` 为空。

## 禁止
- 不改配色/几何/音频合成算法/机器状态机。
- 不引入新依赖；不用 `setInterval` 轮询语音队列（用 `onend` + 兜底计时器）。
- 行数 ≤ 7,000。

## 交付
按 `CONTRACT.md` 格式回复，并把本轮一行追加到 `1.5/PROGRESS_v1.5.md`（轮次 / 改动 / 行数变化 / 证据）。
