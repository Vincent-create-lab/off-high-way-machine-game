---
trigger: model_decision
description: Editing mach-* 3D geometry, articulated chains, buckets, hydraulic hoses, or procedural decals (implements §7.0.7 & §7.0.8, R-VIS-16~22, R-AC-21)
---

# 机械造型与几何精度规则（§7.0.7 / §7.0.8）

> 唯一事实来源仍为 `1.1/工程机械超市_REQUIREMENTS_v1.1.3.md` §7.0.7–§7.0.8；仅在修改 `mach-*` 造型与 `phys` 末梢对接时启用。

## 1. 结构与关节链（§7.0.7 / R-VIS-16 / R-AC-21）
- 每台机器 **≥14 个**机型前缀命名对象（`<M>_*`，如 `EXC_*` / `LOA_*`）。
- 工作装置必须嵌套父子链：`turret → <M>_BOOM_PIVOT → <M>_STICK_PIVOT → <M>_BUCKET_PIVOT`（转动父级带动全部子级，禁止兄弟节点按世界坐标摆位）。
- **≥3 根**油缸（`<M>_CYL_*`，粗缸体 + 细活塞杆），挂在被驱动关节上。
- 接地件（履带/轮胎）必须分块链节或胎面（单块 `≤0.35m`），禁止整块平板；驾驶室至少玻璃 + 立柱 + 车顶三件。
- 尺寸按真实米制（原点接地中心，`-Z` 为车头方向）：`EXC` 全长 `7.4` / 宽 `2.8` / 高 `3.0m`（新机型动工时查公开尺寸并补入规范）。

## 2. 截面、圆角与细节（§7.0.8 / R-VIS-20~22）
- 主体箱形件（动臂/斗杆/连杆/配重/罩壳/风挡）禁止直接 `BoxGeometry` 直棱成型：须用 `ExtrudeGeometry` 拉伸梯形/六边形/斜角截面且 `bevelSegments ≥ 2`，消除 90° 锋利直棱；整机部件 `BoxGeometry` 占比 **≤50%**（优先 `0%`）。
- 圆柱件（销轴/油缸/轮毂/扶手）统一 `CylinderGeometry`，可见直径 `≥0.05m`。
- 挖掘类铲斗七件齐全且朝向正确（反铲斗口朝驾驶室与上方、弧背在外侧、齿尖在最低最前/内侧咬土）：弧背板（`≥6` 段折线或圆弧，厚 `0.06–0.10m`）、两侧板、唇口（`IRON`）、5 颗楔形斗齿（长 `≥0.22m`）、2 颗侧齿、`≥3` 条外肋筋（`RUST_DK`）、2 耳板 + 销轴。
- 动臂 **≥2 根液压软管**（`TubeGeometry` + `CatmullRomCurve3` 或细圆柱，`r ≥ 0.03m`），不得悬空断开。

## 3. 旧化、贴标与预算（R-VIS-17~19 / R-ASSET-03）
- 接地件用 `IRON` + `RUST_DK`，下部混 `RUST`（三色像素占比 ≥15%，禁全新亮漆、禁拟人化）；遮住 HUD 3 秒内可辨识机型。
- 机身贴标走单一 `CanvasTexture` 图集（颜色仅取 `PALETTE` + 低透明 `RUST` 斑，正反面按外法线对齐防止镜像），`MeshStandardMaterial({ map, transparent:true, roughness:0.72, metalness:0.18, polygonOffset:true, polygonOffsetFactor:-1 })`，贴片关闭阴影投射/接收以免 `6mm` 偏移自阴影噪点。
- **单机预算**：外形 + 关节链 **≤260 行**、`mach-*` 块总计 **≤420 行**、三角面 **≤60k**、该机新增 draw call **≤35**（小件合并或用 `InstancedMesh`）。
