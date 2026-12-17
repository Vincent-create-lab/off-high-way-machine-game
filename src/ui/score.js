const SC_BEST_KEY = 'em_best_v15';
const SC_ACH_KEY = 'em_ach_v15';
const SC_ACH_DEFS = [
  { id: 'first_work', title: '初试身手', desc: '亲手完成首次机械作业' },
  { id: 'lead_pro', title: '主力专家', desc: '使用当阶段主力机型作业 5 次' },
  { id: 'zero_hit', title: '零事故标兵', desc: '零碰撞零违规完成全部工程' },
  { id: 'card_all', title: '百科全书', desc: '集齐全部工程知识卡' },
  { id: 'lab_fan', title: '原理实验家', desc: '体验 3 台以上机械的 2D 小实验' },
  { id: 'speed_run', title: '极速封顶', desc: '25 分钟挑战模式下准时交付' }
];
const sc = {
  work: 0, elapsed: 0, done: false, gameDone: false, hooked: false, challengeOn: false, best: null,
  cards: new Set(), hits: { light: 0, medium: 0, heavy: 0 }, violations: 0, propPenalty: 0, propHits: 0, quality: 88,
  ach: new Set(), leadOps: 0, labsTried: new Set(), achLoaded: false
};
function loadAch() {
  if (sc.achLoaded) return;
  sc.achLoaded = true;
  try {
    const raw = typeof localStorage !== 'undefined' && localStorage.getItem(SC_ACH_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Array.isArray(p.unlocked)) p.unlocked.forEach((id) => sc.ach.add(id));
      if (Number.isFinite(p.leadOps)) sc.leadOps = p.leadOps;
      if (Array.isArray(p.labsTried)) p.labsTried.forEach((id) => sc.labsTried.add(id));
    }
  } catch (_) {}
}
function saveAch() {
  loadAch();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SC_ACH_KEY, JSON.stringify({ unlocked: [...sc.ach], leadOps: sc.leadOps, labsTried: [...sc.labsTried] }));
    }
  } catch (_) {}
}
function unlockAchievement(id) {
  loadAch();
  const def = SC_ACH_DEFS.find((d) => d.id === id);
  if (!def || sc.ach.has(id)) return false;
  sc.ach.add(id); saveAch();
  window.EM.core?.emit?.('achievement:unlock', { id: def.id, title: def.title, desc: def.desc });
  return true;
}
function recordLab(labId) {
  loadAch();
  if (!labId) return sc.labsTried.size;
  sc.labsTried.add(labId); saveAch();
  if (sc.labsTried.size >= 3) unlockAchievement('lab_fan');
  return sc.labsTried.size;
}
function getAchievements() {
  loadAch();
  return SC_ACH_DEFS.map((d) => ({ id: d.id, title: d.title, desc: d.desc, unlocked: sc.ach.has(d.id) }));
}
function loadBest() {
  if (sc.best) return sc.best;
  try { const raw = typeof localStorage !== 'undefined' && localStorage.getItem(SC_BEST_KEY); if (raw) sc.best = JSON.parse(raw); } catch (_) {}
  return sc.best;
}
function setBest(b) {
  if (!b || !Number.isFinite(b.bestScore)) return sc.best;
  sc.best = { bestScore: +Number(b.bestScore).toFixed(1), bestTime: Math.max(0, Math.round(b.bestTime || 0)), stars: Math.max(1, Math.min(5, Math.round(b.stars || 1))) };
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(SC_BEST_KEY, JSON.stringify(sc.best)); } catch (_) {}
  return sc.best;
}
function recordBest(g) {
  const cur = loadBest(), sec = Math.round(sc.elapsed || (g.timeMin || 0) * 60);
  if (!cur || g.total > cur.bestScore || (g.total === cur.bestScore && sec < cur.bestTime)) return setBest({ bestScore: g.total, bestTime: sec, stars: g.stars });
  return cur;
}
function challenge(enabled) {
  if (enabled !== undefined) { sc.challengeOn = !!enabled; window.EM.ui?.syncUi?.(true); }
  return sc.challengeOn;
}
function refMinVal() {
  if (sc.challengeOn) return 25;
  const phases = window.EM.core?.state?.data?.phases || [];
  return phases.reduce((acc, p) => acc + (Number(p.targetMin) || 0), 0) || 73;
}
function phaseIdx() { return window.EM.ai?.getPhase?.().idx || 0; }
function phaseCfg() {
  const phases = window.EM.core?.state?.data?.phases || [];
  const idx = Math.max(0, Math.min(Math.max(0, phases.length - 1), phaseIdx()));
  return phases[idx] || { id: 'P0', nameZh: '场地清理', targetMin: 6, targetWork: 162, lead: 'exc' };
}
function score() {
  const p = phaseCfg(), tw = p.targetWork || 162;
  const m = window.EM.machines.exc?.getMetrics?.() || { m3Dug: 0, m3Dumped: 0 };
  const pct = sc.gameDone ? 100 : Math.min(100, +((100 * sc.work) / tw).toFixed(2));
  return {
    phaseId: p.id, pct, work: +sc.work.toFixed(2), targetWork: tw,
    m3Dug: +m.m3Dug.toFixed(2), m3Dumped: +m.m3Dumped.toFixed(2),
    cardsFound: sc.cards.size, elapsed: +sc.elapsed.toFixed(2), elapsedMin: +(sc.elapsed / 60).toFixed(2)
  };
}
function getGrade() {
  const refS = (phaseCfg().targetMin || 6) * 60;
  const eff = Math.max(0, Math.min(100, Math.round((100 * refS) / Math.max(1, sc.elapsed || refS))));
  const baseSafety = Math.max(0, 100 - sc.hits.light * 2 - sc.hits.medium * 6 - sc.hits.heavy * 18 - sc.violations * 8);
  const safety = Math.max(0, baseSafety - sc.propPenalty);
  const total = +(sc.quality * 0.4 + eff * 0.4 + safety * 0.2).toFixed(1);
  const stars = total >= 85 ? 3 : (total >= 70 ? 2 : (total >= 50 ? 1 : 0));
  const progressK = +Math.min(1.5, Math.max(1.0, 0.5 + sc.quality / 100)).toFixed(2);
  const g = { quality: sc.quality, efficiency: eff, safety, total, stars, progressK, hits: Object.assign({}, sc.hits), violations: sc.violations, propPenalty: sc.propPenalty, propHits: sc.propHits };
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.scoreGrade = JSON.stringify(g);
  return g;
}
function getFinalGrade() {
  const refMin = refMinVal();
  const timeMin = +(sc.elapsed / 60).toFixed(2);
  const overtime = sc.challengeOn ? Math.max(0, sc.elapsed / 60 - refMin) : 0;
  const efficiency = +Math.max(0.2, Math.min(overtime > 0 ? 0.6 : 1.2, refMin / Math.max(0.01, sc.elapsed / 60))).toFixed(3);
  const penaltyPts = (sc.hits.light || 0) * 0.02 + (sc.hits.medium || 0) * 0.06 + (sc.hits.heavy || 0) * 0.16;
  const hits = (sc.hits.light || 0) + (sc.hits.medium || 0) + (sc.hits.heavy || 0);
  const safety = +Math.max(0, Math.min(1, 1 - penaltyPts - sc.violations * 0.05 - sc.propPenalty * 0.01)).toFixed(3);
  const cardsTotal = (window.EM.core?.state?.data?.cards || []).length || 24;
  const knowledge = +Math.max(0, Math.min(1, sc.cards.size / cardsTotal)).toFixed(3);
  const penalty = overtime > 0 ? +(Math.min(20, overtime * 2)).toFixed(1) : 0;
  const total = +Math.max(0, 100 * (0.5 * efficiency + 0.3 * safety + 0.2 * knowledge) - penalty).toFixed(1);
  const stars = total >= 92 ? 5 : (total >= 80 ? 4 : (total >= 68 ? 3 : (total >= 52 ? 2 : 1)));
  return { stars, total, efficiency, safety, knowledge, timeMin, refMin, hits, violations: sc.violations, propPenalty: sc.propPenalty, propHits: sc.propHits, cards: sc.cards.size, challenge: sc.challengeOn, overtime: +overtime.toFixed(2), penalty };
}
function resetAll() {
  sc.work = 0; sc.elapsed = 0; sc.done = false; sc.gameDone = false;
  sc.hits = { light: 0, medium: 0, heavy: 0 }; sc.violations = 0; sc.propPenalty = 0; sc.propHits = 0; sc.quality = 88;
  window.EM.ai?.setPhase?.(0);
  window.EM.ai?.snapStandbyToGarage?.();
  window.EM.props?.setPhaseOverride?.(null);
  window.EM.destructibles?.restoreAll?.({ silent: true });
  window.EM.workflow?.reset?.();
  window.EM.world?.resetTerrain?.();
  setElapsed(0);
  window.EM.ui?.hideResult?.();
  window.EM.ui?.syncUi?.(true);
  return score();
}
function recordCollision(tier) { if (sc.hits[tier] !== undefined) sc.hits[tier]++; return getGrade(); }
function recordViolation() { sc.violations++; return getGrade(); }
export function recordPropDamage(pts = 2, labelZh = '场地设施', kind = 'prop') {
  const delta = Math.max(0, Number(pts) || 0);
  sc.propHits++;
  sc.propPenalty += delta;
  return { ...getGrade(), lastLabelZh: labelZh, lastKind: kind };
}
function setQuality(q) { sc.quality = Math.max(0, Math.min(100, Number(q) || 0)); return getGrade(); }
function checkPhaseDone() {
  if (sc.gameDone) return;
  const idx = phaseIdx(), tw = phaseCfg().targetWork || 162;
  if ((100 * sc.work) / tw < 100) return;
  const grade = getGrade();
  if (idx < 7) {
    sc.work = 0; sc.done = false;
    window.EM.core.emit('phase:done', { from: idx, to: idx + 1, grade });
  } else {
    sc.work = tw; sc.done = true; sc.gameDone = true;
    recordBest(getFinalGrade());
    checkGameAch();
    window.EM.core.emit('game:done', { grade });
  }
}
function cardMul() {
  const tot = (window.EM.core?.state?.data?.cards || []).length || 24;
  return +((1 + 0.02 * sc.cards.size) * (sc.cards.size >= tot ? 1.1 : 1)).toFixed(4);
}
function weightFor(machine) {
  const base = !machine ? 1.0 : (machine === phaseCfg().lead ? 1.5 : 0.8);
  return +(base * cardMul()).toFixed(4);
}
function progAdd(n, machine) {
  if (sc.gameDone) return score();
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return score();
  sc.work += v * weightFor(machine);
  checkPhaseDone();
  return score();
}
function setWork(n) {
  if (sc.gameDone) return score();
  sc.work = Math.max(0, Number(n) || 0);
  checkPhaseDone();
  return score();
}
function forceComplete() {
  if (sc.gameDone) return score();
  return setWork(phaseCfg().targetWork || 162);
}
function levelFrac() {
  if (sc.gameDone) return 1;
  const tw = phaseCfg().targetWork || 162;
  return Math.min(1, Math.max(0, (phaseIdx() + Math.min(1, sc.work / tw)) / 8));
}
function tickScore(dt) {
  if (window.EM.core?.state?.paused || sc.gameDone) return;
  sc.elapsed += Math.max(0, dt || 0);
  getGrade();
}
function setElapsed(sec) { sc.elapsed = Math.max(0, Number(sec) || 0); getGrade(); return score(); }
function markCard(idx) {
  if (idx === undefined || idx === null) return sc.cards.size;
  const prev = sc.cards.size;
  sc.cards.add(idx);
  const tot = (window.EM.core?.state?.data?.cards || []).length || 24;
  if (sc.cards.size !== prev) {
    if (!sc.fullCardNotified && sc.cards.size >= tot) {
      sc.fullCardNotified = true;
      window.EM.toast?.(`知识卡集齐 ${tot}/${tot}！本局全部机械效率 ×1.1`);
      window.EM.audio?.speak?.('知识卡全部集齐，本局全部机械效率提升一成！', { pri: 2, key: 'cards:full' });
    }
    if (sc.cards.size >= tot) unlockAchievement('card_all');
    window.EM.ui?.syncUi?.(true);
  }
  return sc.cards.size;
}
function checkGameAch() {
  const hits = (sc.hits.light || 0) + (sc.hits.medium || 0) + (sc.hits.heavy || 0);
  if (hits === 0 && sc.violations === 0 && sc.propHits === 0) unlockAchievement('zero_hit');
  if (sc.challengeOn && (sc.elapsed / 60) <= 25) unlockAchievement('speed_run');
}
function onPlayerProcess(ev) {
  loadAch();
  const isLead = !!(ev?.machine && ev.machine === phaseCfg().lead);
  progAdd(Number(ev?.work ?? ev?.bonus) || 0, ev?.machine);
  unlockAchievement('first_work');
  if (isLead) {
    sc.leadOps++; saveAch();
    if (sc.leadOps >= 5) unlockAchievement('lead_pro');
  }
}
const SC_EDU_KEY = 'em_edu_read_v16';
const SC_ORDER = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
function syncFromEduStore(payload) {
  let p = payload;
  if (!p) {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(SC_EDU_KEY);
      if (raw) p = JSON.parse(raw);
    } catch (_) {}
  }
  if (!p || typeof p !== 'object') return sc.cards.size;
  if (Array.isArray(p.cards)) {
    p.cards.forEach((cid) => {
      const m = /^([a-z]{3})_(\d+)$/.exec(String(cid));
      if (!m) return;
      const mi = SC_ORDER.indexOf(m[1]), ci = Number(m[2]);
      if (mi >= 0 && ci >= 0 && ci < 3) markCard(mi * 3 + ci);
    });
  }
  if (Array.isArray(p.labs)) p.labs.forEach((lid) => { if (lid) recordLab(String(lid)); });
  return sc.cards.size;
}
function initEduSync() {
  syncFromEduStore();
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('em_edu_sync');
      ch.onmessage = (ev) => { if (ev?.data?.type === 'em_edu_sync') syncFromEduStore(ev.data.data || ev.data); };
    }
  } catch (_) {}
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('message', (ev) => {
      if (ev?.data?.type === 'em_edu_sync') syncFromEduStore(ev.data.data || ev.data);
      else if (ev?.data?.type === 'em_takeover' && ev.data.machine) window.EM.takeoverMachine?.(ev.data.machine);
    });
    window.addEventListener('storage', (ev) => { if (ev?.key === SC_EDU_KEY) syncFromEduStore(); });
    window.addEventListener('focus', () => syncFromEduStore());
  }
}

export function initScoreSync() {
  if (!sc.eventsBound && window.EM?.core?.on) {
    sc.eventsBound = true;
    window.EM.core.on('player:process', onPlayerProcess);
    window.EM.core.on('ai:work', (ev) => progAdd(Number(ev?.work) || 0));
    window.EM.core.on('collision', (ev) => recordCollision(ev?.tier));
    window.EM.core.on('violation', () => recordViolation());
    window.EM.core.on('game:done', checkGameAch);
  }
  initEduSync();
}

export const scoreApi = {
  score,
  tick: tickScore,
  setElapsed,
  setWork,
  forceComplete,
  levelFrac,
  weightFor,
  cardMul,
  markCard,
  challenge,
  getCards: () => [...sc.cards],
  getBest: loadBest,
  setBest,
  recordBest,
  getAchievements,
  unlockAchievement,
  recordLab,
  syncEdu: syncFromEduStore,
  isDone: () => sc.gameDone,
  phaseCfg,
  recordCollision,
  recordViolation,
  recordPropDamage,
  setQuality,
  getGrade,
  getFinalGrade,
  resetAll
};
