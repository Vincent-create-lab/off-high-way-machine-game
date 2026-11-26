# 工程机械超市（Off-Highway Machine Game）

一个**单文件**的 Three.js 网页游戏：玩家轮流接管 6 台工程机械，按 P0–P7 施工阶段，在工地上把一座社区超市从场地清理一路盖到封顶。附带 18 张工程知识卡、6 个可交互小实验、语音讲解与程序化配乐。

- 形态：一个 `game/index.html`，零构建，**双击即玩**（`file://` 可跑）
- 依赖：只有一条 CDN importmap（`three@0.170.0`），没有任何贴图 / 模型 / 音频文件
- 规模：约 6,000 行 / 13 MB（含 40 张验收截图与历史快照）

## 怎么跑

```
双击 game/index.html
# 或
open game/index.html
```

首次打开需要联网（从 CDN 拉 three.js）。没有网络时会显示错误横幅，不会白屏。

## 操作

| 键 | 作用 |
|---|---|
| `W/S` | 前进 / 后退 |
| `A/D` | 原地转向 |
| `W+A/D` | 差速转向 |
| `↑/↓` | 臂距 / 起升 |
| `←/→` | 高度 / 回转 |
| `空格` | 挖 / 卸 |
| `1–6` | 接管对应机器（双击机器也可以） |
| `Esc` | 交回 AI |
| `I` / `C` | 解剖视图 / 驾驶舱 |
| `T` | 天气；`L` 预警灯；`G` 道闸；`K` 洗车槽 |
| `M` / `B` / `Y` | 静音 / 音乐 / 语音 |
| `H` | 快捷键帮助 |
| `Home` | 视角归位 |

鼠标：拖拽转视角，`Shift`+拖拽平移，滚轮缩放，点机器 / 地面出快捷菜单。

## 目录

```
game/index.html          唯一交付物（全部代码）
1.0 … 1.4/               各阶段需求规格、进度账本、交接文档
.history/                v1.x 整文件快照（回滚单位）
shots/                   验收截图（1280×720）
图片素材/                 早期参考图
.agents/rules/           项目硬规则（单文件、零资产、调色板、几何规范）
README.md
docs/VERSIONING.md       为什么这样管版本
docs/METHODOLOGY.md      这套做法的流程与方法
CHANGELOG.md             版本变更摘要
```

## 自检

```bash
wc -l game/index.html                 # 行数预算
grep -c 'BoxGeometry' game/index.html # 必须为 0
grep -c '^```' game/index.html        # 必须为 0
```

截图用 headless Chrome 一次性渲染（`--virtual-time-budget`），探针用注入 `document.body.dataset.*` + `--dump-dom` 读结果，不依赖 CDP 截图。

## 版本

当前 **v1.4.0**（5,997 行）。版本线、回滚方式与为什么这么管，见 [docs/VERSIONING.md](docs/VERSIONING.md)；开发方法论见 [docs/METHODOLOGY.md](docs/METHODOLOGY.md)。
