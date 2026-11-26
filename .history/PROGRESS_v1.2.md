# PROGRESS v1.2 — 二期深化专项进度账本

> 一期（v1.1.3，R1–R33，M0–M4 100%）已完整封版归档于：
> - 源码快照：[.history/index-v1.1.3-phase1.html](../.history/index-v1.1.3-phase1.html)（4,475 行）
> - 一期进度账本：[.history/PROGRESS-v1.1.3.md](../.history/PROGRESS-v1.1.3.md)
> - 本文件专用于管理 [工程机械超市_REQUIREMENTS_v1.2.md](工程机械超市_REQUIREMENTS_v1.2.md)（R34–R40）全部优化任务。

## 需求完成矩阵（v1.2）
| 需求 ID | 需求名称 | 目标块 | 状态 |
|---|---|---|---|
| R-V12-01 | 地形微纹理材质升级 | `world` | **100% 完成（R35）** |
| R-V12-02 | 3D 驾驶舱内饰与可见数字仪表 | `inspect` | **100% 完成（R38 / R40）** |
| R-V12-03 | 坑壁与土堆边坡平滑 | `world` | **100% 完成（R35）** |
| R-V12-04 | 围挡分区工地 + 20% 主工程 + 逻辑协同 | `props` + `ai` | **100% 完成（R36）** |
| R-V12-05 | 非工作区城市街道、大楼、车流与红绿灯 | `city`（新） | **100% 完成（R37）** |
| R-V12-06 | 除挖机外 5 台机械车窗/车门等细节精修 | `detail`（新） | **100% 完成（R39 / R40）** |

## 二期里程碑
| 里程碑 | 范围 | 状态 |
|---|---|---|
| V12-M1 · 工地与城市基建 | R34–R37（归档立项 + 地形平滑/材质 + 20% 有界分区工地 + 环绕城市与红绿灯车流） | **100% 完成**（截图 `shots/v12-r36-site-terrain.png`、`shots/v12-r40-overview-city.png`、`shots/v12-r40-site-zones.png`） |
| V12-M2 · 驾驶舱与五机精细打磨 | R38–R39（3D 驾驶舱内饰及可见仪表 + LOA/DRL/GAR/ROL/CRN 车窗车门等细化） | **100% 完成**（截图 `shots/v12-r40-mach-details.png`、`shots/v12-r40-cab-interior.png`） |
| V12-M3 · 全量回归与终验 | R40（静态约束 + `jsc` + 4 张实机 `1280×720` 截图终验） | **100% 完成**（0 console error，全量可交付） |

## 二期实机截图清单（`1280×720`）
- [shots/v12-r36-site-terrain.png](../shots/v12-r36-site-terrain.png)：R36 有界施工围挡 + A~F 六分区标牌 + 20% 主工程 + 平滑坑堆与纹理地形
- [shots/v12-r40-overview-city.png](../shots/v12-r40-overview-city.png)：R40 工地与外围城市全景（24 栋大楼、四向街道/斑马线、4 路口红绿灯与 14 辆巡航车辆）
- [shots/v12-r40-site-zones.png](../shots/v12-r40-site-zones.png)：R40 工地近景（碎石环路、20% 超市筏板/钢柱/绿网、平滑基坑土堆、6 机按区作业）
- [shots/v12-r40-mach-details.png](../shots/v12-r40-mach-details.png)：R40 非挖机精细外观（垃圾车与装载机外置深色分格车窗、凹陷门框+门把手、登车踏步、扶手、双后视镜、雨刷、警示灯）
- [shots/v12-r40-cab-interior.png](../shots/v12-r40-cab-interior.png)：R40 第一人称 3D 驾驶舱（A 柱、后视镜、雨刷、方向盘/双摇杆、无遮挡前视视野与 `768×220` 实时数字仪表）

