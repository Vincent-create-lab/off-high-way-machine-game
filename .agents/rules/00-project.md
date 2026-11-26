---
trigger: always_on
description: 工程机械·超市建造 —— 单文件 index.html 游戏的事实来源、硬约束与补丁纪律
---

# 项目：工程机械·超市建造（交互式科普）

## 事实来源
- 需求规范：`1.1/工程机械超市_REQUIREMENTS_v1.1.3.md`，**唯一事实来源**（v1.1.1/v1.1.2 仅留档，不再引用）。需求用 ID 指代（如 `R-VIS-11`、`R-MACH-EXC-03`），不要复述原文。
- 进度：`PROGRESS.md`，每轮结束**由你**更新，不要等用户来写。
- 产物：`game/index.html`，唯一交付物。

## 硬约束（违反即返工，别解释）
1. 单个 `index.html`，零构建，`file://` 双击可跑；除 `three@0.170.0`（CDN importmap）外不得 import 任何模块。
2. 零外部资产：几何程序化、无贴图文件、无音频文件；音效用 WebAudio 合成，图标与仪表用 `canvas` 现场画。
3. 颜色只从 `look` REGION 的 `PALETTE` 取（规范 §7.0.1）；除 PALETTE 定义处外**不写任何十六进制字面量**。
4. 光源只 2 盏（1 平行光 + 半球光）；沙盘描边走后期单趟，禁止倒壳几何（会顶穿 draw call 预算）。
5. 未实现处写 `throw new Error('TODO: <需求ID>')`；禁止空函数、禁止 `// ...` 之类省略。
6. 行数受 §11.2 的 REGION 预算约束，单文件 ≤6,000 行。

## 工作方式
- **每轮只动一个 REGION。** 围栏是 `// ===== REGION: <name> =====` 与 `// ===== END REGION: <name> =====`，替换时整块给出。
- 动手前先读规范里对应的那几节（§0.1 有阅读顺序），读完先给 ≤15 行的计划，不要直接写代码。
- 不要整份重发文件，除非我明确说 `FULL`。
- 每轮收尾三件事：① 更新 `PROGRESS.md`（完成项 / 报错 / 下一轮 REGION）② 用浏览器打开 `game/index.html` 截图放到 `shots/` ③ 自查 `grep -c '^```' game/index.html` 应为 0。
- 卡住超过两次就停下来说明卡在哪，不要反复微调同一处。

## 视觉与按需模块规则
- 美术基准（§7.0）：4 张参考图分工、24 键 `PALETTE`、沙盘/操作态参数表、8 条禁则（禁霓虹/纯RGB/全新新漆/拟人化）。
- **机械造型与几何精度**（编辑 `mach-*` 时读）：[10-mach-geometry.md](file:///Users/wanglikun/off%20high%20way%20machine%20game%20project/.agents/rules/10-mach-geometry.md)（§7.0.7 / §7.0.8、`R-VIS-16~22`、`R-AC-21`）。
- **科普卡片与交互实验**（编辑 `labs` / `ui` 卡片 / `<script id="data">` 科普文案时读）：[20-edu-labs.md](file:///Users/wanglikun/off%20high%20way%20machine%20game%20project/.agents/rules/20-edu-labs.md)（§4.9 / §8.1、`R-EDU-01~09`、`R-AC-17~18`）。
- 每轮收尾同步更新 `PROGRESS.md` 与进度看板（artifacts 内 `progress-dashboard.html`）。
