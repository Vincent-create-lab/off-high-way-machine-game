const AGE_MODE_KEY = 'em_age_mode_v20';
const STICKERS_KEY = 'em_stickers_v20';

const eduCards = new Map();
const labs = new Map();
const ageListeners = new Set();

function readStorage(key) {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch (_) {
    return null;
  }
}

function writeStorage(key, val) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
  } catch (_) {}
}

let ageMode = (() => {
  const saved = readStorage(AGE_MODE_KEY);
  return saved === 'pro' || saved === 'kid' ? saved : 'kid';
})();

const stickers = new Set((() => {
  try {
    const raw = readStorage(STICKERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s) : [];
  } catch (_) {
    return [];
  }
})());

function saveStickers() {
  writeStorage(STICKERS_KEY, JSON.stringify(Array.from(stickers)));
}

/**
 * 双龄科普与交互实验注册表
 */
export function registerEduCards(machineId, { kid = [], pro = [] } = {}) {
  if (!machineId) throw new Error('registerEduCards requires machineId');
  const prev = eduCards.get(machineId) || { kid: [], pro: [] };
  eduCards.set(machineId, {
    kid: kid.length ? kid.slice() : prev.kid,
    pro: pro.length ? pro.slice() : prev.pro
  });
}

export function registerLab(labSpec) {
  if (!labSpec || !labSpec.id) throw new Error('registerLab requires id');
  labs.set(labSpec.id, labSpec);
  return labSpec;
}

export function getCards({ machineId, mode = ageMode } = {}) {
  const m = mode === 'kid' ? 'kid' : 'pro';
  if (machineId) {
    return (eduCards.get(machineId)?.[m] || []).slice();
  }
  return listAllCards(m);
}

export function listAllCards(mode = ageMode) {
  const m = mode === 'kid' ? 'kid' : 'pro';
  const out = [];
  for (const entry of eduCards.values()) {
    out.push(...(entry[m] || []));
  }
  return out;
}

export function getLab(id) {
  return labs.get(id) || null;
}

export function listLabs() {
  return Array.from(labs.values());
}

export function setAgeMode(mode) {
  ageMode = mode === 'pro' ? 'pro' : 'kid';
  writeStorage(AGE_MODE_KEY, ageMode);
  for (const fn of ageListeners) {
    try {
      fn(ageMode);
    } catch (_) {}
  }
  return ageMode;
}

export function getAgeMode() {
  return ageMode;
}

export function onAgeModeChange(fn) {
  if (typeof fn !== 'function') return () => {};
  ageListeners.add(fn);
  return () => ageListeners.delete(fn);
}

export function unlockSticker(id) {
  if (typeof id !== 'string' || !id) return false;
  const isNew = !stickers.has(id);
  stickers.add(id);
  if (isNew) saveStickers();
  return isNew;
}

export function hasSticker(id) {
  return typeof id === 'string' && stickers.has(id);
}

export function listStickers() {
  return Array.from(stickers);
}

export function getStickerCount() {
  return stickers.size;
}

export function exportStickers() {
  return Array.from(stickers);
}

export function importStickers(ids) {
  if (!Array.isArray(ids)) return Array.from(stickers);
  stickers.clear();
  for (const id of ids) {
    if (typeof id === 'string' && id) stickers.add(id);
  }
  saveStickers();
  return Array.from(stickers);
}
