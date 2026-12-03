# PROGRESS v1.4 — 可听 / 可用 / 可看

状态：**R48–R53 已落地；上限放宽 6000→7000，理由与纪律见 R-V14-09**。起点 `game/index.html` 5,361 行（v1.3 完结），v1.4 收尾基线 **5,997 行 / 上限 7,000 行**。

| 轮次 | 范围 | 状态 | 证据 |
|---|---|---|---|
| R48 | `core` 音频总线/配乐/六机工作声/语音 API + `polish` 开关 | 完成 | `EM.audio.getStats().bus` 五路增益；工具条「音乐:开 / 语音:开」；`#hud-voice` 字幕 |
| R49 | `env` 天空/太阳/云/远山/河道/桥/远景楼群/高架/鸟群 | 完成 | `EM.env.getStats()` → `{mounted:true, clouds:30, hills:48, farBuildings:42, birds:14, boats:3}` |
| R50 | `env` 行人/路边停车；`city` 楼高与屋顶明度 | 部分 | 行人 18、路边停车 8 已挂载；材料堆场/广告牌/电力线/停车场未做 |
| R51 | `boot` 悬停+双击；`ui` 卡片朗读；`polish` 帮助层 | 部分 | 悬停环+光标标签+双击接管、`H` 帮助、`朗读` 按钮已验；设施点选/阶段详情未做 |
| R52 | 语音 8 类触发 / 字幕 / duck / 天气 / 降级 | 部分 | 开场、巡游、引导、阶段完成、卡片朗读、接管已接；异常提示、设施操作播报未接 |
| R53 | 静态全检 + 截图 + 文档 | 完成 | 见下方「验收」 |
| R-A | `env` + `city` 压缩去重（不改视觉） | 完成 | 5,997 → 5,845 行（-152 行）；四检全 0；`env`/`city` 计数一致；`shots/v14-RA-compress.png` |
| R-B | `props` + `boot` 设施点选与悬停标签 | 完成 | 5,845 → 5,870 行（+25 行 / 设施点选+悬停）；塔吊灯/道闸/洗车槽点击切换+toast+语音+`#hud-hover` 均验；`shots/v14-RB-facilities.png` |

## 验收（2026-11-26）

- 静态：`wc -l` = 5,997；`BoxGeometry` = 0；`grep -c '^```'` = 0；`// ...` = 0；空函数 = 0；`PALETTE` 外无 `#RRGGBB` 字面量。
- 运行：headless Chrome（SwiftShader）加载 24s，`err-banner` 为空；`EM.env.getStats().mounted === true`；`EM.city.getStats().mounted === true`。
- 交互探针：`#hud-help` 显隐正确；`#cm-read` 存在且点击后 `#hud-voice` 生成；`EM.ui.closeCards()` 后模态 `display:none`；`EM.polish.getStats()` → `music:true, voice:true`。
- 语音降级：无中文音色的 headless 环境 `speak()` 不抛错，仍写字幕。
- 截图（1280×720）：`shots/v14-r53-audio-toolbar.png`、`v14-r53-help.png`、`v14-r53-street-life.png`。

## 设计要点（供后续轮次遵守）

1. 音频只有 `core` 一个真源，`polish` 只调用 `EM.audio.*`，`env`/`city` 不直接建 AudioContext。
2. 语音优先中文音色；无 `speechSynthesis` 时只写字幕，不抛异常、不阻断游戏。
3. 所有新增几何沿用 `look` 的 `PALETTE`；`env` 新增 `HILL/HILL_FAR/CLOUD/WATER_LT` 四键。
4. 环境物体只挂 `WORLD_ENV` 组，不参与 `phys`；点选射线只认 6 机与 `WORLD_TERRAIN`。
5. `env` 复用 `ctBoxGeo`（Shape+Extrude）建箱体，禁止 `BoxGeometry`。

## 未完成 / 下一阶段优先项

1. **行数预算已耗尽**（5,997/6,000）。任何新功能前须先合并重复代码或提高上限，否则只能替换不能新增。
2. R51 剩余：点塔吊预警灯/道闸/洗车槽直接切换（`props` 已有 `prToggleFacility`）；顶栏阶段点击弹出进度详情。
3. R50 剩余：材料堆场（钢管/模板/砖垛）、围挡广告牌、电力线、临时停车场；建议放在 `props` 西南角空地。
4. 远景可见性：默认相机 `dist 31.3 / pitch 0.69 / fov 30` 下，`env` 的远山/河道/高架在画面外；把 `pitch` 下限从 `0.28` 放宽到 `0.18` 或把河道西移到 x≈120 才能让玩家看见（v1.3 规格 R-V13-02 的雾 `150–520m` 也要同步评估）。
5. 语音触发补齐：异常角标（`UI_WHY_DEFS`）出现时播报「为什么」，设施切换时播报状态；语音队列目前是打断式，连续触发会互相覆盖。
6. 音频精细度：六机引擎目前共用噪声缓冲，缺少金属敲击/履带吱呀等瞬态层；配乐只有 4 和弦，长时游玩会重复。
7. 性能：`env` 新增 12–14 个 draw call（合计约 30），SwiftShader 下首帧仍在 10s 级；需在真机 1440×900 复测 30 FPS 口径。
