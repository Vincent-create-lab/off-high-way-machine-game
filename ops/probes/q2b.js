const fire = c => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true }));
fire('KeyH');
const h = (document.querySelector('#hud-help')||{}).innerHTML || '';
const txt = h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
b.probe = JSON.stringify({ shown: h.length > 40, txt: txt.slice(0, 260) });
