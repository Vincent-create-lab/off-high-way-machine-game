# ROUND 06 — 收尾：性能 / 可达性 / 存档 / 文档 / 发布

先读 `1.5/CONTRACT.md`。本轮只做收尾，不新增玩法。发布（git commit / tag / GitHub Release）由我方执行，
**执行方不要跑任何 git 命令**。

## 现状
- 无人统计渲染开销；`env` 加了 12–14 个 draw call，SwiftShader 首帧 10s 级。
- 可达性只有 `plSetA11y`（大字模式），无焦点环、无 `aria-live`、无 reduced-motion 降级。
- 存档只有 `saveSlot(1)` / `loadSlot(1)` 两个按钮。
- 文档：`CHANGELOG.md` 停在 v1.4，`README.md` 截图是 v1.3，`docs/VERSIONING.md` 无 1.5 段。

## 任务

### 1) `REGION: render` + `REGION: boot` — 性能口径（≤ 15 行）
- `rnGetStats()` 增加 `calls: renderer.info.render.calls`、`tris: renderer.info.render.triangles`、`geoms/textures`。
- 目标：`calls ≤ 120`、`tris ≤ 150k`；超了先降 `env` 远景楼群实例数（64）或鸟群（14），不许删主场景物件。
- 1440×900 下用 headless 截图并记录首帧时间（`performance.now()` 到首个 `dataset.coreSys`）。

### 2) `REGION: polish` — 可达性（≤ 30 行，允许 ≤ 15 行 CSS）
- 所有 `.hud-btn` 与工具条按钮加 `:focus-visible` 焦点环（`outline: 2px solid var(--yellow-lt); outline-offset:2px`）。
- `#hud-voice` 加 `role="status" aria-live="polite"`；知识卡模态打开时焦点移入、`Esc` 关闭后焦点归还触发按钮。
- `prefers-reduced-motion: reduce` 时：关闭巡游相机缓动（直接切机位）、关闭 `#hud-tour` 逐字动画（若有）。
- `Tab` 顺序：`#hud-tools` → `#hud-cam` → `#mach-bar` → 底部提示条，不跳焦点。

### 3) `REGION: core` + `REGION: polish` — 存档（≤ 25 行）
- 工具条「存1/读1」改为「存档」按钮 → `#hud-save` 面板：3 个槽位，显示 `槽 N · 时间 · P{idx}`，按钮「存」「读」。
- 数据源用现成 `saveSlot(n)` / `loadSlot(n)` / `listSlots()`；自动存档（30s）不动。
- 读档后 `syncUi(true)` 一次，确保阶段文案刷新。

### 4) 文档（`1.5/` 与根目录，执行方负责）
- `CHANGELOG.md`：新增 `## v1.5.0` 段，列 R-01…R-06 的用户可见变化（不写实现细节）。
- `README.md`：换一张默认视角截图（`shots/v15-r06-default.png`），补「声音 / 语音 / 环境」三行说明。
- `docs/VERSIONING.md`：加「1.5 为什么把上限提到 7,000 行」一段（维护成本代理指标 + REGION ≤ 800 行纪律）。
- `1.5/PROGRESS_v1.5.md`：本轮一行。

## 验收（必须自己跑）
```bash
wc -l game/index.html
grep -c 'BoxGeometry' game/index.html     # 0
grep -c '^```' game/index.html            # 0
grep -c "// \.\.\." game/index.html       # 0
```
- `EM.render.getStats().calls <= 120` 且 `tris <= 150000`。
- `#hud-voice` 有 `aria-live`；`prefers-reduced-motion` 模拟（CDP `Emulation.setEmulatedMedia` 不可用时改用注入 `matchMedia` 桩）下巡游不缓动。
- `#hud-save` 打开后 3 个槽位；写槽 2 → `EM.core.listSlots()` 里 `2` 有 `ts`；读槽 2 不报错。
- 截图：`shots/v15-r06-default.png`（1280×720）、`shots/v15-r06-1440x900.png`。
- `#err-banner` 为空。

## 禁止
- 不为过检删功能、降纹理、砍远景。
- 不跑 git、不改 `1.4/` 下已完成文档、不动 `.history/`。
- 行数 ≤ 7,000。

## 交付
按 `CONTRACT.md` 格式回复，并输出一份「v1.5 验收清单」（每条：检查项 / 命令 / 实际输出）。
