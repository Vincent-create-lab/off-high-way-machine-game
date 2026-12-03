const S = window.EM.score;
S.resetAll();
for (let i = 0; i < 10; i++) S.setWork(1e9);
const el = document.getElementById('hud-result');
const g = S.getFinalGrade();
const txt = el ? (el.innerText || '').replace(/\s+/g, ' ').slice(0, 160) : 'MISSING';
const beforeReset = { phase: EM.ai.getPhase().idx, stars: g.stars, total: Math.round(g.total) };
S.resetAll();
b.probe = JSON.stringify({
  shown: !!el, visible: el ? getComputedStyle(el).display !== 'none' : false, txt,
  ...beforeReset, afterResetPhase: EM.ai.getPhase().idx, afterResetWork: S.score().work
});
