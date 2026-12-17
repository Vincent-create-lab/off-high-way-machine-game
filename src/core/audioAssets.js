const CORE_ENGINE_PATHS = [
  'engine/engine-tracked.m4a',
  'engine/engine-loader.m4a',
  'engine/engine-truck.m4a',
  'engine/engine-crane.m4a'
];

const CORE_SFX_PATHS = [
  'sfx/horn-truck.m4a',
  'sfx/horn-mach.m4a',
  'sfx/dig.m4a',
  'sfx/dump.m4a',
  'sfx/clank.m4a',
  'sfx/thud.m4a',
  'sfx/pack.m4a',
  'sfx/click.m4a',
  'sfx/toggle.m4a',
  'sfx/dispatch.m4a',
  'sfx/card.m4a',
  'sfx/col-light.m4a',
  'sfx/col-medium.m4a',
  'sfx/col-heavy.m4a',
  'sfx/backup-beep.m4a'
];

export function createAudioAssetBank({ baseUrl = './audio', fetchImpl } = {}) {
  const cleanBase = String(baseUrl || './audio').replace(/\/+$/, '');
  const baseTail = cleanBase.replace(/^(\.\/|\/)+/, '');
  const bufferCache = new Map();
  const inFlight = new Map();
  const assetPaths = new Set();
  const assetById = new Map();
  const assetVersionByPath = new Map();

  let manifest = {};
  let voiceMap = { byKey: {}, byText: {} };
  let voiceLabel = '';
  let manifestLoaded = false;
  let voiceMapLoaded = false;
  let manifestPromise = null;

  function getFetch() {
    if (typeof fetchImpl === 'function') return fetchImpl;
    if (typeof globalThis.fetch === 'function') return globalThis.fetch.bind(globalThis);
    return null;
  }

  function normPath(relPath) {
    let s = String(relPath || '').trim().replace(/\\/g, '/').replace(/^(\.\/|\/)+/, '');
    if (baseTail && s.startsWith(`${baseTail}/`)) {
      s = s.slice(baseTail.length + 1);
    }
    return s;
  }

  function buildUrl(relPath, withVersion = false) {
    const p = normPath(relPath);
    const base = p ? `${cleanBase}/${p}` : cleanBase;
    if (!withVersion || !p) return base;
    const ver = assetVersionByPath.get(p);
    return ver ? `${base}?v=${encodeURIComponent(ver)}` : base;
  }

  function indexAssetEntry(idHint, entry) {
    if (!entry) return;
    if (typeof entry === 'string') {
      const p = normPath(entry);
      if (!p) return;
      assetPaths.add(p);
      if (idHint) assetById.set(String(idHint), p);
      return;
    }
    if (Array.isArray(entry)) {
      for (const item of entry) indexAssetEntry('', item);
      return;
    }
    if (typeof entry === 'object') {
      const rawPath = entry.path || entry.file || entry.outFile || entry.url;
      if (typeof rawPath === 'string') {
        const p = normPath(rawPath);
        if (p) {
          assetPaths.add(p);
          const id = entry.id || idHint || p.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
          if (id) assetById.set(String(id), p);
          if (entry.bytes) assetVersionByPath.set(p, String(entry.bytes));
        }
        return;
      }
      for (const [k, v] of Object.entries(entry)) {
        if (k === 'version' || k === 'generatedAt' || k === 'count' || k === 'totalBytes' || k === 'stats') continue;
        indexAssetEntry(k, v);
      }
    }
  }

  async function fetchJson(relPath) {
    const doFetch = getFetch();
    if (!doFetch) return null;
    try {
      const res = await doFetch(buildUrl(relPath));
      if (!res || !res.ok) return null;
      const ct = String(res.headers?.get?.('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) return null;
      const data = await res.json();
      return data && typeof data === 'object' ? data : null;
    } catch (_) {
      return null;
    }
  }

  async function loadManifest() {
    if (manifestPromise) return manifestPromise;
    manifestPromise = (async () => {
      const [rawManifest, rawVoice] = await Promise.all([
        fetchJson('manifest.json'),
        fetchJson('voice-map.json')
      ]);

      if (rawManifest) {
        manifest = rawManifest;
        manifestLoaded = true;
        assetPaths.clear();
        assetById.clear();
        assetVersionByPath.clear();
        if (rawManifest.assets) indexAssetEntry('', rawManifest.assets);
        else if (rawManifest.items) indexAssetEntry('', rawManifest.items);
        else if (rawManifest.files) indexAssetEntry('', rawManifest.files);
        else indexAssetEntry('', rawManifest);
      } else {
        manifest = {};
        manifestLoaded = false;
      }

      if (rawVoice) {
        const byKey = rawVoice.byKey && typeof rawVoice.byKey === 'object' ? { ...rawVoice.byKey } : {};
        const byText = rawVoice.byText && typeof rawVoice.byText === 'object' ? { ...rawVoice.byText } : {};
        if (Array.isArray(rawVoice.items)) {
          for (const it of rawVoice.items) {
            const p = it?.outFile || it?.path || it?.file;
            if (!p) continue;
            if (it.key && !byKey[it.key]) byKey[it.key] = p;
            if (it.text && !byText[it.text]) byText[it.text] = p;
          }
        }
        voiceMap = { byKey, byText };
        voiceLabel = typeof rawVoice.voiceLabel === 'string' ? rawVoice.voiceLabel.trim() : '';
        voiceMapLoaded = true;
      } else {
        voiceMap = { byKey: {}, byText: {} };
        voiceLabel = '';
        voiceMapLoaded = false;
      }

      return { manifest, voiceMap, manifestLoaded, voiceMapLoaded };
    })();
    return manifestPromise;
  }

  function decodeAudio(ctx, arrBuf) {
    return new Promise((resolve, reject) => {
      try {
        const ret = ctx.decodeAudioData(arrBuf, resolve, reject);
        if (ret && typeof ret.then === 'function') ret.then(resolve, reject);
      } catch (err) {
        reject(err);
      }
    });
  }

  function isAcceptedAudioContentType(ct) {
    if (!ct) return true;
    if (ct.includes('text/html')) return false;
    return /^(audio\/|video\/mp4|application\/mp4|application\/octet-stream)/.test(ct);
  }

  async function loadBuffer(ctx, relPath) {
    if (!ctx || typeof ctx.decodeAudioData !== 'function' || !relPath) return null;
    const key = normPath(relPath);
    if (!key) return null;
    if (bufferCache.has(key)) return bufferCache.get(key);
    if (inFlight.has(key)) return inFlight.get(key);

    const p = (async () => {
      try {
        const doFetch = getFetch();
        if (!doFetch) return null;
        const res = await doFetch(buildUrl(key, true));
        if (!res || !res.ok) return null;
        const ct = String(res.headers?.get?.('content-type') || '').toLowerCase().trim();
        if (!isAcceptedAudioContentType(ct)) return null;
        const arrBuf = await res.arrayBuffer();
        if (!arrBuf || arrBuf.byteLength === 0) return null;
        const decoded = await decodeAudio(ctx, arrBuf);
        if (!decoded) return null;
        bufferCache.set(key, decoded);
        return decoded;
      } catch (_) {
        return null;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, p);
    return p;
  }

  async function preloadCore(ctx, weather = 'sunny') {
    await loadManifest();
    if (!manifestLoaded || !ctx) return { loaded: 0, total: 0 };
    const ambPath = `amb/amb-${weather || 'sunny'}.m4a`;
    const candidates = [...CORE_ENGINE_PATHS, ...CORE_SFX_PATHS, ambPath];
    const targets = candidates.filter((p) => assetPaths.has(p));
    if (!targets.length) return { loaded: 0, total: 0 };
    const results = await Promise.allSettled(targets.map((p) => loadBuffer(ctx, p)));
    const loaded = results.filter((r) => r.status === 'fulfilled' && r.value).length;
    return { loaded, total: targets.length };
  }

  function resolveVoiceUrl(key, text, cleanedText) {
    const byKey = voiceMap.byKey || {};
    const byText = voiceMap.byText || {};
    const hit = (key && byKey[key]) || (text && byText[text]) || (cleanedText && byText[cleanedText]) || null;
    return hit ? normPath(hit) : null;
  }

  function getBuffer(relPath) {
    const key = normPath(relPath);
    return key ? (bufferCache.get(key) || null) : null;
  }

  function hasAsset(relPath) {
    if (!manifestLoaded) return false;
    return assetPaths.has(normPath(relPath));
  }

  function getVoiceMapCount() {
    const vals = new Set([
      ...Object.values(voiceMap.byKey || {}),
      ...Object.values(voiceMap.byText || {})
    ]);
    return vals.size;
  }

  function getStats() {
    return {
      manifestLoaded,
      voiceMapLoaded,
      buffersLoaded: bufferCache.size,
      voiceMapCount: getVoiceMapCount(),
      manifestAssetCount: assetPaths.size
    };
  }

  function getVoiceLabel() {
    return voiceLabel;
  }

  return {
    loadManifest,
    loadBuffer,
    preloadCore,
    resolveVoiceUrl,
    getVoiceLabel,
    getBuffer,
    hasAsset,
    getStats
  };
}
