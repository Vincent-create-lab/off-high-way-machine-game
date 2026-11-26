# PROGRESS v1.3 — 三期体验与表现深度打磨账本

> 前置封版归档：
> - 一期 v1.1.3：[.history/index-v1.1.3-phase1.html](../.history/index-v1.1.3-phase1.html)（4,475 行）
> - 二期 v1.2：[.history/index-v1.2.html](../.history/index-v1.2.html)（5,013 行） / [.history/PROGRESS_v1.2.md](../.history/PROGRESS_v1.2.md)
> - 本文件管理 [工程机械超市_REQUIREMENTS_v1.3.md](工程机械超市_REQUIREMENTS_v1.3.md)（R41–R47）全部 8 项深化需求。

## 需求完成矩阵（v1.3）
| 需求 ID | 需求名称 | 目标块 | 状态 |
|---|---|---|---|
| R-V13-01 | 零穿模物理碰撞（4 轮 OBB + 全构筑物） | `phys` + `ai` | **100% 完成（R42）** |
| R-V13-02 | 明朗日光照明与去灰暗后期 | `look` + `render` + `boot` | **100% 完成（R43）** |
| R-V13-03 | 精细受光 3D 驾驶室内饰与完整控件 | `inspect` | **100% 完成（R45）** |
| R-V13-04 | 写实分体城市大楼与流线型多车种车辆 | `city` | **100% 完成（R44）** |
| R-V13-05 | 强爆开 3D 解剖视图 + 悬浮标注 + 高亮对比 | `inspect` | **100% 完成（R45）** |
| R-V13-06 | 全 18 张知识卡片高精度工程剖视蓝图 | `ui` | **100% 完成（R46）** |
| R-V13-07 | 屏幕视角移动/旋转控制盘与一键归位 | `boot` + `polish` | **100% 完成（R43）** |
| R-V13-08 | 6 机分区走廊与去瞬移合理调度逻辑 | `ai` + `mach-*` | **100% 完成（R42）** |

## 轮次记录（v1.3）
| 轮次 | 日期 | 改动目标 | 结果 | 下一步 |
|---|---|---|---|---|
| R41 | 11-26 18:47 | 归档 v1.2 + 立项 `1.3/` | 保存 `.history/index-v1.2.html`（5,013 行）与 `.history/PROGRESS_v1.2.md`；新建 `1.3/` 需求与进度文件；升级双/三期进度看板 | 下轮 **R42**：物理防穿模与 6 机逻辑走廊 |
| R42 | 11-26 18:50 | `phys` + `ai` + `mach-*` | 扩充 6 机全外包络 `HULLS` 与全构筑物 `STATICS`、4 轮 OBB SAT 解算+导出 `resolveNow`、沙盘被动 AI 免互相扣血；重划 6 机互不交叉作业走廊，旋挖钻机 `NEXT_PILE` 改为 `1.2m/s` 履带平滑移位；600 帧 `jsc` 实测 `maxResidualPen: 0.009m`、`maxDrlStep: 0.02m`、`minHp: 100`、`allInSite: true` | 下轮 **R43**：明朗日光照明与屏幕视角操控归位盘 |
| R43 | 11-26 18:52 | `look` + `render` + `boot` + `polish` + `ui` | 切换清朗日光配色（`SKY_LOW`/`SKY_TOP`）、提升日光与半球光强度（严格保持 2 盏灯）、远雾推至 `150–520m` 并加入 `RN_FRAG` 明亮后期调色；接入拖拽旋转/平移、`Home` 键与右下常驻 3×3 视角/缩放/「归位」控制盘 `#hud-cam`（导出 `window.EM.cameraCtrl`）；`jsc` 实测平移/旋转/归位全通 | 下轮 **R44**：`REGION: city` 写实分体大楼与流线型多车种车辆 |
| R44 | 11-26 18:53 | `city` | 升级 24 座城市大楼为裙房、玻璃大堂、幕墙竖挺、挑出阳台层、退台屋顶与塔尖组合体，并补足双层行道树、路灯与 2 座玻璃公交站亭；将 2 盒简车重构为 `ctProfileGeo` 侧剖挤出轿车（`sedan`）、SUV（`suv`）及巴士（`bus`）共 14 辆流线车体，保留四路口 24s 红绿灯停让与防追尾队列；`jsc` 验证全通 | 下轮 **R45**：`REGION: inspect` 强爆开解剖与受光 3D 驾驶室 |
| R45 | 11-26 18:54 | `inspect` | 升级 `KeyI` 3D 爆炸解剖视图（暂停仿真、自动拉近聚焦、16 大命名总成最高 `2.8m` 分散爆开、3D→2D 实时编号引脚 `#insp-pins`、点击部位金黄高亮+其余半透明退隐，关闭零误差原位复原）；重构 `KeyC` 3D 驾驶室内饰为 33 个 `MeshStandardMaterial` 受光部件（防滚柱/扶手、内后视镜与双外视镜、双联动雨刷、双色仪表台罩、左右侧扶手开关台与指示灯、双脚踏板、三辐方向盘及带防尘套双液压摇杆）；`jsc` 验证 `maxMoved: 4.85`、`maxErr: 0`、`cabNodes: 33` | 下轮 **R46**：`REGION: ui` 全 18 张知识卡片工程剖视蓝图 |
| R46 | 11-26 18:55 | `ui` | 新增工程蓝图绘图原语（`uiCylCut`、`uiWheelCut`、`uiDimLine`、`uiPlotBox`）及 6 机全品类剖视绘图函数（`uiDrawLoa`、`uiDrawDrl`、`uiDrawGar`、`uiDrawRol`、`uiDrawCrn` 及升级挖机卡），让全 18 张（6 机×3 类）科普卡均绘制专属油缸/地层/压缩曲线/压实波/倾覆力矩工程蓝图；`jsc` 实测单卡最低 `109` 次独立绘图指令 | 下轮 **R47**：静态审计、`jsc` 终验与 5 张 `1280×720` 实机验收 |
| R47 | 11-26 19:03 | —（终验与收尾） | **v1.3 100% 完成**：① 源码静态与 `jsc` 终验全通——`5,361` 行 ≤ `6,000`、`dups: {}`、`hex_leaks: []`、`box_geos: 0`、`lights: 2`、`backticks: 0`、仅 1 条外部 CDN URL（`three@0.170.0`），碰撞/走廊/视角/剖视图/解剖/驾驶室全指标通过；② `1280×720` 浏览器 5 场景实拍全通（0 console error、`#err-banner` 隐藏） | 无剩余阻塞项（三期 v1.3 全部完成交付） |

## 实机验收截图（1280×720，0 console error）
- 日光照明与写实城市大楼车流：[shots/v13-r47-daylight-city.png](../shots/v13-r47-daylight-city.png)
- 分离式施工走廊与视角控制归位：[shots/v13-r47-logic-camera.png](../shots/v13-r47-logic-camera.png)
- 3D 强爆开解剖、编号引脚与部位高亮：[shots/v13-r47-anatomy-explode.png](../shots/v13-r47-anatomy-explode.png)
- 受光 3D 驾驶室内饰与动态仪表屏：[shots/v13-r47-cab-detail.png](../shots/v13-r47-cab-detail.png)
- 知识卡片工程剖视蓝图（16/18 吊车力矩线）：[shots/v13-r47-card-blueprint.png](../shots/v13-r47-card-blueprint.png)
