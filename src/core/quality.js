export const QUALITY_STORAGE_KEY = 'em_quality_v20';

export const QUALITY_TIERS = {
  high: {
    id: 'high',
    labelZh: '高配',
    dprCap: 2.0,
    shadowSize: 2048,
    postOutline: true,
    postScale: 1.0,
    maxVehicles: 18,
    maxParticles: 220,
    envDetail: 'full'
  },
  balanced: {
    id: 'balanced',
    labelZh: '均衡',
    dprCap: 1.5,
    shadowSize: 1024,
    postOutline: true,
    postScale: 0.5,
    maxVehicles: 12,
    maxParticles: 120,
    envDetail: 'balanced'
  },
  low: {
    id: 'low',
    labelZh: '流畅',
    dprCap: 1.25,
    shadowSize: 512,
    postOutline: false,
    postScale: 0,
    maxVehicles: 8,
    maxParticles: 60,
    envDetail: 'low'
  }
};

export const QUALITY_ORDER = ['high', 'balanced', 'low'];

export function detectDefaultTier(env = {}) {
  const query =
    env.query !== undefined
      ? env.query
      : (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('quality') : null);
  if (query && QUALITY_TIERS[query]) return query;

  let stored = env.stored;
  if (stored === undefined && typeof localStorage !== 'undefined') {
    try {
      stored = localStorage.getItem(QUALITY_STORAGE_KEY);
    } catch (_) {}
  }
  if (stored && QUALITY_TIERS[stored]) return stored;

  const w = env.width ?? (typeof window !== 'undefined' ? window.innerWidth : 1280) ?? 1280;
  const h = env.height ?? (typeof window !== 'undefined' ? window.innerHeight : 720) ?? 720;
  const coarse =
    env.coarsePointer !== undefined
      ? !!env.coarsePointer
      : (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches);
  const ua = env.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '') ?? '';
  const mem = env.deviceMemory ?? (typeof navigator !== 'undefined' ? Number(navigator.deviceMemory || 0) : 0);
  const cores = env.hardwareConcurrency ?? (typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency || 0) : 0);

  const isMobileDevice =
    w <= 900 || h <= 460 || (coarse && w <= 1024) || /Android|iPhone|iPod|Mobile/i.test(ua);
  if (!isMobileDevice) return 'high';
  if ((mem > 0 && mem <= 3) || (cores > 0 && cores <= 4)) return 'low';
  return 'balanced';
}

export function createQualityManager({ getEM } = {}) {
  let currentTier = 'high';
  const em = () => getEM?.() || (typeof window !== 'undefined' ? window.EM : null);

  function setTier(tier, { persist = false, renderer } = {}) {
    const id = QUALITY_TIERS[tier] ? tier : 'high';
    const preset = QUALITY_TIERS[id];
    currentTier = id;
    if (persist && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(QUALITY_STORAGE_KEY, id);
      } catch (_) {}
    }
    const curEm = em();
    curEm?.render?.setQualityTier?.(id, renderer || curEm?.renderer);
    curEm?.city?.setMaxVehicles?.(preset.maxVehicles);
    curEm?.phys?.setMaxParticles?.(preset.maxParticles);
    curEm?.env?.setQualityTier?.(id);
    curEm?.detail?.setQualityTier?.(id);
    if (typeof document !== 'undefined') {
      const hm = document.getElementById('hud-mach');
      if (hm) hm.dataset.qualityTier = id;
    }
    return preset;
  }

  function init(overrides) {
    const id = detectDefaultTier(overrides);
    return setTier(id, { persist: false });
  }

  function cycleTier() {
    const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(currentTier) + 1) % QUALITY_ORDER.length];
    return setTier(next, { persist: true });
  }

  return {
    init,
    setTier,
    cycleTier,
    getTier: () => currentTier,
    getPreset: () => QUALITY_TIERS[currentTier] || QUALITY_TIERS.high,
    getState: () => ({
      tier: currentTier,
      preset: QUALITY_TIERS[currentTier] || QUALITY_TIERS.high
    })
  };
}

export const qualityApi = createQualityManager();
