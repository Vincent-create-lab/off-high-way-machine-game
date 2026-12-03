# ops/SUPERVISOR.md — 夜间循环守则（监督者 = DSH 会话，执行者 = agy）

## 角色
- 执行者：`~/.local/bin/agy -p "<prompt>" --output-format json --print-timeout 0`（Antigravity CLI）。
  它只在 `~/.gemini/antigravity-cli/settings.json` 的 `permissions.allow` 白名单内写文件/跑命令。
- 监督者（我）：写 `1.5/ROUND-NN.md` 下发 → 后台 job 跑 agy → 验收（`ops/verify.sh` + 探针）→ 写下一轮。
  **绝不让 agy 自己决定下一轮做什么**：它的 HANDOFF 批量计划（R-A…R-G）优先级低于「目标链、结算、引导」。

## 铁律
1. **同一时刻只允许一个 agy 进程**写 `game/index.html`。每次下发前：
   `ps -eo pid,etime,command | grep '[a]gy -p'`；发现非本轮的 agy 立即 `kill -9`。
   （2026-11-26 21:43 抓到过一个并行 agy：PID 7399，走旧会话跑 R-D→R-G，已杀。）
2. 每轮前快照：`cp game/index.html .history/index-<tag>.html`，记行数+md5；验收时对比。
3. 每轮验收至少：`ops/verify.sh <tag>`（静态四项 + 无头 Chrome 探针 + 截图），
   外加本轮自定的行为探针（`EM.*` 调试接口逐条断言）。
4. 每轮记录写进 `ops/ROUNDS.md`：轮次 / 改了什么 REGION / 行数 / 探针结果 / 结论。
5. 额度耗尽（`status:ERROR` + `RESOURCE_EXHAUSTED` 429）→ 记下时间，每 5 分钟探一次
   `agy -p "ok" --output-format json --print-timeout 60`，成功即恢复循环。
6. **09:00 之后不再下发新轮**（用户要求在 m00002 里定的）。09:00 前若在跑，等它收尾、验收完再停。

## 时间盒
- 一轮 agy ≈ 8–20 分钟；一夜到 09:00 约 11 小时，扣掉额度等待，实际约 15–25 轮。
- 优先级：目标链 > 五机收益 > 结算/评级 > 首启引导 > 阶段详情 > UI 层级/版式 > 文案 > 音频 > 环境细节。
