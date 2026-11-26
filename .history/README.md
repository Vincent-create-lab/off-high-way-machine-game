# .history —— index.html 轮次快照

项目没有 git，这里用整份文件快照兜底：Antigravity 某一轮写崩了 `boot`/`core`，可以直接回退。

- 命名：`index-r<N>.html`，**N 用 Antigravity 自己的轮次号**（它汇报时写的 R2/R3/R4），与 `PROGRESS.md` 的轮次相差 3（PROGRESS R5 = Antigravity R2）。
- 时机：该轮**验收通过后**立刻存，下一轮开始前它已经改过了，存晚了就丢。
- 回退：`cp .history/index-r4.html game/index.html`
- 只快照 `game/index.html`；规范与 PROGRESS 只追加，不用版本化。

## 已存快照

| 文件 | Antigravity 轮次 | PROGRESS 轮次 | 状态 | 行数 | sha256（前 12 位） |
|---|---|---|---|---|---|
| `index-r2.html` | R2 | R5 | 骨架（look/core/mach-exc 壳 + boot） | 373 | `d9b22dea9407` |
| — | R3 | R6 | **缺**（当时没存，世界 293 行的版本已丢失） | 660 | — |
| `index-r4.html` | R4 | R7 | 加 `phys`（定步 + 地形接触 + IK） | 852 | `ce5fe02ea3ea` |
