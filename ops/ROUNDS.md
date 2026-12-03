# ops/ROUNDS.md — 夜间自治循环账本

规则：每轮一行，先写「下发」，结束后补「结果 + 我方验收」。
时间均为 Asia/Shanghai。截止 **2026-11-27 09:00**。

| # | 起始 | 任务 | 状态 | 行数 | 我方验收证据 |
|---|---|---|---|---|---|
| 0 | 21:26 | agy 批量 R-A→R-G（上一会话启动，遗留进程 5305） | 运行中 | 5997→5870 | R-A 已落：-127 行；BoxGeometry=0；errs=[]；shots/probe-1.png |

## ROUND 01 — 阶段链（工作量驱动）
- 下发 21:41:55 → 完成 21:50:32（505s，1 turn，exit 0）。
- 改动：`data.phases` 加 targetWork/lead；`REGION: score` 整块重写（work/pct/phaseCfg 取 ai 真源/progAdd/checkPhaseDone/game:done/setWork/forceComplete/levelFrac）；`ai` 加 0.45/s 的 ai:work；`props` 楼体按 levelFrac 连续分级；`ui` 顶栏文案 + toast + 删 hud-mach 双写。
- 行数 5,922 → 5,994（+72）。快照 `.history/index-v15-R01.html`。
- 我的验收：静态四项全过（hex=0，TODOthrows=3 正常）；errs=[]、banner 空；探针 sameId=true、setWork(1e9) 推进一级、连续 forceComplete 推进 6 级至 P7 且 done=true、levelFrac=1；setWork(81) 后 bldPhase=0.5（楼体连续生长）；顶栏 `P0 场地清理 · 50% · 还差 81 工量`。
- 遗留：phase popup 仍是 m³ 语义；存档未存 sc.work。
## ROUND 02 (21:56–22:36, agy 02ddecc0)
- 5,994 → 6,009 行；diff 33 行
- score: weightFor(machine) 主力1.5/非主力0.8；progAdd 加权；导出 weightFor
- 五台机器 ctrlMode==='PLAYER' 守卫下各发 player:process（loa 24 / drl 27 / gar 22 / rol 4 / crn 20）
- 验收：静态四检 0 违规、errs=[]、banner 空、6009 行；agy 耗时 40 分钟（大半耗在自跑无头探针）
## ROUND 03 (22:36:42–22:43:30, agy 02ddecc0 续会话)
- 6,009 → 6,057 行；静态四检 0 违规、errs=[]、banner 空
- core/audio: 语音队列 auVoiceQueue（8s 同 key 去重、pri 排序、满 3 条丢尾、pri>=3 抢占、无 speechSynthesis 时字幕兜底）
- ui: UI_WHY_DEFS 5 条 why 文案 + 播报；polish/boot: 帮助面板补双击接管/设施点选、hover 文案
- boot: #stage touch-action:none + 双指捏合缩放（activePointers/pinchSpan，12–240）
- 自报：ROUND-03 未做（做了它自己的 R-D 队列 + 部分 R04）
## Q1 结算面板 (22:48–22:54, agy 02ddecc0)
- 6,057 → 6,134 行；静态四检通过；errs=[]
- score: getFinalGrade()（效率 refMin=73/timeMin、安全 1-hits*.02-viol*.05、知识 cards/18；总分 0.5/0.3/0.2；≥92→5 星）+ resetAll()
- ui: 动态创建 #hud-result（★/90 分/用时·安全·知识卡/评语/再来一局·继续沙盘），监听 game:done 弹出，EM.ui.showResult/hideResult
- 我的探针：forceComplete 10 次 → shown=true、txt 完整、phase=7、stars=4、total=90；resetAll → phase 0 / work 0
- 截图 shots/q1-result.png：无遮罩、面板灰底、数字排版散 → 已补 Q1b 视觉项
## Q1b 结算面板视觉 (22:54–22:58, agy 02ddecc0)
- 6,134 → 6,136 行；遮罩 rgba(10,12,16,.72)+blur、面板金黄 2px 边 + 4px 顶边 + 6px 圆角、56px tabular-nums 分数与 28px ★ 同行、用时/碰撞/知识三列改「值+率」句式、分隔线；截图 shots/q1b-result.png 明显改善
- 残留：三列窄导致「用时 0 分 · 参考 73 分」换行 → 已写进 Q4 顺带项
## Q2 阶段详情 / 帮助层 / 天气键 (22:58–23:03, agy 02ddecc0)
- 6,136 → 6,135 行；data.phases 八条 goalZh；uiPhaseSnap/uiRenderPhasePop 四读数（目标/工量/主力×1.5/参考·已用）+ 下一阶段；帮助层四组；天气 KeyT→KeyN
- 我的探针：N 键 sunny→dust、T 键不再切天气、hud-phase「P0 场地清理 · 0% · 主力挖掘机 · 还差 162 工量」、help 四组文案含倍速/巡游/存档/无障碍/N 切天气；errs=[]
## Q3 首启引导 (23:03–23:09, agy 02ddecc0)
- 6,135 → 6,194 行；polish 区新增 #hud-onboard 四步卡（① 按 1 上机 / ② 空格挖一斗 / ③ 开走卸土 / ④ Esc 交还）+ 跳过按钮 + localStorage.em_onboard_v15
- 我的探针：首帧 visible、step=0；按 Digit1 → step=1、①打勾、②高亮；errs=[]；截图 shots/q3-onboard.png
## Q4 界面层级 (23:09–23:17, agy 02ddecc0)
- 6,194 → 6,206 行；:root 加 --fs/--sp/--radius；.hazard 24→6px、.rivet 隐藏、模态内 hazard 隐藏；顶栏 <80px；按钮三级（描边次级，金色只留接管/主按钮）；读数去框、#hud-phase tabular-nums；模态 100vmax 遮罩 + body:has 降权工具栏
- 静态四检通过、errs=[]；截图 shots/q4-default.png：顶栏变单行细条，视觉噪声显著下降
## Q5 文案清理 (23:18–23:26, agy 02ddecc0)
- 6,206 → 6,201 行；11 条文案落地（hud-hint 单行 / 去 IDLE / 派活说人话 / 接管文案 / 存档 1 / 数值为教学简化 / m³ 统一 / 巡游 / 引导标题）
- 我另手改：#hud-result 保留 hazard 条（团队视觉标识）、spec 1.0m³、GC-120 · 12m³；m³ 共 13 处
- 验收：静态四检通过、errs=[]、banner 空；toast 合并后 showToast 16 处调用
## Q6 声音 (23:28–23:41, agy 02ddecc0)
- 6,201 → 6,625 行（+424，行数吃紧，已把上限放宽到 7,600 并加「每轮净增 ≤60 行」）
- core: AU_TIMBRE 六机 detune（+7/−5/+12/−9/+3/−7 cents）+ saw2 0.35 + 二次谐波 0.18 + 负载调制 + 排气突突 + AU_CHORDS_B 配乐变体 + rhythmOn/volM/volS/volV；语音 duck 压 sfx/amb
- 动作音：playSfx 23 处（dig/dump/pack/thud/clank）
- 我的探针：EM.audio.init() → ready=true、bus {master .9, amb 1, mach 1, sfx .8}、playSfx 不抛；errs=[]
- 顺手：六机 hint 里「Esc 交回 AI」→「交还自动作业」（8 处）、「W+A/D 差速」→「差速转向」
## 事故：Q6 回滚 (23:41–23:50)
- Q6 那轮把 ui/score/polish/boot 整块回写成旧版，Q1 结算面板/getFinalGrade/resetAll、Q1b 视觉、Q2 goalZh、Q3 首启引导、语音队列、双指缩放全部丢失
- 检测：Q7 后跑特性 grep，uiShowResult/getFinalGrade/hud-onboard/goalZh/auVoiceQueue/pinchSpan 全为 0（Q5 快照均 >0）
- 处置：clobber 版存 .history/index-v15-clobbered-6650.html；恢复 .history/index-v15-Q5.html（6,201 行）
- 防再犯：新增 ops/features.sh（15 条特性阈值，每轮必跑 FEATURES OK）；CONTRACT 增「禁止整块回写」三条；Q6/Q7 改 Q6b/Q7b
## Q6b+Q7b 重做 (23:50–23:59, agy 02ddecc0)
- 6,201 → 6,257 行（+56，守住 ≤60/轮）；AU_TIMBRE 六机 detune + saw2/harm + 负载调制 + 排气突突 + 语音压 sfx/amb；playSfx 14 处
- 存档：saveSlot/loadLatestSave 带 work+phase+cards；探针 100→0→100 通过；features 全绿；静态四检 + errs=[]
## Q9 挑战模式 + 工期 (00:01–00:06, agy 02ddecc0)
- 6,257 → 6,309 行；EM.score.challenge(true) 使 refMin=25，超时效率封顶 0.6 且每分钟 -2（≤-20）；最佳成绩 em_best_v15
- 探针：challenge(true) → 顶栏出现「工期 25:00」；errs=[]；features 全绿
## Q10 设备过热 (00:10–00:17, agy 02ddecc0)
- 6,309 → 6,362 行；core 新增 stepHeat(id,st,working,dt)：作业 +12/s、空闲 -8/s，>85 语音提示，到 100 强制停机 6s 后复位 45；AI 阈值 95
- 探针：exc.getStats() 现有 heat/coolT/overheated 三字段；无 setter（后续可加调试口）；errs=[]；features 全绿
## Q11 阶段开场播报 (00:18–00:25, agy 02ddecc0)
- 6,362 → 6,387 行；新增 #hud-phase-banner 滑入横幅 + UI_PHASE_OPEN 八句台词 + 语音队列 pri2
- 探针：setWork(1e9) 推进到 P1 后横幅文案「P1 基坑土方 · 主力挖掘机 · 参考 18 分钟」；errs=[]；features 全绿
## Q12 读卡回报 (00:26–00:32, agy 02ddecc0)
- 6,387 → 6,408 行；score 增 cardMul()（每卡 +2%）、markCard 联动、顶栏显示加成
- 探针：markCard×3 → cardMul 1 → 1.06；errs=[]；features 全绿

## 任务关闭 (2026-11-27 21:33)
- 用户指示「关闭这个任务」：探活循环 ops/watch_quota.sh 已停止，无 agy 进程在跑，不再下发新轮次。
- 关闭时状态：game/index.html 6,836 行、静态四检 0 违规、features 全绿；最新快照 .history/index-v15-w3-masterpiece.html
- 队列未完成项（下次继续时按序取）：Q13 天气联动、Q14 AI 派活回报、Q15 阶段小目标、Q16 操作浮字、Q17 空间音效、Q8 发布收尾。
