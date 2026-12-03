const S = window.EM.score;
S.setWork(1e9);
const bn = document.querySelector('#hud-phase-banner');
b.probe = JSON.stringify({ phase: EM.ai.getPhase().idx, banner: !!bn, txt: bn ? (bn.textContent||'').replace(/\s+/g,' ').slice(0,60) : null });
