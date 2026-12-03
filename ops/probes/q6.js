const A = window.EM.audio;
const ok = A.init();
A.playSfx('dig'); A.playSfx('clank');
const st = A.getStats();
const e = window.EM.audio;
b.probe = JSON.stringify({ init: ok, ready: st.ready, bus: st.bus, rhythmOn: st.rhythmOn, vq: st.vq, hasTimbre: typeof window.AU_TIMBRE !== 'undefined' });
