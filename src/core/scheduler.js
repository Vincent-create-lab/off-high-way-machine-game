/**
 * 统一固定帧调度管线（清零 #16：彻底替代 16 层 EM.core.startLoop 猴子补丁）
 * 严格按：① 输入采样 → ② AI/评分意图 → ③ 机械控制器 → ④ 世界/交通/物理 → ⑤ 渲染/UI 顺序执行
 */
export class EngineScheduler {
  constructor(state) {
    this.state = state;
    this.fixedDt = 1 / 60;
    this.acc = 0;
    this.autoSaveAcc = 0;
    this.running = false;
    this.rafId = 0;
    this.lastNow = 0;
    this.fixedStages = [];
    this.renderStages = [];
    this.onAutoSave = null;
    this.onAfterFrame = null;
  }

  setFixedStages(stages) {
    this.fixedStages = stages.filter(Boolean);
  }

  setRenderStages(stages) {
    this.renderStages = stages.filter(Boolean);
  }

  stepFixed(dt) {
    for (const fn of this.fixedStages) {
      fn(dt);
    }
  }

  stepRender(dt) {
    for (const fn of this.renderStages) {
      fn(dt);
    }
  }

  tick(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt || 0));
    if (!this.state.paused) {
      this.acc += dt * (this.state.mode === 'Sandbox' ? this.state.timeScale : 1);
      let sub = 0;
      while (this.acc >= this.fixedDt && sub < 5) {
        this.stepFixed(this.fixedDt);
        this.acc -= this.fixedDt;
        sub++;
      }
      if (sub >= 5) this.acc = Math.min(this.acc, this.fixedDt);
      this.autoSaveAcc += dt;
      if (this.autoSaveAcc >= 30) {
        this.autoSaveAcc = 0;
        try { this.onAutoSave?.(); } catch (_) {}
      }
    }
    this.onAfterFrame?.(dt);
    this.stepRender(dt);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastNow = typeof performance !== 'undefined' ? performance.now() : 0;
    const frame = (now) => {
      if (!this.running) return;
      const dt = (now - this.lastNow) / 1000;
      this.lastNow = now;
      this.tick(dt);
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
    if (this.rafId && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = 0;
  }
}
