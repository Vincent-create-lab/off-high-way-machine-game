const P = window.EM.polish, S = window.EM.score;
const w0 = P.getStats().weather;
const fire = c => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true }));
fire('KeyN');
const w1 = P.getStats().weather;
fire('KeyT');
const w2 = P.getStats().weather;
document.querySelectorAll('[id^=btn-phase],[id^=hud-phase]').forEach(e=>e.click&&e.click());
const phaseTxt = (document.querySelector('#hud-phase')||{}).textContent || '';
b.probe = JSON.stringify({ w0, afterN: w1, afterT: w2, phaseTxt: phaseTxt.trim().slice(0,60),
  goalP1: (window.EM.score.phaseCfg()||{}).goalZh, helpHasSpeed: /倍速/.test((document.querySelector('#hud-help')||{}).innerHTML||'') });