## 轮次记录（v1.2）
| 轮次 | 日期 | 改动目标 | 结果 | 遗留 / 下一步 |
|---|---|---|---|---|
| R34 | 11-26 18:14 | 一期归档 + `1.2/` 立项与看板升级 | 归档一期至 `.history/index-v1.1.3-phase1.html`（4,475 行）与 `.history/PROGRESS-v1.1.3.md`；新建 `1.2/工程机械超市_REQUIREMENTS_v1.2.md`、`1.2/PROGRESS_v1.2.md`；升级 `progress-dashboard.html` 双期看板；保存 `world` SHA-256 基线 | 下轮 **R35**：`REGION: world` |
| R35 | 11-26 18:15 | `REGION: world`（358 行 ≤ 360） | `game/index.html` 4,540 行（`PRE_WORLD`/`POST_WORLD` 逐字节未变、`HEX=[]`、`BT=0`）：新增 `512×512` `PALETTE` 土砂砾石 `CanvasTexture` + 世界 UV、对称保方坡度松弛 `smoothSlope`（`maxDh=0.263m`）、`±84m` 城建外环找平（`cityFlat:true`）；`jsc` 全通 | 下轮 **R36**：`REGION: props` + `ai` |
| R36 | 11-26 18:18 | `REGION: props`（335 行）+ `REGION: ai`（259 行） | `game/index.html` 4,617 行（`PRE_PROPS`/`MID`/`POST_AI` 逐字节未变）：新增 `[-23.5..+23.5]` 施工围挡与西龙门、`BLD_P0` 20% 主工程（筏板/12承台/6钢柱/钢筋笼/绿网脚手架/20%进度牌，`p0Parts:37`）、A–F 分区标牌与施工环路、`2` 间板房，及 `AI_ZONES` 逻辑分区防乱跑（`allInSite:true`）；实拍 `shots/v12-r36-site-terrain.png` | 下轮 **R37**：新增 `REGION: city` |
| R37 | 11-26 18:20 | 新增 `REGION: city`（207 行 ≤ 260） | `game/index.html` 4,825 行（`PRE_CITY`/`POST_CITY` 逐字节未变、`BOX=0`、`LIGHTS=2`、`BT=0`）：新增 `±25..37m` 环绕双车道/斑马线、24 栋窗格大楼+行道树（`InstancedMesh` 合批）、4 路口 24s 周期信号灯与 14 辆右行乘用车（红灯停候、车距防追尾）；`jsc` 全通（`nsPhase: green->red`、`waitingCars: 0->6`） | 下轮 **R38**：`REGION: inspect` |
| R38 | 11-26 18:21 | `REGION: inspect`（260 行） | `game/index.html` 4,921 行（`PRE_INSP`/`POST_INSP` 逐字节未变、`MAX_FN=36`）：新增沙盘 `KeyC` 一键接管进舱、自机遮挡隐藏（`maskOk:true`/`restoreOk:true`）、16–17 件 3D 驾驶舱内饰（A 柱/雨刷/后视镜/随键倾斜双操纵杆与方向盘）及 `768×220` 数字仪表台 `#cab-cv` | 下轮 **R39**：新增 `REGION: detail` |
| R39 | 11-26 18:22 | 新增 `REGION: detail`（86 行） | `game/index.html` 5,008 行（`PRE_DETAIL`/`POST_DETAIL` 逐字节未变、`BOX=0`、`LIGHTS=2`）：为 `loa`/`drl`/`gar`/`rol`/`crn` 批量加装分格窗框、雨刷、车门把手、登车踏步、扶手、双后视镜、散热格栅、排气管、警示灯与尾灯 | 下轮 **R40**：全量实机四连拍与终验 |
| R40 | 11-26 18:31 | `REGION: detail` + `inspect` 精调与终验 | `game/index.html` 最终 `5,013` 行 ≤ 6,000（`DUPS={}`、`HEX=[]`、`BOX=0`、主场景 `2` 光源、`BACKTICKS=0`）：① 修复 `gar`/`crn` 宽车壳外置玻璃窗格与门框（`addedNodes:151`）并调优 3D 驾驶舱布局与 `hasCab3D:true` 同步；② `r33_ac_audit.py` + `r40_v12_test.js` 全绿；③ `1280×720` 四连拍实机全通（0 console error、仪表动态 `1084 RPM / D1 2.3 km/h`），截图 `v12-r40-*.png` 四张全部核验通过 | **v1.2 全量需求 100% 交付完成** |
