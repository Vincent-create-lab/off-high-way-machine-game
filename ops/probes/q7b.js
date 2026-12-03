const S = window.EM.score, C = window.EM.core;
S.resetAll(); S.setWork(100);
const before = { work: S.score().work, phase: EM.ai.getPhase().idx };
C.saveSlot(1);
S.setWork(0);
const mid = S.score().work;
const ok = C.loadLatestSave();
const after = { work: S.score().work, phase: EM.ai.getPhase().idx };
b.probe = JSON.stringify({ before, mid, ok: !!ok, after });
