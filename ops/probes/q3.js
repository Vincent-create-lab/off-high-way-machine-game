const ob = document.querySelector('#hud-onboard');
const txt = ob ? (ob.innerText||'').replace(/\s+/g,' ').trim() : 'MISSING';
const st0 = ob ? { step: ob.dataset.step, done: ob.dataset.done, vis: getComputedStyle(ob).display } : null;
const fire = c => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true }));
fire('Digit1');
const st1 = ob ? { step: ob.dataset.step, txt: (ob.innerText||'').replace(/\s+/g,' ').slice(0,40) } : null;
b.probe = JSON.stringify({ txt: txt.slice(0,120), st0, st1, mode: (window.EM.core&&window.EM.core.getStats?1:0) });
