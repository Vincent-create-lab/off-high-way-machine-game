# 交接指令 — 给 Antigravity（v1.4 收尾 + v1.5 起步）

> 用法：把本文件全文粘给 Antigravity 作为第一条消息。它不需要你再解释背景。
> 生成时间：2026-11-26 20:20（Asia/Shanghai）。基线：`game/index.html` **5,997 行**。

---

## 0. 先做基线校验（不改任何文件）

```bash
cd "/Users/wanglikun/off high way machine game project"
wc -l game/index.html
grep -c "BoxGeometry" game/index.html          # 必须 0
grep -c '^```' game/index.html                 # 必须 0
grep -c "// \.\.\." game/index.html            # 必须 0
grep -n "REGION:" game/index.html | head -40   # 拿到当前 REGION 行号表
```

然后用 headless Chrome 确认页面能跑、无报错：

```bash
cd /tmp && python3 - <<'PY'
src=open('/Users/wanglikun/off high way machine game project/game/index.html',encoding='utf-8').read()
inj='''<script>setTimeout(()=>{try{window.EM.cameraCtrl.zoom(7.2);window.EM.cameraCtrl.orbit(0.35,0);}catch(e){}},300);</script></body>'''
open('/tmp/v.html','w',encoding='utf-8').write(src.replace('</body>',inj,1))
PY
TMPDIR=/tmp "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-sandbox \
  --user-data-dir=/tmp/emprof --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
  --window-size=1280,720 --allow-file-access-from-files --virtual-time-budget=24000 \
  --screenshot=/tmp/baseline.png "file:///tmp/v.html"
```

**注意**：`Runtime.evaluate` 在这个页面（SwiftShader 首次编译着色器）经常超时，不要用它做主判据；要读运行时状态就注入脚本写 `document.body.dataset.x`，再 `--dump-dom | grep`。`Page.captureScreenshot` 会挂起，别用。

基线三项必须报告给用户后才开始改：行数、`err-banner` 是否为空、截图。

---

## 1. 第一件事：放宽行数上限并写进规则

修改 `.agents/rules/00-project.md`：

- 行数上限 `6,000` → **`7,000`**。
- 新增一条 **R-V14-09**：
  > 单文件上限 7,000 行；每个 `REGION` ≤ 800 行；文件头部维护 REGION 行号索引表并在每轮结束后更新；每轮 PROGRESS 记录 `+N 行 / 用途`，连续两轮净增 > 100 行必须先压缩。

修改 `1.4/工程机械超市_REQUIREMENTS_v1.4.md`：追加 R-V14-09 原文。
修改 `1.4/PROGRESS_v1.4.md`：记一行「上限放宽 6000→7000，理由与纪律见 R-V14-09」。

**不要**顺手放宽其它约束：零外部资产、`three@0.170.0` 单依赖、2 盏实时光源、`BoxGeometry` 为 0、颜色只取 `PALETTE`、`grep -c '^```'` 为 0。

---

## 2. 每轮的固定工作流

1. 只读本轮目标 `REGION`，**禁止通读全文**；需要跨区信息就 grep 函数名。
2. 一次只改一个 `REGION`（新增功能可以新增一个 REGION）。
3. 改完跑「静态四检 + 截图 + 探针」。
4. 更新 `1.4/PROGRESS_v1.4.md` 表格与证据，截图存 `shots/v14-<轮号>-<主题>.png`（1280×720）。
5. 给用户报告：改了什么、行数变化、验证命令与关键输出、剩下什么。

---

## 3. 任务清单（按顺序做，每项独立一轮）

### R-A 压缩到 ≤ 5,850 行（不改变任何视觉）

- `REGION: env`：`enStep` 里鸟/人/车/船四段循环结构重复，抽 `enLoop(list, fn)`；`enSky/enClouds/enHills` 里重复的 `new THREE.Mesh` 建体抽小工具。
- `REGION: city`：`specs.forEach`、树、路灯三段 for 合并；阳台/退台重复参数提常量。
- 验收：行数 ≤ 5,850；`EM.env.getStats()` 各计数与改前完全一致；改前后同一机位截图肉眼看不出差异。

### R-B 设施点选（`REGION: boot` + `REGION: props`）

- 在 `btBindPick` 的 pointerup 分支里，机器判定**之前**加一步：`raycaster.intersectObjects([SITE_TOWER, SITE_GATE, SITE_WASH], true)`，命中则 `EM.props.prToggleFacility('tower'|'gate'|'wash')`，弹 toast，并 `EM.audio.speak(...)` 播一句状态。
- 悬停同样给标签：复用 `#hud-hover`，文案「塔吊预警灯 · 点击切换」「道闸 · 点击抬杆」「洗车槽 · 点击喷雾」。
- 保持拖拽阈值 ≤5px 的判定，点选不能和视角拖拽打架。
- 验收：三个设施各点一次，灯亮/灭、杆抬/落、喷雾开/停，`err-banner` 为空。

### R-C 阶段进度详情（`REGION: ui`）

