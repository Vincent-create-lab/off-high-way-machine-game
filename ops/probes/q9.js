const S = window.EM.score;
S.challenge(true);
const on = S.score();
const el = document.querySelector('#hud-timer,[id*=timer],[id*=clock]');
S.challenge(false);
const off = S.score();
b.probe = JSON.stringify({ refOn: on.refMin, refOff: off.refMin, chOn: on.challenge, timerEl: !!el, timerTxt: el ? el.textContent.slice(0,20) : null });
