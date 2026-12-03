const listeners = new Map();

export const state = {
  mode: 'Boot',
  timeScale: 1,
  paused: false,
  data: null
};

export function on(evt, fn) {
  if (!listeners.has(evt)) listeners.set(evt, new Set());
  listeners.get(evt).add(fn);
  return () => off(evt, fn);
}

export function off(evt, fn) {
  listeners.get(evt)?.delete(fn);
}

export function emit(evt, payload) {
  const set = listeners.get(evt);
  if (!set) return;
  for (const fn of set) fn(payload);
}

export function setMode(m) {
  state.mode = m;
  emit('mode', m);
}

export function showToast(msg, ms = 2000) {
  const el = typeof document !== 'undefined' && document.getElementById('hud-toast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(showToast._tm);
  showToast._tm = setTimeout(() => {
    el.style.display = 'none';
  }, ms);
}
