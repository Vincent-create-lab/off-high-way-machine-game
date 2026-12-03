# 1.6/CONTRACT.md — v1.6 多页架构与跨页同步契约

## 项目事实（v1.6 架构升级）
- **交付结构**：
  - 1 个主游戏：`game/index.html`（软上限 **7,600** 行；Wave 2 迁出知识卡 / 2D 小实验 / 原地爆炸解剖后预计降至 ~6,300 行，释放 ~1,300 行预算用于 Wave 3–4 主场景与 6 机精修）。
  - 6 个自包含单机图鉴专页：`game/machines/{exc,loa,drl,gar,rol,crn}.html`（博物馆级 3D 棚拍 + 内部构造分层爆炸解剖 + 3 张动态工程蓝图卡 + 专属 2D 交互实验 + 机型档案）。
- **零构建与零资产**：每个 HTML 均可 `file://` 直接双击运行，唯一外部依赖为 `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script>`；禁止任何外部贴图、模型、音频、字体或本地 JS 模块 import。
- **分区编辑纪律**：`game/index.html` 仍按 `// ===== REGION: <name> =====` 分块改动；单机专页按 `look` / `data` / `geo` / `studio` / `cards` / `lab` / `ui` 分块组织，每页建议控制在 1,100 行以内。

## 硬约束（主游戏与全部 6 个单机专页均须遵守）
1. `BoxGeometry` 计数必须为 **0**（箱形件统一用 `extrudeProfile` / `CylinderGeometry` / `TubeGeometry` 或 `ctBoxGeo`）。
2. `^``` ` 与 `// ...` 计数必须为 **0**。
3. 颜色只从 `REGION: look` 的 `PALETTE` 取；`REGION: look` 定义处之外（含 `<style>`）禁止出现任何 `#RRGGBB` 或 `#RGB` 字面量，CSS 一律使用 `var(--*)` 或 `rgba(...)`。
4. 光源规则：主游戏主场景严格 **2 光源**（1 平行光 + 1 半球光）；独立棚拍专页允许 **三点棚拍光**（1 主平行光 + 1 轮廓平行光 + 1 半球光）。
5. 科普底线：所有教学数值必须标注 `数值为教学简化`，严禁编造国家/行业标准号（GB/JGJ/ISO 等）或真实厂商型号。
6. 音频/语音：语音使用 `speechSynthesis`（无语音环境静默降级为文字），禁止引入外部音频文件。

## 跨页同步协议（Wave 2 主游戏将对接）
- **`localStorage` 键名**：`em_edu_read_v16`
  - JSON 结构：`{ "cards": ["exc_0", "exc_1", ...], "labs": ["excLever", ...], "updatedAt": 1732700000000 }`
- **`BroadcastChannel`**：频道名 `em_edu_sync`，消息体 `{ type: "em:edu", cards: [...], labs: [...] }`
- **`window.opener.postMessage`**：当 `window.opener && !window.opener.closed` 时发送 `{ type: "em:edu", cards: [...], labs: [...] }`（targetOrigin `'*'` 以兼容 `file://`）。

## 验收与闸门
- 主游戏继续使用 `./ops/verify.sh <tag>` 与 `./ops/features.sh`（Wave 2 瘦身时同步升级 `features.sh`）。
- 6 个单机专页使用 `./ops/verify-machine.sh <mach_id>`：静态检查全 0 + 4 个 URL 参数视图（默认棚拍 / 爆炸+透视 / 知识卡 / 交互实验）headless Chrome `1280×720` 截图与零报错探针全通。