- 顶栏 `#hud-phase` 可点击，弹出 320px 面板：阶段名、目标工量、已完成 %、剩余方量、下一阶段解锁条件、该阶段主力机型。
- **数据只读现有真源**：先 grep `syncUi` 里顶栏阶段文本的赋值处，复用同一个对象；不要新造状态机。
- 卡片/模态打开时面板要关闭，避免叠层；`Esc` 关闭。
- 验收：P0–P7 每个阶段点开，数字与顶栏一致；关闭后不残留。

### R-D 语音队列 + 异常播报（`REGION: core` + `REGION: ui`）

- `auSt` 加 `voQ: []`、`voLast: {}`；`auSpeak(text, opt)` 改为入队：优先级 `安全 3 > 阶段 2 > 科普 1 > 闲聊 0`；同文本 8s 内去重；队列上限 3；`speechSynthesis.speaking` 时等 `onend` 再出队；无语音合成时只走字幕。
- `uiShowWhy` 触发时 `EM.audio.speak(def.why)`（300s 冷却不变）。
- 验收：连续触发 3 条播报，不互相截断、不重复、字幕逐条出现。

### R-E 街道细节（`REGION: props`，西南角空地）

- 材料堆场（钢管捆 `CylinderGeometry`、模板垛、砖垛）、围挡广告牌（CanvasTexture 由 `PALETTE` 画）、电力线（`Line`/细圆柱）、临时停车场（地面划线 + 3 辆皮卡，车体复用 `ctBoxGeo`）。
- 全部挂 `props` 组，避免参与点选射线；不使用 `BoxGeometry`；不新增 PALETTE 外颜色。
- 验收：默认视角 + 2× 缩放截图各一张，无 z-fighting、无穿模。

### R-F 环境可见性 A/B（只在 R-A 完成后做，二选一）

- 方案 A：相机 pitch 下限 `0.28` → `0.18`（`REGION: boot` 或 `polish` 里搜 `pitch` 下限）。
- 方案 B：河道从 `x=322` 内移到 `x≈120`（`REGION: env` 的 `EN_CFG.WATER_X` 与堤岸/桥坐标一起改）。
- 两个方案各截一张默认机位图，交给用户选，**不要同时改雾参数**（`150–520m` 是 v1.3 验收项）。

### R-G（可选）声音质感

- 履带吱呀（带通噪声 + 0.7Hz 幅度调制）、金属敲击、液压泄压、倒车蜂鸣，按档位/负载触发；配乐扩到 8 小节、两套鼓点；施工节奏音单独开关（对齐 R-AUD-05）。

---

## 4. 禁止事项

1. 不准把上限提到 7,000 以上；不够就先压缩。
2. 不准引入任何外部资产、字体、音频文件、新依赖。
3. 不准用 `BoxGeometry`；箱体一律 `ctBoxGeo`（Shape+Extrude）。
4. 不准在 `PALETTE` 定义处之外写十六进制颜色。
5. 不准删检查、跳过检查、放宽验收标准来"通过"。
6. 不准一次改多个 `REGION`；不准通读全文再动手。
7. 改动前先确认 `file://` 双击仍可运行（不是只测 localhost）。

---

## 5. 交付格式

每轮结束给用户：

- 本轮改动（函数级，不贴大段代码）
- 行数：改前 → 改后（净增/净减）
- 验证：四条静态检查输出 + 截图路径 + 探针关键字段
- 未完成/风险：明确列出，不许含糊

---

## 6. 自动下发方式（DeepSeek 侧已验证）

本机已装官方 CLI（v1.5.18，`~/.local/bin/agy`），可 headless 直接下发本文件，不必人工粘贴窗口。

```bash
cd "/Users/wanglikun/off high way machine game project"
export PATH="$HOME/.local/bin:$PATH"
agy -p "$(cat 1.4/HANDOFF_ANTIGRAVITY.md)
你是本任务的执行 Agent。请从 R-A 开始按顺序执行到 R-G，每完成一项更新 1.4/PROGRESS_v1.4.md 并跑四项静态检查；全部完成后输出改动清单、行数、验证命令与结果。" \
  --output-format stream-json --print-timeout 0
```

已验证事实：

- `agy -p ... --output-format json` 返回信封 `{conversation_id,status,response,error,duration_seconds,num_turns,usage}`；探针 `wc -l game/index.html` 返回 `5997`，说明工作区只读命令可自动执行。
- 需要审批的动作会被**软拒绝**（写 stderr）。预授权写在 `~/.gemini/antigravity-cli/settings.json`：
  `{"permissions":{"allow":["write_file(game/)","command(wc)","command(grep)","command(python3)","command(/Applications/Google Chrome.app/Contents/MacOS/Google Chrome)"]}}`
- agy 要写 `~/.gemini/antigravity-cli/`（日志/会话/installation_id），所以调用它的进程必须是 `danger-full-access`，否则报 `mkdir /Users/<user>/.gemini/antigravity-cli: operation not permitted`。
- 额度耗尽时返回 `status:ERROR`、`error:"Your AI credits balance is too low to continue."`、stderr `AGY_ERROR: {"status":"RESOURCE_EXHAUSTED","error_code":429}`，exit 3。等 10 分钟重试。
- `--continue` 可接着上一次会话；`--input-format stream-json` 可在单进程里连续下发多轮，避免每轮重付系统提示。
