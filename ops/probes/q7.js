const S = window.EM.score;
S.setWork(500);
const s1 = S.score();
const saved = window.EM.core.saveSlot ? 1 : 0;
let loaded = 'n/a';
try { window.EM.core.saveSlot(1); S.setWork(0); const ok = window.EM.core.loadLatestSave && window.EM.core.loadLatestSave(); loaded = { ok: !!ok, work: S.score().work, phase: EM.ai.getPhase().idx }; } catch(e) { loaded = 'ERR:'+e.message; }
b.probe = JSON.stringify({ work: s1.work, phase: s1.phaseId, saved, loaded });
